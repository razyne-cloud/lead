use axum::{
    extract::{Path, State},
    Json,
};
use chrono::Local;
use serde_json::{json, Value};

use crate::{
    error::{AppError, AppResult},
    models::{Company, Contact, Follow, SendEmail},
    pipeline,
    AppState,
};

pub async fn detail(State(state): State<AppState>, Path(id): Path<i64>) -> AppResult<Json<Value>> {
    let contact = sqlx::query_as::<_, Contact>("SELECT * FROM contacts WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await?;
    let company = sqlx::query_as::<_, Company>("SELECT * FROM companies WHERE id = $1")
        .bind(contact.company_id)
        .fetch_one(&state.db)
        .await?;
    let follow = sqlx::query_as::<_, Follow>("SELECT * FROM follows WHERE company_id = $1")
        .bind(contact.company_id)
        .fetch_one(&state.db)
        .await?;
    let sent: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM emails WHERE company_id = $1")
        .bind(contact.company_id)
        .fetch_one(&state.db)
        .await?;

    Ok(Json(json!({
        "contact": contact,
        "company": company,
        "follow": follow,
        "emails_sent": sent,
        "smtp_ready": state.mailer.is_some(),
    })))
}

pub async fn send(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<SendEmail>,
) -> AppResult<Json<Value>> {
    let contact = sqlx::query_as::<_, Contact>("SELECT * FROM contacts WHERE id = $1")
        .bind(id)
        .fetch_one(&state.db)
        .await?;
    let to = contact
        .email
        .clone()
        .ok_or_else(|| AppError::BadRequest("Ce contact n'a pas d'email".into()))?;
    let subject = input.subject.trim();
    if subject.is_empty() {
        return Err(AppError::BadRequest("L'objet est obligatoire".into()));
    }

    let delivered = if input.mark_only {
        false
    } else {
        let mailer = state.mailer.as_ref().ok_or_else(|| {
            AppError::Unavailable(
                "SMTP n'est pas configuré. Copie la lettre et utilise « Marquer comme envoyé ».".into(),
            )
        })?;
        mailer
            .send(&to, subject, &input.html, &input.text)
            .await
            .map_err(AppError::Unavailable)?;
        true
    };

    let mut tx = state.db.begin().await?;
    let previous: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM emails WHERE company_id = $1")
        .bind(contact.company_id)
        .fetch_one(&mut *tx)
        .await?;
    let kind = if previous == 0 { "first" } else { "follow_up" };

    sqlx::query(
        "INSERT INTO emails (company_id, contact_id, to_email, subject, html, kind, delivered)
         VALUES ($1, $2, $3, $4, $5, $6, $7)",
    )
    .bind(contact.company_id)
    .bind(contact.id)
    .bind(&to)
    .bind(subject)
    .bind(&input.html)
    .bind(kind)
    .bind(delivered)
    .execute(&mut *tx)
    .await?;

    let current = sqlx::query_as::<_, Follow>("SELECT * FROM follows WHERE company_id = $1")
        .bind(contact.company_id)
        .fetch_one(&mut *tx)
        .await?;
    let update = pipeline::after_send(&current, Local::now().date_naive());
    let follow = sqlx::query_as::<_, Follow>(
        "UPDATE follows
         SET stage = $1, first_contact_date = $2, last_contact_date = $3, next_follow_up_date = $4,
             updated_at = now()
         WHERE company_id = $5 RETURNING *",
    )
    .bind(&update.stage)
    .bind(&update.first_contact_date)
    .bind(&update.last_contact_date)
    .bind(&update.next_follow_up_date)
    .bind(contact.company_id)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;

    Ok(Json(json!({
        "follow": follow,
        "kind": kind,
        "delivered": delivered,
    })))
}
