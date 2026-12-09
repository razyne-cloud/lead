mod error;
mod mailer;
mod models;
mod pipeline;
mod routes;

use std::{net::SocketAddr, str::FromStr, sync::Arc};

use axum::{
    routing::{get, patch, post},
    Router,
};
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool, SqlitePoolOptions};
use tower_http::services::{ServeDir, ServeFile};

use mailer::Mailer;
use routes::{companies, contacts};

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub mailer: Option<Arc<Mailer>>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(std::env::var("RUST_LOG").unwrap_or_else(|_| "info".into()))
        .init();

    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite://data/rzn.db".into());
    let options = SqliteConnectOptions::from_str(&url)?
        .create_if_missing(true)
        .foreign_keys(true);
    let db = SqlitePoolOptions::new().max_connections(5).connect_with(options).await?;
    sqlx::migrate!("./migrations").run(&db).await?;

    let mailer = Mailer::from_env().map(Arc::new);
    if mailer.is_none() {
        tracing::warn!("SMTP not configured: emails can only be marked as sent");
    }

    let static_dir = std::env::var("STATIC_DIR").unwrap_or_else(|_| "../frontend/dist".into());
    let spa = ServeDir::new(&static_dir).fallback(ServeFile::new(format!("{static_dir}/index.html")));

    let app = Router::new()
        .route("/api/companies", get(companies::list).post(companies::create))
        .route("/api/companies/{id}", get(companies::detail))
        .route("/api/companies/{id}/stage", patch(companies::set_stage))
        .route("/api/companies/{id}/contacts", post(companies::add_contact))
        .route("/api/contacts/{id}", get(contacts::detail))
        .route("/api/contacts/{id}/send", post(contacts::send))
        .fallback_service(spa)
        .with_state(AppState { db, mailer });

    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(3000);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("listening on http://{addr}");
    axum::serve(tokio::net::TcpListener::bind(addr).await?, app).await?;
    Ok(())
}
