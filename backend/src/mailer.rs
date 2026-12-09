use lettre::{
    message::{Mailbox, MultiPart},
    transport::smtp::authentication::Credentials,
    AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor,
};

pub struct Mailer {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
}

impl Mailer {
    pub fn from_env() -> Option<Self> {
        let host = non_empty("SMTP_HOST")?;
        let user = non_empty("SMTP_USER")?;
        let pass = non_empty("SMTP_PASS")?;
        let from = non_empty("SMTP_FROM")
            .unwrap_or_else(|| user.clone())
            .parse()
            .ok()?;
        let transport = AsyncSmtpTransport::<Tokio1Executor>::relay(&host)
            .ok()?
            .credentials(Credentials::new(user, pass))
            .build();
        Some(Self { transport, from })
    }

    pub async fn send(&self, to: &str, subject: &str, html: &str, text: &str) -> Result<(), String> {
        let to: Mailbox = to.parse().map_err(|_| format!("Adresse invalide : {to}"))?;
        let message = Message::builder()
            .from(self.from.clone())
            .to(to)
            .subject(subject)
            .multipart(MultiPart::alternative_plain_html(text.to_string(), html.to_string()))
            .map_err(|e| e.to_string())?;
        self.transport
            .send(message)
            .await
            .map(|_| ())
            .map_err(|e| format!("Envoi refusé par le serveur SMTP : {e}"))
    }
}

fn non_empty(key: &str) -> Option<String> {
    std::env::var(key).ok().filter(|v| !v.trim().is_empty())
}
