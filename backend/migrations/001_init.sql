CREATE TABLE companies (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         text NOT NULL,
    industry     text,
    country      text,
    website      text,
    phone        text,
    company_size text,
    lead_source  text,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE contacts (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id bigint NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    full_name  text NOT NULL,
    email      text,
    job_title  text,
    phone      text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE follows (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id          bigint NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
    stage               text NOT NULL DEFAULT 'identified' CHECK (stage IN (
                            'identified', 'contacted', 'replied', 'discovery_meeting', 'qualified',
                            'proposal_sent', 'negotiation', 'won', 'lost', 'on_hold')),
    first_contact_date  date,
    last_contact_date   date,
    next_follow_up_date date,
    updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE emails (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id bigint NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    contact_id bigint NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    to_email   text NOT NULL,
    subject    text NOT NULL,
    html       text NOT NULL,
    kind       text NOT NULL CHECK (kind IN ('first', 'follow_up')),
    delivered  boolean NOT NULL,
    sent_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contacts_company ON contacts(company_id);
CREATE INDEX emails_company ON emails(company_id);

-- Supabase exposes this schema to its public API. With row level security on
-- and no policy, only the database owner (this server) can read or write.
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE companies, contacts, follows, emails FROM anon, authenticated;
    END IF;
END $$;
