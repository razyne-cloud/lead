CREATE TABLE companies (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT NOT NULL,
    industry     TEXT,
    country      TEXT,
    website      TEXT,
    phone        TEXT,
    company_size TEXT,
    lead_source  TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE contacts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    full_name  TEXT NOT NULL,
    email      TEXT,
    job_title  TEXT,
    phone      TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE follows (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id          INTEGER NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    stage               TEXT NOT NULL DEFAULT 'identified' CHECK (stage IN (
                            'identified', 'contacted', 'replied', 'discovery_meeting', 'qualified',
                            'proposal_sent', 'negotiation', 'won', 'lost', 'on_hold')),
    first_contact_date  TEXT,
    last_contact_date   TEXT,
    next_follow_up_date TEXT,
    updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE emails (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    to_email   TEXT NOT NULL,
    subject    TEXT NOT NULL,
    html       TEXT NOT NULL,
    kind       TEXT NOT NULL CHECK (kind IN ('first', 'follow_up')),
    delivered  INTEGER NOT NULL,
    sent_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX contacts_company ON contacts(company_id);
CREATE INDEX emails_company ON emails(company_id);
