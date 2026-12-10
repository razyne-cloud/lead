use axum::{
    extract::{Path, State},
    Json,
};
use serde_json::{json, Value};

use crate::{
    error::{AppError, AppResult},
    models::{clean, Company, CompanyListItem, Contact, EmailLog, Follow, NewCompany, NewContact, SetStage},
    pipeline::STAGES,
    AppState,
};

pub async fn list(State(state): State<AppState>) -> AppResult<Json<Vec<CompanyListItem>>> {
    let rows = sqlx::query_as::<_, CompanyListItem>(
        "SELECT c.*, f.stage, f.last_contact_date, f.next_follow_up_date,
                (SELECT COUNT(*) FROM contacts k WHERE k.company_id = c.id) AS contact_count
         FROM companies c
         JOIN follows f ON f.company_id = c.id
         ORDER BY f.next_follow_up_date IS NULL, f.next_follow_up_date, c.created_at DESC",
    )
    .fetch_all(&state.db)
    .await?;
    Ok(Json(rows))
}

pub async fn create(
    State(state): State<AppState>,
    Json(input): Json<NewCompany>,
) -> AppResult<Json<Value>> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::BadRequest("Le nom de l'entreprise est obligatoire".into()));
    }

    let mut tx = state.db.begin().await?;
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO companies (name, industry, country, website, phone, company_size, lead_source)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
    )
    .bind(name)
    .bind(clean(input.industry))
    .bind(clean(input.country))
    .bind(clean(input.website))
    .bind(clean(input.phone))
    .bind(clean(input.company_size))
    .bind(clean(input.lead_source))
    .fetch_one(&mut *tx)
    .await?;
    sqlx::query("INSERT INTO follows (company_id) VALUES ($1)")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(Json(json!({ "id": id })))
}

pub async fn detail(State(state): State<AppState>, Path(id): Path<i64>) -> AppResult<Json<Value>> {
    let company = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await?;
    let follow = sqlx::query_as::<_, Follow>("SELECT * FROM follows WHERE company_id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await?;
    let contacts = sqlx::query_as::<_, Contact>(
        "SELECT * FROM contacts WHERE company_id = $1 ORDER BY created_at",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;
    let emails = sqlx::query_as::<_, EmailLog>(
        "SELECT e.id, e.contact_id, k.full_name AS contact_name, e.to_email, e.subject, e.kind,
                e.delivered, e.sent_at
         FROM emails e JOIN contacts k ON k.id = e.contact_id
         WHERE e.company_id = $1 ORDER BY e.sent_at DESC, e.id DESC",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(json!({
        "company": company,
        "follow": follow,
        "contacts": contacts,
        "emails": emails,
    })))
}

pub async fn set_stage(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<SetStage>,
) -> AppResult<Json<Follow>> {
    if !STAGES.contains(&input.stage.as_str()) {
        return Err(AppError::BadRequest(format!("Étape inconnue : {}", input.stage)));
    }
    let next_clear = matches!(input.stage.as_str(), "won" | "lost");
    let follow = sqlx::query_as::<_, Follow>(
        "UPDATE follows
         SET stage = $1,
             next_follow_up_date = CASE WHEN $2 THEN NULL ELSE next_follow_up_date END,
             updated_at = now()
         WHERE company_id = $3 RETURNING *",
    )
    .bind(&input.stage)
    .bind(next_clear)
    .bind(id)
    .fetch_one(&state.db)
    .await?;
    Ok(Json(follow))
}

pub async fn add_contact(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<NewContact>,
) -> AppResult<Json<Contact>> {
    let full_name = input.full_name.trim();
    if full_name.is_empty() {
        return Err(AppError::BadRequest("Le nom du contact est obligatoire".into()));
    }
    sqlx::query_scalar::<_, i64>("SELECT id FROM companies WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await?;

    let contact = sqlx::query_as::<_, Contact>(
        "INSERT INTO contacts (company_id, full_name, email, job_title, phone)
         VALUES ($1, $2, $3, $4, $5) RETURNING *",
    )
    .bind(id)
    .bind(full_name)
    .bind(clean(input.email))
    .bind(clean(input.job_title))
    .bind(clean(input.phone))
    .fetch_one(&state.db)
    .await?;
    Ok(Json(contact))
}
