use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Serialize, FromRow)]
pub struct Company {
    pub id: i64,
    pub name: String,
    pub industry: Option<String>,
    pub country: Option<String>,
    pub website: Option<String>,
    pub phone: Option<String>,
    pub company_size: Option<String>,
    pub lead_source: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Deserialize)]
pub struct NewCompany {
    pub name: String,
    pub industry: Option<String>,
    pub country: Option<String>,
    pub website: Option<String>,
    pub phone: Option<String>,
    pub company_size: Option<String>,
    pub lead_source: Option<String>,
}

#[derive(Serialize, FromRow)]
pub struct CompanyListItem {
    #[sqlx(flatten)]
    #[serde(flatten)]
    pub company: Company,
    pub stage: String,
    pub last_contact_date: Option<NaiveDate>,
    pub next_follow_up_date: Option<NaiveDate>,
    pub contact_count: i64,
}

#[derive(Serialize, FromRow)]
pub struct Contact {
    pub id: i64,
    pub company_id: i64,
    pub full_name: String,
    pub email: Option<String>,
    pub job_title: Option<String>,
    pub phone: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Deserialize)]
pub struct NewContact {
    pub full_name: String,
    pub email: Option<String>,
    pub job_title: Option<String>,
    pub phone: Option<String>,
}

#[derive(Serialize, FromRow, Clone)]
pub struct Follow {
    pub id: i64,
    pub company_id: i64,
    pub stage: String,
    pub first_contact_date: Option<NaiveDate>,
    pub last_contact_date: Option<NaiveDate>,
    pub next_follow_up_date: Option<NaiveDate>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
pub struct EmailLog {
    pub id: i64,
    pub contact_id: i64,
    pub contact_name: String,
    pub to_email: String,
    pub subject: String,
    pub kind: String,
    pub delivered: bool,
    pub sent_at: DateTime<Utc>,
}

#[derive(Deserialize)]
pub struct SendEmail {
    pub subject: String,
    pub html: String,
    pub text: String,
    #[serde(default)]
    pub mark_only: bool,
}

#[derive(Deserialize)]
pub struct SetStage {
    pub stage: String,
}

pub fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}
