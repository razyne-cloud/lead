# RAZYNE Leads — architecture, tables, mise en ligne

Ce document répond à trois questions :

1. Comment le backend est construit.
2. Comment les tables sont structurées.
3. Ce qu’il faut me donner pour mettre le code sur Git et la base sur Supabase.

---

## 1. Architecture du backend

### Vue d’ensemble

L’application est un seul serveur Rust. Il fait deux choses :

- il répond à l’API JSON sous `/api/...` ;
- il sert les fichiers du frontend déjà compilés (`frontend/dist`) pour toutes les autres adresses.

```mermaid
flowchart LR
    Phone[Téléphone / navigateur] -->|HTTP| Server[Serveur Rust Axum :3000]
    Server -->|/api/*| Routes[Routes companies / contacts]
    Server -->|autres adresses| Static[frontend/dist<br/>React + shadcn]
    Routes --> Pipeline[pipeline.rs<br/>règles d'étape]
    Routes --> DB[(SQLite<br/>data/rzn.db)]
    Routes --> Mailer[mailer.rs<br/>SMTP optionnel]
    Mailer -->|si configuré| SMTP[Serveur mail]
```

En développement, le frontend tourne à part avec Vite (port 5173). Vite renvoie les appels `/api` vers le port 3000, donc le navigateur ne voit qu’une seule adresse.

### Bibliothèques

| Rôle | Bibliothèque | Pourquoi |
| --- | --- | --- |
| Serveur HTTP et routes | `axum` 0.8 | Simple, typé, standard en Rust |
| Exécution asynchrone | `tokio` | Moteur utilisé par Axum et SQLx |
| Base de données | `sqlx` 0.8 (SQLite) | Requêtes SQL écrites à la main, migrations intégrées |
| JSON | `serde`, `serde_json` | Conversion entre structures Rust et JSON |
| Dates | `chrono` | Calcul de la date de relance (+3 jours) |
| Envoi de mail | `lettre` (SMTP + TLS) | Envoi HTML + texte brut |
| Fichiers statiques | `tower-http` (`ServeDir`) | Sert le frontend compilé |
| Configuration | `dotenvy` | Lit `backend/.env` |
| Journaux | `tracing` | Messages de démarrage et erreurs serveur |

### Fichiers

```
backend/
  Cargo.toml              dépendances
  .env.example            modèle de configuration
  migrations/
    001_init.sql          création des 4 tables
  data/
    rzn.db                base SQLite (créée au premier lancement, hors Git)
  src/
    main.rs               démarrage, connexion base, routes, service des fichiers
    error.rs              type d'erreur commun → réponse JSON { "error": "..." }
    models.rs             structures des tables et des formulaires reçus
    pipeline.rs           règle « un mail envoyé fait avancer le lead » + tests
    mailer.rs             envoi SMTP (désactivé si non configuré)
    routes/
      mod.rs
      companies.rs        entreprises, étape du pipeline, ajout de contact
      contacts.rs         fiche contact pour l'écriture, envoi du mail
```

### Démarrage (`main.rs`)

Au lancement, le serveur :

1. lit `backend/.env` ;
2. ouvre la base (`DATABASE_URL`, par défaut `sqlite://data/rzn.db`), la crée si elle n’existe pas et active les clés étrangères ;
3. applique les migrations de `migrations/` qui n’ont pas encore été appliquées ;
4. prépare l’envoi de mail si `SMTP_HOST`, `SMTP_USER` et `SMTP_PASS` sont remplis, sinon écrit un avertissement ;
5. déclare les routes et écoute sur `0.0.0.0:PORT` (3000 par défaut), donc accessible depuis le téléphone sur le même réseau.

L’état partagé entre toutes les requêtes (`AppState`) contient :

- `db` : un groupe de 5 connexions à la base ;
- `mailer` : l’envoi SMTP, ou rien.

### Routes de l’API

| Méthode | Adresse | Ce que ça fait | Écran qui l’utilise |
| --- | --- | --- | --- |
| GET | `/api/companies` | Liste des entreprises avec étape, prochaine relance, nombre de contacts. Triée par relance la plus proche. | Accueil |
| POST | `/api/companies` | Crée l’entreprise **et** sa ligne de suivi à l’étape `identified`, en une seule transaction. | Nouvelle entreprise |
| GET | `/api/companies/{id}` | Entreprise + suivi + contacts + historique des mails. | Fiche entreprise |
| PATCH | `/api/companies/{id}/stage` | Change l’étape à la main. `won` ou `lost` efface la date de relance. | Fiche entreprise |
| POST | `/api/companies/{id}/contacts` | Ajoute un contact à l’entreprise. | Fiche entreprise |
| GET | `/api/contacts/{id}` | Contact + entreprise + suivi + nombre de mails déjà envoyés + SMTP prêt ou non. | Écriture du mail |
| POST | `/api/contacts/{id}/send` | Envoie (ou marque comme envoyé) et fait avancer le pipeline. | Écriture du mail |

Toutes les erreurs reviennent sous la même forme :

```json
{ "error": "Le nom de l'entreprise est obligatoire" }
```

| Code | Quand |
| --- | --- |
| 400 | Champ obligatoire vide, étape inconnue, contact sans email |
| 404 | Entreprise ou contact introuvable |
| 503 | SMTP non configuré, ou le serveur mail refuse l’envoi |
| 500 | Erreur base de données (le détail est dans les journaux du serveur, pas dans la réponse) |

### Le parcours d’envoi (`POST /api/contacts/{id}/send`)

C’est le cœur de l’app. Le frontend envoie :

```json
{
  "subject": "Objet du mail",
  "html": "<!DOCTYPE html>… lettre RAZYNE complète…",
  "text": "Version texte brut",
  "mark_only": false
}
```

Le serveur fait ensuite, dans l’ordre :

```mermaid
sequenceDiagram
    participant F as Frontend
    participant B as Backend
    participant M as SMTP
    participant D as Base
    F->>B: POST /api/contacts/7/send
    B->>D: lit le contact (email obligatoire)
    alt mark_only = false
        B->>M: envoie le mail
        M-->>B: accepté
    end
    B->>D: début de transaction
    B->>D: compte les mails déjà envoyés à l'entreprise
    B->>D: enregistre le mail (first ou follow_up)
    B->>D: lit le suivi actuel
    B->>B: pipeline::after_send(suivi, aujourd'hui)
    B->>D: met à jour le suivi
    B->>D: fin de transaction
    B-->>F: nouveau suivi + type + envoyé ou non
```

Point à connaître : le mail part **avant** l’écriture en base. Si la base tombe juste après l’envoi, le mail est parti mais n’est pas noté. C’est voulu : l’inverse (noter un mail qui n’est jamais parti) serait pire.

### Règles du pipeline (`pipeline.rs`)

| Étape avant l’envoi | Étape après |
| --- | --- |
| `identified` | `contacted` |
| `on_hold` | `contacted` |
| toute autre étape | inchangée |

À chaque envoi :

- `first_contact_date` : remplie avec aujourd’hui si elle est vide, sinon gardée ;
- `last_contact_date` : aujourd’hui ;
- `next_follow_up_date` : aujourd’hui + 3 jours, ou vide si l’étape est `won` ou `lost`.

Les étapes `replied`, `discovery_meeting`, `qualified`, `proposal_sent`, `negotiation`, `won`, `lost` se changent à la main sur la fiche : un mail envoyé ne prouve pas que le client a répondu.

Ces règles ont 4 tests (`cargo test`).

### Configuration (`backend/.env`)

| Variable | Obligatoire | Exemple | Rôle |
| --- | --- | --- | --- |
| `DATABASE_URL` | non | `sqlite://data/rzn.db` | Adresse de la base |
| `PORT` | non | `3000` | Port d’écoute |
| `STATIC_DIR` | non | `../frontend/dist` | Dossier du frontend compilé |
| `SMTP_HOST` | pour envoyer | `smtp.office365.com` | Serveur mail |
| `SMTP_USER` | pour envoyer | `med@razyne.cloud` | Compte mail |
| `SMTP_PASS` | pour envoyer | mot de passe d’application | Mot de passe du compte |
| `SMTP_FROM` | non | `Med Taleb <med@razyne.cloud>` | Expéditeur affiché |
| `RUST_LOG` | non | `info` | Niveau des journaux |

### Ce qui manque avant une mise en ligne publique

**Il n’y a pas encore de connexion.** En local, ce n’est pas grave. En ligne, n’importe qui ayant l’adresse pourrait lire tes prospects et envoyer des mails en ton nom. Avant de publier, j’ajoute un accès protégé (mot de passe unique ou Supabase Auth, voir la partie 3).

---

## 2. Structure des tables

### Relations

```mermaid
erDiagram
    companies ||--o{ contacts : "a"
    companies ||--|| follows : "a un suivi"
    companies ||--o{ emails : "reçoit"
    contacts ||--o{ emails : "destinataire"

    companies {
        int id PK
        text name
        text industry
        text country
        text website
        text phone
        text company_size
        text lead_source
        text created_at
    }
    contacts {
        int id PK
        int company_id FK
        text full_name
        text email
        text job_title
        text phone
        text created_at
    }
    follows {
        int id PK
        int company_id FK "unique"
        text stage
        text first_contact_date
        text last_contact_date
        text next_follow_up_date
        text updated_at
    }
    emails {
        int id PK
        int company_id FK
        int contact_id FK
        text to_email
        text subject
        text html
        text kind
        int delivered
        text sent_at
    }
```

Une entreprise a plusieurs contacts, **un seul** suivi (une opportunité par entreprise, comme dans ton Excel) et plusieurs mails. Supprimer une entreprise supprime ses contacts, son suivi et ses mails (`ON DELETE CASCADE`).

### `companies` — l’entreprise

| Colonne | Type | Obligatoire | Détail |
| --- | --- | --- | --- |
| `id` | entier | auto | Clé primaire |
| `name` | texte | oui | Nom de l’entreprise |
| `industry` | texte | non | Industrie |
| `country` | texte | non | Pays |
| `website` | texte | non | Site web, sans `https://` de préférence |
| `phone` | texte | non | Téléphone du standard |
| `company_size` | texte | non | `1-10`, `11-50`, `51-200`, `201-1000`, `1000+` (liste dans le frontend) |
| `lead_source` | texte | non | `Website`, `LinkedIn`, `Referral`, `Event`, `Outbound`, `Other` |
| `created_at` | date-heure | auto | Date de création |

### `contacts` — les personnes de l’entreprise

| Colonne | Type | Obligatoire | Détail |
| --- | --- | --- | --- |
| `id` | entier | auto | Clé primaire |
| `company_id` | entier | oui | Entreprise du contact |
| `full_name` | texte | oui | Nom et prénom. Le premier mot sert pour « Hi Jane, » |
| `email` | texte | non | Sans email, le contact ne peut pas recevoir de mail |
| `job_title` | texte | non | Poste |
| `phone` | texte | non | Téléphone direct |
| `created_at` | date-heure | auto | Date d’ajout |

### `follows` — le suivi du lead

| Colonne | Type | Obligatoire | Détail |
| --- | --- | --- | --- |
| `id` | entier | auto | Clé primaire |
| `company_id` | entier | oui, unique | Une seule ligne par entreprise, créée avec l’entreprise |
| `stage` | texte | oui | Défaut `identified`. Valeurs autorisées ci-dessous |
| `first_contact_date` | date `AAAA-MM-JJ` | non | Rempli au premier envoi |
| `last_contact_date` | date `AAAA-MM-JJ` | non | Mis à jour à chaque envoi |
| `next_follow_up_date` | date `AAAA-MM-JJ` | non | Envoi + 3 jours ; vide si `won` / `lost` |
| `updated_at` | date-heure | auto | Dernière modification |

Valeurs de `stage`, dans l’ordre du pipeline :

`identified` → `contacted` → `replied` → `discovery_meeting` → `qualified` → `proposal_sent` → `negotiation` → `won` / `lost` / `on_hold`

La base refuse toute autre valeur (contrainte `CHECK`).

### `emails` — l’historique des envois

| Colonne | Type | Obligatoire | Détail |
| --- | --- | --- | --- |
| `id` | entier | auto | Clé primaire |
| `company_id` | entier | oui | Entreprise |
| `contact_id` | entier | oui | Destinataire |
| `to_email` | texte | oui | Adresse au moment de l’envoi (garde l’historique si le contact change d’email) |
| `subject` | texte | oui | Objet |
| `html` | texte | oui | Lettre complète envoyée |
| `kind` | texte | oui | `first` (premier mail à l’entreprise) ou `follow_up` |
| `delivered` | booléen | oui | `1` = envoyé par le serveur, `0` = envoyé à la main puis marqué |
| `sent_at` | date-heure | auto | Date d’envoi |

### Version Supabase (PostgreSQL)

Supabase utilise PostgreSQL, pas SQLite. Les tables restent les mêmes, seuls les types changent :

| SQLite aujourd’hui | PostgreSQL sur Supabase |
| --- | --- |
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `bigint generated always as identity primary key` |
| dates en `TEXT` | `date` pour les dates, `timestamptz` pour les dates-heures |
| `datetime('now')` | `now()` |
| `delivered INTEGER` | `delivered boolean` |
| paramètres `?` dans les requêtes | paramètres `$1`, `$2`… |

Je ferai cette conversion (nouvelle migration + requêtes adaptées) quand tu me donneras le projet Supabase.

---

## 3. Mise en ligne : Git et Supabase

### Ce que fait chaque service

| Service | Ce qu’il héberge | Gratuit |
| --- | --- | --- |
| GitHub | Le code (dépôt privé) | Oui |
| Supabase | La base PostgreSQL, et l’image de bannière (Storage) | Oui : 500 Mo. Le projet se met en pause après 7 jours sans activité, il se relance en un clic |
| Render (ou Koyeb) | Le serveur Rust qui fait tourner l’app | Oui. Sur Render, il s’endort après 15 min sans visite et met ~30 s à se réveiller |

**Supabase ne fait pas tourner un serveur Rust.** Il héberge la base, pas l’application. Il faut donc un troisième service pour le serveur. Je recommande Render : il se connecte à GitHub et redéploie tout seul à chaque `git push`.

```mermaid
flowchart LR
    You[Toi, téléphone] --> Render[Render<br/>serveur Rust + frontend]
    Render --> Supa[(Supabase<br/>PostgreSQL)]
    GitHub[GitHub<br/>code privé] -->|déploiement auto| Render
    Supa -.Storage.-> Banner[banner.png public<br/>pour les mails]
```

### Ce que je te demande

#### Pour Git / GitHub

1. **Installer Git** : il n’est pas installé sur ton PC. Télécharge-le sur [git-scm.com](https://git-scm.com/download/win), options par défaut, puis rouvre Cursor.
2. **Ton nom et ton email pour Git** (ce qui apparaît sur chaque enregistrement), par exemple `Med Taleb` et `med@razyne.cloud`.
3. **Un compte GitHub** et le **nom du dépôt** voulu, par exemple `razyne-leads`, en privé.
4. **La connexion à GitHub** : installe GitHub CLI ([cli.github.com](https://cli.github.com)) puis lance `gh auth login` dans le terminal. Ensuite je crée le dépôt et j’envoie le code moi-même.

Rien de secret ne part dans Git : `.env`, la base SQLite, `target/` et `node_modules/` sont déjà exclus.

#### Pour Supabase

1. **Créer un projet** sur [supabase.com](https://supabase.com). Choisis la région la plus proche de toi (ou de tes prospects, si tu cibles les US). **Garde le mot de passe de la base.**
2. **L’adresse de connexion** : dans Supabase, bouton **Connect** → **Session pooler**. Elle ressemble à :

   ```
   postgresql://postgres.abcdefgh:[MOT-DE-PASSE]@aws-0-eu-west-3.pooler.supabase.com:5432/postgres
   ```

   Prends bien le **Session pooler (port 5432)**. Le mode Transaction (port 6543) pose problème avec SQLx, et la connexion directe ne marche pas depuis Render (IPv6 seulement).

3. **Ne colle pas le mot de passe dans le chat.** Mets la ligne toi-même dans `backend/.env` :

   ```
   DATABASE_URL=postgresql://postgres.abcdefgh:TON_MOT_DE_PASSE@aws-0-....pooler.supabase.com:5432/postgres
   ```

   Dis-moi juste « c’est fait » et la région choisie.

4. **La bannière** : dans Supabase, Storage → nouveau bucket public `email`, envoie `emails/banner.png`, et donne-moi l’adresse publique. Elle servira de `VITE_BANNER_URL` pour que les destinataires voient la bannière.

#### Pour l’hébergement du serveur (Render)

1. Un compte [render.com](https://render.com) connecté à ton GitHub.
2. C’est tout : je prépare le `Dockerfile` et la configuration. Tu colleras toi-même `DATABASE_URL` et les variables SMTP dans l’écran **Environment** de Render.

#### Pour l’accès protégé (à choisir)

| Option | Comment tu te connectes | Effort |
| --- | --- | --- |
| Mot de passe unique (recommandé pour toi seul) | Un mot de passe que tu choisis, mis dans `APP_PASSWORD` sur Render | Petit |
| Supabase Auth | Email + lien magique, plusieurs utilisateurs possibles | Moyen |

Dis-moi laquelle.

#### Pour l’envoi direct des mails (facultatif)

Si tu veux le bouton « Envoyer » au lieu de « Copier » + « Marquer comme envoyé » : dis-moi qui héberge la boîte `med@razyne.cloud` (Microsoft 365, Google Workspace, Hostinger, Zoho…). Je te dirai quel `SMTP_HOST` utiliser et comment créer un mot de passe d’application. Le mot de passe va dans `.env` / Render, pas dans le chat.

### Récapitulatif

| Je dois recevoir | Où tu le trouves | Secret ? |
| --- | --- | --- |
| Git installé + `gh auth login` fait | git-scm.com, cli.github.com | non |
| Nom + email Git | toi | non |
| Nom du dépôt GitHub | toi | non |
| Projet Supabase créé + région | supabase.com | non |
| `DATABASE_URL` (Session pooler) | Supabase → Connect | **oui** → dans `backend/.env`, pas dans le chat |
| Adresse publique de `banner.png` | Supabase → Storage | non |
| Compte Render relié à GitHub | render.com | non |
| Choix de connexion : mot de passe unique ou Supabase Auth | toi | — |
| Fournisseur mail de `med@razyne.cloud` (facultatif) | toi | non |

### Ce que je ferai ensuite, dans l’ordre

1. Ajouter l’accès protégé.
2. Passer de SQLite à PostgreSQL : nouvelle migration et requêtes en `$1`.
3. Activer le Row Level Security (RLS) sur les 4 tables sans aucune règle : l’API publique automatique de Supabase ne pourra rien lire, seul le serveur Rust aura accès.
4. Ajouter un `Dockerfile` qui compile le frontend et le serveur en une seule image.
5. Créer le dépôt GitHub privé et envoyer le code.
6. Déployer sur Render et tester le parcours depuis ton téléphone.
