-- Isolated synthetic staging only. Review before any hosted operation.
-- Supabase's authenticated role and auth.uid()/auth.jwt() already exist on a managed project.
-- This schema is deliberately NOT a public Data API schema; do not add to exposed schemas.
BEGIN;
CREATE SCHEMA farad_stage;
CREATE ROLE farad_stage_writer NOLOGIN NOINHERIT NOBYPASSRLS;
REVOKE ALL ON SCHEMA farad_stage FROM PUBLIC;
GRANT USAGE ON SCHEMA farad_stage TO farad_stage_writer,authenticated;
CREATE TABLE farad_stage.records (
 namespace text NOT NULL CHECK(namespace='synthetic-farad-v1'),
 kind text NOT NULL CHECK(kind IN ('users','drivers','trips','farad_audit','farad_rate_limits','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage','farad_entitlements','farad_credit_wallets','subscriptions')),
 record_id text NOT NULL CHECK(record_id ~ '^[-_a-zA-Z0-9]{1,160}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536 AND payload ? 'id' AND payload->>'id'=record_id),
 PRIMARY KEY(namespace,kind,record_id),
 CHECK(kind<>'trips' OR (payload ? 'riderUid' AND payload ? 'driverUid' AND payload->>'riderUid' ~ '^[0-9a-f-]{36}))
);
ALTER TABLE farad_stage.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE farad_stage.records FORCE ROW LEVEL SECURITY;
REVOKE ALL ON farad_stage.records FROM PUBLIC, authenticated;
GRANT SELECT,INSERT,UPDATE ON farad_stage.records TO farad_stage_writer;
-- Deliberately metadata only: no direct payload/contact/location or writes for clients.
GRANT SELECT(namespace,kind,record_id) ON farad_stage.records TO authenticated;
CREATE POLICY farad_stage_service_select ON farad_stage.records
 FOR SELECT TO farad_stage_writer USING(namespace='synthetic-farad-v1');
CREATE POLICY farad_stage_service_insert ON farad_stage.records
 FOR INSERT TO farad_stage_writer WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_service_update ON farad_stage.records
 FOR UPDATE TO farad_stage_writer USING(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'))
 WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_participant_metadata ON farad_stage.records
 FOR SELECT TO authenticated USING(
  namespace='synthetic-farad-v1' AND auth.uid() IS NOT NULL AND auth.jwt()->>'aal'='aal2' AND
  ((kind IN ('users','drivers') AND record_id=auth.uid()::text)
    OR (kind='trips' AND auth.uid()::text IN (payload->>'riderUid',payload->>'driverUid')))
 );
CREATE INDEX farad_stage_kind_owner ON farad_stage.records(namespace,kind,(payload->>'ownerUid'));
CREATE INDEX farad_stage_trip_rider ON farad_stage.records(namespace,kind,(payload->>'riderUid'));
CREATE INDEX farad_stage_trip_driver ON farad_stage.records(namespace,kind,(payload->>'driverUid'));
COMMIT;
 AND payload->>'driverUid' ~ '^[0-9a-f-]{36}))
);
ALTER TABLE farad_stage.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE farad_stage.records FORCE ROW LEVEL SECURITY;
REVOKE ALL ON farad_stage.records FROM PUBLIC, authenticated;
GRANT SELECT,INSERT,UPDATE ON farad_stage.records TO farad_stage_writer;
-- Deliberately metadata only: no direct payload/contact/location or writes for clients.
GRANT SELECT(namespace,kind,record_id) ON farad_stage.records TO authenticated;
CREATE POLICY farad_stage_service_select ON farad_stage.records
 FOR SELECT TO farad_stage_writer USING(namespace='synthetic-farad-v1');
CREATE POLICY farad_stage_service_insert ON farad_stage.records
 FOR INSERT TO farad_stage_writer WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_service_update ON farad_stage.records
 FOR UPDATE TO farad_stage_writer USING(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'))
 WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_participant_metadata ON farad_stage.records
 FOR SELECT TO authenticated USING(
  namespace='synthetic-farad-v1' AND auth.uid() IS NOT NULL AND auth.jwt()->>'aal'='aal2' AND
  ((kind IN ('users','drivers') AND record_id=auth.uid()::text)
    OR (kind='trips' AND auth.uid()::text IN (payload->>'riderUid',payload->>'driverUid')))
 );
CREATE INDEX farad_stage_kind_owner ON farad_stage.records(namespace,kind,(payload->>'ownerUid'));
CREATE INDEX farad_stage_trip_rider ON farad_stage.records(namespace,kind,(payload->>'riderUid'));
CREATE INDEX farad_stage_trip_driver ON farad_stage.records(namespace,kind,(payload->>'driverUid'));
COMMIT;
))
);
ALTER TABLE farad_stage.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE farad_stage.records FORCE ROW LEVEL SECURITY;
REVOKE ALL ON farad_stage.records FROM PUBLIC, authenticated;
GRANT SELECT,INSERT,UPDATE ON farad_stage.records TO farad_stage_writer;
-- Deliberately metadata only: no direct payload/contact/location or writes for clients.
GRANT SELECT(namespace,kind,record_id) ON farad_stage.records TO authenticated;
CREATE POLICY farad_stage_service_select ON farad_stage.records
 FOR SELECT TO farad_stage_writer USING(namespace='synthetic-farad-v1');
CREATE POLICY farad_stage_service_insert ON farad_stage.records
 FOR INSERT TO farad_stage_writer WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_service_update ON farad_stage.records
 FOR UPDATE TO farad_stage_writer USING(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'))
 WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions'));
CREATE POLICY farad_stage_participant_metadata ON farad_stage.records
 FOR SELECT TO authenticated USING(
  namespace='synthetic-farad-v1' AND auth.uid() IS NOT NULL AND auth.jwt()->>'aal'='aal2' AND
  ((kind IN ('users','drivers') AND record_id=auth.uid()::text)
    OR (kind='trips' AND auth.uid()::text IN (payload->>'riderUid',payload->>'driverUid')))
 );
CREATE INDEX farad_stage_kind_owner ON farad_stage.records(namespace,kind,(payload->>'ownerUid'));
CREATE INDEX farad_stage_trip_rider ON farad_stage.records(namespace,kind,(payload->>'riderUid'));
CREATE INDEX farad_stage_trip_driver ON farad_stage.records(namespace,kind,(payload->>'driverUid'));
COMMIT;
