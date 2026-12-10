# Mettre RAZYNE Leads en ligne sur Render

GitHub garde le code. Supabase garde les prospects. Render fait tourner l’application et lui donne une adresse publique.

L’application n’a pas encore de mot de passe. Dès que l’adresse Render existe, toute personne qui l’a peut lire les entreprises et marquer des mails comme envoyés. Pour un usage personnel, garde l’adresse pour toi. Un écran de connexion reste à ajouter.

Le `Dockerfile` et le passage à Supabase sont sur ce PC, pas encore sur GitHub. Render ne peut déployer que ce qui est sur GitHub.

## 1. Envoyer le code

Dans un terminal ouvert après l’installation de Git, à la racine du projet. Si PowerShell répond `git is not recognized`, ferme-le et ouvre-en un nouveau : un terminal déjà ouvert ne voit pas un programme installé ensuite.

```powershell
cd C:\Users\ayoub\rzn
git add Dockerfile .dockerignore .gitignore README.md backend docs
git status
git commit -m "Serve the app from PostgreSQL and add the Render image"
git push
```

`git status` ne doit pas lister `backend/.env`. Ce fichier contient le mot de passe de la base et il reste sur le PC.

Le dépôt est public : [github.com/razyne-cloud/lead](https://github.com/razyne-cloud/lead). Pour le passer en privé avant le déploiement :

```powershell
gh repo edit razyne-cloud/lead --visibility private --accept-visibility-change-consequences
```

## 2. Relier GitHub à Render

1. Ouvre [dashboard.render.com](https://dashboard.render.com).
2. **New** → **Web Service**.
3. **Connect GitHub** si ce n’est pas déjà fait, puis autorise le dépôt `razyne-cloud/lead`.
4. Choisis ce dépôt.

## 3. Créer le service

| Champ | Valeur |
| --- | --- |
| Name | `razyne-leads` |
| Region | Frankfurt (la plus proche de la base, en Irlande) |
| Branch | `main` |
| Language / Runtime | Docker. Render voit le `Dockerfile` à la racine |
| Instance type | Free |

Laisse le reste par défaut. Render choisit lui-même le port et le place dans `PORT`. Ne le remplis pas.

**Create Web Service**, puis ajoute les variables avant de laisser le premier build partir. S’il a déjà démarré, tu pourras le relancer après.

## 4. Variables d’environnement

Dans le service : **Environment** → **Add Environment Variable**.

Une seule variable est obligatoire. Ouvre `backend/.env` sur le PC et copie la ligne `DATABASE_URL` telle quelle, mot de passe inclus. Elle ressemble à :

```
postgresql://postgres.mtnawxncuuzzgmktsyci:MOT_DE_PASSE@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require
```

Colle-la dans Render, pas dans GitHub et pas dans le chat.

Les mails restent en « Copier la lettre » puis « Marquer comme envoyé ». N’ajoute `SMTP_HOST`, `SMTP_USER` et `SMTP_PASS` que le jour où l’envoi direct est branché.

## 5. Déployer

**Manual Deploy** → **Deploy latest commit** si le build n’est pas déjà en cours.

La première construction compile le frontend, puis Rust. Compte 10 à 20 minutes. Le journal doit finir par une ligne du type `listening on http://0.0.0.0:...` et le service passe à **Live**.

Render redéploie tout seul à chaque `git push` sur `main`.

## 6. Vérifier

1. Ouvre l’adresse `https://razyne-leads.onrender.com` (le nom exact est en haut du service).
2. Crée une entreprise, ajoute un contact, ouvre **Écrire**.
3. Dans Supabase → **Table Editor**, la ligne apparaît dans `companies`.

Sur l’offre gratuite, le site s’endort après environ 15 minutes sans visite. La première ouverture suivante prend environ 30 secondes.

## Si le déploiement échoue

| Dans le journal | Quoi faire |
| --- | --- |
| `DATABASE_URL manquant` | La variable n’est pas enregistrée. Ajoute-la, puis **Manual Deploy**. |
| `password authentication failed` | Le mot de passe dans `DATABASE_URL` ne correspond plus à Supabase. Remets celui de `backend/.env`, ou le nouveau si tu l’as réinitialisé. |
| Le build s’arrête faute de mémoire | L’offre Free est juste pour compiler Rust. Relance une fois. Si ça recommence, passe l’instance en Starter le temps du build. |
| La page s’ouvre mais la liste des entreprises échoue | Regarde les logs du service au moment où tu ouvres la page. L’erreur de connexion y est écrite. |
