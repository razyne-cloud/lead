use chrono::{Duration, NaiveDate};

use crate::models::Follow;

pub const STAGES: [&str; 10] = [
    "identified",
    "contacted",
    "replied",
    "discovery_meeting",
    "qualified",
    "proposal_sent",
    "negotiation",
    "won",
    "lost",
    "on_hold",
];

pub const FOLLOW_UP_DAYS: i64 = 3;

pub struct FollowUpdate {
    pub stage: String,
    pub first_contact_date: String,
    pub last_contact_date: String,
    pub next_follow_up_date: Option<String>,
}

/// A sent email moves an untouched or paused lead to `contacted`. Later stages
/// (replied, meeting, proposal...) only move when the work actually happens.
pub fn after_send(current: &Follow, today: NaiveDate) -> FollowUpdate {
    let stage = match current.stage.as_str() {
        "identified" | "on_hold" => "contacted",
        other => other,
    };
    let closed = matches!(stage, "won" | "lost");
    let today_str = today.format("%Y-%m-%d").to_string();

    FollowUpdate {
        stage: stage.to_string(),
        first_contact_date: current
            .first_contact_date
            .clone()
            .unwrap_or_else(|| today_str.clone()),
        last_contact_date: today_str,
        next_follow_up_date: (!closed).then(|| {
            (today + Duration::days(FOLLOW_UP_DAYS))
                .format("%Y-%m-%d")
                .to_string()
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn follow(stage: &str, first: Option<&str>) -> Follow {
        Follow {
            id: 1,
            company_id: 1,
            stage: stage.into(),
            first_contact_date: first.map(Into::into),
            last_contact_date: None,
            next_follow_up_date: None,
            updated_at: String::new(),
        }
    }

    fn day(s: &str) -> NaiveDate {
        NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap()
    }

    #[test]
    fn first_send_marks_contacted() {
        let u = after_send(&follow("identified", None), day("2026-12-07"));
        assert_eq!(u.stage, "contacted");
        assert_eq!(u.first_contact_date, "2026-12-07");
        assert_eq!(u.last_contact_date, "2026-12-07");
        assert_eq!(u.next_follow_up_date.as_deref(), Some("2026-12-10"));
    }

    #[test]
    fn follow_up_keeps_first_date_and_stage() {
        let u = after_send(&follow("replied", Some("2026-12-01")), day("2026-12-07"));
        assert_eq!(u.stage, "replied");
        assert_eq!(u.first_contact_date, "2026-12-01");
    }

    #[test]
    fn on_hold_comes_back_to_contacted() {
        let u = after_send(&follow("on_hold", Some("2026-11-01")), day("2026-12-07"));
        assert_eq!(u.stage, "contacted");
    }

    #[test]
    fn closed_lead_has_no_next_follow_up() {
        let u = after_send(&follow("won", Some("2026-11-01")), day("2026-12-07"));
        assert_eq!(u.stage, "won");
        assert!(u.next_follow_up_date.is_none());
    }
}
