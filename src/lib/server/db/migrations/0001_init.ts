// Every Round 2 table (architecture R2-2), constraints (R2-4.1) and indexes (R2-4.2).
// Names and stored enum values are IRREVERSIBLE (IR2-2). No table or column holds audio (S-9, AC-21).

export const version = "0001_init";

export const sql = `
create table businesses (
  id text primary key,
  name text not null,
  city text null,
  type text not null check (type in ('hotel', 'restaurant', 'retail', 'salon', 'clinic', 'gym', 'custom')),
  custom_type_name text null,
  plan text null,
  is_demo boolean not null default false,
  demo_order integer null,
  created_at timestamptz not null,
  check ((type = 'custom') = (custom_type_name is not null)),
  check ((is_demo and plan is null) or (not is_demo and plan in ('lite', 'starter', 'growth')))
);

create table users (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  name text null,
  role_key text null,
  phone text null check (phone ~ '^[6-9][0-9]{9}$'),
  email text null,
  pin_hash text null,
  pin_failed_count integer not null default 0,
  pin_locked_until timestamptz null,
  last_reminded_at timestamptz null,
  removed_at timestamptz null,
  created_at timestamptz not null,
  unique (business_id, id),
  check (role <> 'owner' or (phone is not null and email is not null and pin_hash is not null)),
  check (role <> 'staff' or (name is not null and role_key is not null))
);
create unique index users_one_owner on users (business_id) where role = 'owner';
create unique index users_active_phone on users (phone) where removed_at is null and phone is not null;
create index users_business_created on users (business_id, created_at);

create table consents (
  id bigserial primary key,
  user_id text not null references users (id) on delete cascade,
  notice_version text not null,
  consented_at timestamptz not null
);

create table sessions (
  token_hash text primary key,
  user_id text not null references users (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  staff_mode boolean not null default false,
  created_at timestamptz not null,
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);
create index sessions_expires on sessions (expires_at);

create table otp_challenges (
  id bigserial primary key,
  phone text not null,
  purpose text not null check (purpose in ('signup', 'login', 'email_change')),
  target_email text null,
  user_id text null references users (id) on delete cascade,
  notice_version text null,
  consented_at timestamptz null,
  code_hash text null,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  used_at timestamptz null,
  replaced_at timestamptz null,
  check ((code_hash is null) = (target_email is null)),
  check (code_hash is not null or purpose = 'login')
);
create index otp_challenges_phone_created on otp_challenges (phone, created_at);

create table otp_phone_state (
  phone text primary key,
  failed_count integer not null default 0,
  locked_until timestamptz null
);

create table signup_tickets (
  token_hash text primary key,
  phone text not null,
  email text not null,
  notice_version text not null,
  consented_at timestamptz not null,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create table situations (
  business_id text not null references businesses (id) on delete cascade,
  id text not null,
  source text not null check (source in ('seed', 'owner')),
  content jsonb not null,
  sort_order integer not null,
  created_at timestamptz not null,
  primary key (business_id, id)
);

create table personas (
  business_id text not null,
  situation_id text not null,
  id text not null,
  difficulty text not null,
  content jsonb not null,
  primary key (business_id, situation_id, id),
  foreign key (business_id, situation_id) references situations (business_id, id) on delete cascade,
  unique (business_id, situation_id, difficulty)
);

create table attempts (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  staff_id text not null,
  situation_id text not null,
  persona_id text not null,
  lang text not null,
  customer_lang text null,
  mode text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_sec integer not null,
  end_reason text not null,
  push_to_talk_used boolean not null,
  turns jsonb not null,
  result jsonb not null,
  score integer not null check (score between 0 and 100),
  passed boolean not null,
  feedback jsonb not null,
  scoring_source text not null,
  metered boolean not null,
  minutes integer not null check (minutes >= 0),
  created_at timestamptz not null,
  foreign key (business_id, staff_id) references users (business_id, id) on delete cascade,
  foreign key (business_id, situation_id, persona_id) references personas (business_id, situation_id, id) on delete cascade,
  check (passed = (score >= 60)),
  check (metered or minutes = 0)
);
create index attempts_business_started on attempts (business_id, started_at);
create index attempts_business_staff_started on attempts (business_id, staff_id, started_at);
create index attempts_business_situation on attempts (business_id, situation_id);
create index attempts_staff_created on attempts (staff_id, created_at);

create table usage_ledger (
  id bigserial primary key,
  pool text not null,
  business_id text not null references businesses (id) on delete cascade,
  attempt_id text null references attempts (id) on delete set null,
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  minutes integer not null check (minutes > 0),
  created_at timestamptz not null
);
create index usage_ledger_pool_month on usage_ledger (pool, month);

create table audit_log (
  id bigserial primary key,
  business_id text not null references businesses (id) on delete cascade,
  actor_user_id text not null,
  action text not null check (action in ('staff_add', 'staff_remove')),
  staff_id text not null,
  created_at timestamptz not null
);
create index audit_log_business on audit_log (business_id);

create table push_subscriptions (
  id bigserial primary key,
  business_id text not null references businesses (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text,
  auth text,
  lang text not null,
  created_at timestamptz not null
);
create index push_subscriptions_user on push_subscriptions (user_id);

create table rate_limit_hits (
  id bigserial primary key,
  bucket text not null,
  at timestamptz not null
);
create index rate_limit_hits_bucket_at on rate_limit_hits (bucket, at);

create table job_runs (
  job text not null,
  run_key text not null,
  started_at timestamptz not null,
  finished_at timestamptz null,
  status text not null,
  details jsonb null,
  primary key (job, run_key)
);
`;
