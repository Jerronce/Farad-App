-- Disposable Farad typed logistics rehearsal; never mount/expose this schema or run in production.
-- Apply after postgres-migration.sql to an empty synthetic database.
BEGIN;
CREATE SCHEMA farad_stage_typed;
REVOKE ALL ON SCHEMA farad_stage_typed FROM PUBLIC;
GRANT USAGE ON SCHEMA farad_stage_typed TO farad_stage_writer,authenticated;
-- Fail closed if the earlier generic rehearsal already contains typed rows.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM farad_stage.records WHERE kind IN ('trips','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage')) THEN
  RAISE EXCEPTION 'Typed rehearsal requires a fresh disposable database';
 END IF;
END $$;
-- Enforce that the trusted writer cannot bypass typed constraints through old generic kinds.
ALTER POLICY farad_stage_service_insert ON farad_stage.records WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions','trips','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage'));
ALTER POLICY farad_stage_service_update ON farad_stage.records USING(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions','trips','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage')) WITH CHECK(namespace='synthetic-farad-v1' AND kind NOT IN ('farad_entitlements','farad_credit_wallets','subscriptions','trips','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage'));
CREATE TABLE farad_stage_typed.trips (
 namespace text NOT NULL CHECK(namespace='synthetic-farad-v1'),
 kind text NOT NULL CHECK(kind='trips'),
 record_id text NOT NULL CHECK(record_id ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536 AND payload ? 'id' AND payload->>'id'=record_id),
 rider_uid uuid GENERATED ALWAYS AS ((payload->>'riderUid')::uuid) STORED NOT NULL,
 driver_uid uuid GENERATED ALWAYS AS ((payload->>'driverUid')::uuid) STORED NOT NULL,
 status text GENERATED ALWAYS AS (payload->>'status') STORED NOT NULL CHECK(status IN ('awaiting_driver_response','confirmed','en_route','arrived','in_transit','completed','cancelled','rejected','expired')),
 amount_cents bigint GENERATED ALWAYS AS ((payload->'quote'->>'amountCents')::bigint) STORED NOT NULL CHECK(amount_cents BETWEEN 0 AND 100000000),
 created_ms bigint GENERATED ALWAYS AS ((payload->>'createdAt')::bigint) STORED NOT NULL CHECK(created_ms>0),
 updated_ms bigint GENERATED ALWAYS AS ((payload->>'updatedAt')::bigint) STORED NOT NULL CHECK(updated_ms>=created_ms),
 accept_until_ms bigint GENERATED ALWAYS AS ((payload->>'acceptUntil')::bigint) STORED NOT NULL CHECK(accept_until_ms>=created_ms),
 PRIMARY KEY(namespace,kind,record_id), UNIQUE(namespace,record_id),
 CHECK(payload @> '{"schemaVersion":1,"simulationOnly":true,"paymentStatus":"unpaid","quote":{"currency":"USD","estimated":true}}'::jsonb),
 CHECK((jsonb_typeof(payload->'quote'->'amountCents')='number') IS TRUE),
 CHECK((jsonb_typeof(payload->'notifications')='array' AND jsonb_array_length(payload->'notifications')<=20) IS TRUE),
 CHECK((status NOT IN ('confirmed','en_route','arrived','in_transit','completed') OR jsonb_typeof(payload->'receipt')='object') IS TRUE),
 CHECK(payload->'receipt' IS NULL OR payload->'receipt'='null'::jsonb OR (
    jsonb_typeof(payload->'receipt')='object' AND payload->'receipt'->>'bookingId'=record_id
    AND (payload->'receipt'->>'confirmedBy')::uuid=driver_uid AND payload->'receipt'->>'currency'='USD'
    AND payload->'receipt'->>'provider'='Farad volunteer simulation; no real trip or payment'
    AND (payload->'receipt'->>'amountCents')::bigint=amount_cents) IS TRUE),
 CHECK(payload->'tracking' IS NULL OR payload->'tracking'='null'::jsonb OR (
    status IN ('confirmed','en_route','arrived','in_transit') AND payload->'tracking'->>'source'='assigned_driver_browser'
    AND (payload->'tracking'->>'lat')::numeric BETWEEN -90 AND 90 AND (payload->'tracking'->>'lon')::numeric BETWEEN -180 AND 180
    AND (payload->'tracking'->>'accuracy')::numeric BETWEEN 0 AND 10000) IS TRUE)
);
CREATE INDEX farad_typed_trip_rider ON farad_stage_typed.trips(namespace,rider_uid,created_ms DESC);
CREATE INDEX farad_typed_trip_driver ON farad_stage_typed.trips(namespace,driver_uid,created_ms DESC);
CREATE UNIQUE INDEX farad_typed_one_active_driver ON farad_stage_typed.trips(namespace,driver_uid) WHERE status IN ('confirmed','en_route','arrived','in_transit');
CREATE TABLE farad_stage_typed.quotes (
 namespace text NOT NULL CHECK(namespace='synthetic-farad-v1'),
 kind text NOT NULL CHECK(kind='farad_quotes'),
 record_id text NOT NULL CHECK(record_id ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536 AND payload ? 'id' AND payload->>'id'=record_id),
 owner_uid uuid GENERATED ALWAYS AS ((payload->>'ownerUid')::uuid) STORED NOT NULL,
 driver_uid uuid GENERATED ALWAYS AS ((payload->>'driverId')::uuid) STORED NOT NULL,
 amount_cents bigint GENERATED ALWAYS AS ((payload->>'amountCents')::bigint) STORED NOT NULL CHECK(amount_cents BETWEEN 0 AND 100000000),
 created_ms bigint GENERATED ALWAYS AS ((payload->>'createdAt')::bigint) STORED NOT NULL CHECK(created_ms>0),
 expires_ms bigint GENERATED ALWAYS AS ((payload->>'expiresAt')::bigint) STORED NOT NULL CHECK(expires_ms>created_ms),
 approval_hash text GENERATED ALWAYS AS (payload->>'approvalToken') STORED NOT NULL CHECK(approval_hash~'^[a-f0-9]{64}$'),
 used_by text GENERATED ALWAYS AS (payload->>'usedBy') STORED,
 PRIMARY KEY(namespace,kind,record_id), UNIQUE(namespace,used_by),
 FOREIGN KEY(namespace,used_by) REFERENCES farad_stage_typed.trips(namespace,record_id),
 CHECK(payload @> '{"simulationOnly":true,"currency":"USD"}'::jsonb),
 CHECK((jsonb_typeof(payload->'amountCents')='number') IS TRUE)
);
CREATE TABLE farad_stage_typed.booking_requests (
 namespace text NOT NULL CHECK(namespace='synthetic-farad-v1'),
 kind text NOT NULL CHECK(kind='farad_booking_requests'),
 record_id text NOT NULL CHECK(record_id~'^[a-f0-9]{64}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536 AND payload ? 'id' AND payload->>'id'=record_id),
 owner_uid uuid GENERATED ALWAYS AS ((payload->>'ownerUid')::uuid) STORED NOT NULL,
 booking_id text GENERATED ALWAYS AS (payload->>'bookingId') STORED NOT NULL,
 payload_hash text GENERATED ALWAYS AS (payload->>'payloadHash') STORED NOT NULL CHECK(payload_hash~'^[a-f0-9]{64}$'),
 PRIMARY KEY(namespace,kind,record_id), UNIQUE(namespace,booking_id),
 FOREIGN KEY(namespace,booking_id) REFERENCES farad_stage_typed.trips(namespace,record_id)
);
CREATE TABLE farad_stage_typed.usage_counters (
 namespace text NOT NULL CHECK(namespace='synthetic-farad-v1'),
 kind text NOT NULL CHECK(kind IN ('farad_lifetime_usage','farad_monthly_usage')),
 record_id text NOT NULL CHECK(record_id~'^[a-f0-9]{64}$'),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536 AND payload ? 'id' AND payload->>'id'=record_id),
 owner_uid uuid GENERATED ALWAYS AS ((payload->>'ownerUid')::uuid) STORED NOT NULL,
 period text GENERATED ALWAYS AS (CASE WHEN kind='farad_lifetime_usage' THEN 'lifetime' ELSE payload->>'month' END) STORED NOT NULL,
 ai_commands bigint GENERATED ALWAYS AS ((payload->>'aiCommands')::bigint) STORED NOT NULL CHECK(ai_commands BETWEEN 0 AND 9007199254740991),
 driver_searches bigint GENERATED ALWAYS AS ((payload->>'driverSearches')::bigint) STORED NOT NULL CHECK(driver_searches BETWEEN 0 AND 9007199254740991),
 dispatches bigint GENERATED ALWAYS AS ((payload->>'dispatches')::bigint) STORED NOT NULL CHECK(dispatches BETWEEN 0 AND 9007199254740991),
 PRIMARY KEY(namespace,kind,record_id), UNIQUE(namespace,owner_uid,period),
 CHECK((jsonb_typeof(payload->'aiCommands')='number' AND jsonb_typeof(payload->'driverSearches')='number' AND jsonb_typeof(payload->'dispatches')='number') IS TRUE),
 CHECK((kind='farad_lifetime_usage' AND period='lifetime' AND payload @> '{"version":1}'::jsonb) OR (kind='farad_monthly_usage' AND period~'^[0-9]{4}-(0[1-9]|1[0-2])$'))
);
CREATE FUNCTION farad_stage_typed.trip_transition_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE oldstatus text:=OLD.payload->>'status'; newstatus text:=NEW.payload->>'status';
BEGIN
 IF NEW.namespace<>OLD.namespace OR NEW.kind<>OLD.kind OR NEW.record_id<>OLD.record_id OR
    (NEW.payload-ARRAY['status','updatedAt','notifications','contact','receipt','tracking','refundStatus']) IS DISTINCT FROM (OLD.payload-ARRAY['status','updatedAt','notifications','contact','receipt','tracking','refundStatus']) OR
    (NEW.payload->>'updatedAt')::bigint<(OLD.payload->>'updatedAt')::bigint THEN RAISE EXCEPTION 'Immutable trip fields' USING ERRCODE='23514'; END IF;
 IF newstatus=oldstatus THEN
  IF oldstatus NOT IN ('confirmed','en_route','arrived','in_transit') OR (NEW.payload-ARRAY['tracking','updatedAt']) IS DISTINCT FROM (OLD.payload-ARRAY['tracking','updatedAt']) THEN RAISE EXCEPTION 'Only assigned tracking updates permitted' USING ERRCODE='23514'; END IF;
 ELSIF NOT ((oldstatus='awaiting_driver_response' AND newstatus IN ('confirmed','rejected','cancelled','expired'))
       OR (oldstatus='confirmed' AND newstatus IN ('en_route','cancelled'))
       OR (oldstatus='en_route' AND newstatus IN ('arrived','cancelled'))
       OR (oldstatus='arrived' AND newstatus IN ('in_transit','cancelled'))
       OR (oldstatus='in_transit' AND newstatus='completed')) THEN
  RAISE EXCEPTION 'Out of order trip transition' USING ERRCODE='23514';
 END IF;
 IF newstatus<>'confirmed' AND ((NEW.payload->'receipt') IS DISTINCT FROM (OLD.payload->'receipt') OR (NEW.payload->'contact') IS DISTINCT FROM (OLD.payload->'contact')) THEN RAISE EXCEPTION 'Immutable trip receipt/contact' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER farad_typed_trip_transition BEFORE UPDATE ON farad_stage_typed.trips FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.trip_transition_guard();
CREATE FUNCTION farad_stage_typed.quote_immutable_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.namespace<>OLD.namespace OR NEW.kind<>OLD.kind OR NEW.record_id<>OLD.record_id OR
    (NEW.payload-'usedBy') IS DISTINCT FROM (OLD.payload-'usedBy') OR
    (OLD.payload->>'usedBy' IS NOT NULL AND (NEW.payload->>'usedBy') IS DISTINCT FROM (OLD.payload->>'usedBy')) THEN
  RAISE EXCEPTION 'Immutable or consumed quote' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER farad_typed_quote_guard BEFORE UPDATE ON farad_stage_typed.quotes FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.quote_immutable_guard();
CREATE FUNCTION farad_stage_typed.request_immutable_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.namespace<>OLD.namespace OR NEW.kind<>OLD.kind OR NEW.record_id<>OLD.record_id OR NEW.payload IS DISTINCT FROM OLD.payload THEN RAISE EXCEPTION 'Immutable booking idempotency request' USING ERRCODE='23514'; END IF;RETURN NEW;
END $$;
CREATE TRIGGER farad_typed_request_guard BEFORE UPDATE ON farad_stage_typed.booking_requests FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.request_immutable_guard();
CREATE FUNCTION farad_stage_typed.usage_monotonic_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.namespace<>OLD.namespace OR NEW.kind<>OLD.kind OR NEW.record_id<>OLD.record_id OR
    (NEW.payload-ARRAY['aiCommands','driverSearches','dispatches','updatedAt']) IS DISTINCT FROM (OLD.payload-ARRAY['aiCommands','driverSearches','dispatches','updatedAt']) OR
    (NEW.payload->>'aiCommands')::bigint<(OLD.payload->>'aiCommands')::bigint OR
    (NEW.payload->>'driverSearches')::bigint<(OLD.payload->>'driverSearches')::bigint OR
    (NEW.payload->>'dispatches')::bigint<(OLD.payload->>'dispatches')::bigint THEN
  RAISE EXCEPTION 'Usage owner, period or counter reset denied' USING ERRCODE='23514';
 END IF;RETURN NEW;
END $$;
CREATE TRIGGER farad_typed_usage_guard BEFORE UPDATE ON farad_stage_typed.usage_counters FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.usage_monotonic_guard();
-- Cross-table integrity is checked after the complete source transaction (trip,
-- quote consumption and idempotency request are written in that order).
CREATE FUNCTION farad_stage_typed.verify_linked_trip() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE tripid text; ns text:=NEW.namespace;
BEGIN
 IF TG_TABLE_NAME='trips' THEN tripid:=NEW.record_id;
 ELSIF TG_TABLE_NAME='quotes' THEN tripid:=NEW.used_by;
 ELSE tripid:=NEW.booking_id;
 END IF;
 IF tripid IS NULL THEN RETURN NULL;END IF;
 IF NOT EXISTS(
  SELECT 1 FROM farad_stage_typed.trips t
  JOIN farad_stage_typed.quotes q ON q.namespace=t.namespace AND q.used_by=t.record_id
  JOIN farad_stage_typed.booking_requests req ON req.namespace=t.namespace AND req.booking_id=t.record_id
  WHERE t.namespace=ns AND t.record_id=tripid AND q.owner_uid=t.rider_uid AND q.driver_uid=t.driver_uid AND q.amount_cents=t.amount_cents AND req.owner_uid=t.rider_uid
 ) THEN RAISE EXCEPTION 'Missing or mismatched trip quote/request participants' USING ERRCODE='23514';END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER farad_typed_trip_link AFTER INSERT OR UPDATE ON farad_stage_typed.trips DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.verify_linked_trip();
CREATE CONSTRAINT TRIGGER farad_typed_quote_link AFTER INSERT OR UPDATE ON farad_stage_typed.quotes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.verify_linked_trip();
CREATE CONSTRAINT TRIGGER farad_typed_request_link AFTER INSERT OR UPDATE ON farad_stage_typed.booking_requests DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION farad_stage_typed.verify_linked_trip();
-- Private service role only; user role can read trip metadata, never payload.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA farad_stage_typed FROM PUBLIC,authenticated;
DO $$ DECLARE t text;
BEGIN FOREACH t IN ARRAY ARRAY['trips','quotes','booking_requests','usage_counters'] LOOP
 EXECUTE format('ALTER TABLE farad_stage_typed.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE farad_stage_typed.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON farad_stage_typed.%I FROM PUBLIC,authenticated',t);
 EXECUTE format('GRANT SELECT,INSERT,UPDATE ON farad_stage_typed.%I TO farad_stage_writer',t);
 EXECUTE format('CREATE POLICY farad_typed_service_read ON farad_stage_typed.%I FOR SELECT TO farad_stage_writer USING(namespace=''synthetic-farad-v1'')',t);
 EXECUTE format('CREATE POLICY farad_typed_service_insert ON farad_stage_typed.%I FOR INSERT TO farad_stage_writer WITH CHECK(namespace=''synthetic-farad-v1'')',t);
 EXECUTE format('CREATE POLICY farad_typed_service_update ON farad_stage_typed.%I FOR UPDATE TO farad_stage_writer USING(namespace=''synthetic-farad-v1'') WITH CHECK(namespace=''synthetic-farad-v1'')',t);
 END LOOP;END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA farad_stage_typed TO farad_stage_writer;
GRANT SELECT(namespace,kind,record_id,status) ON farad_stage_typed.trips TO authenticated;
CREATE POLICY farad_typed_trip_participant ON farad_stage_typed.trips FOR SELECT TO authenticated USING(namespace='synthetic-farad-v1' AND auth.uid() IS NOT NULL AND auth.jwt()->>'aal'='aal2' AND auth.uid() IN (rider_uid,driver_uid));
COMMIT;
