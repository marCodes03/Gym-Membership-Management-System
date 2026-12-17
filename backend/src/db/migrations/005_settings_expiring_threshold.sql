-- Sprint 5: Add expiring_soon_days threshold to singleton gym_settings
-- Security Mandate (UD-024): Email SMTP credentials remain strictly in server-side .env and are never stored here.
ALTER TABLE gym_settings
    ADD COLUMN IF NOT EXISTS expiring_soon_days INTEGER NOT NULL DEFAULT 3
    CHECK (expiring_soon_days >= 1 AND expiring_soon_days <= 14);
