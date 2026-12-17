-- Q-Shield Post-Quantum Cryptography Demo Schema for Supabase PostgreSQL
-- Stores encrypted session artifacts & benchmark telemetry (NEVER plaintext or shared secrets).

create table if not exists public.pqc_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_label text not null check (account_label in ('primary', 'secondary', 'custom')),
  algorithm_id text not null,
  algorithm_name text not null,
  quantum_status text not null check (quantum_status in ('vulnerable', 'quantum-safe')),
  message_length_bytes integer not null check (message_length_bytes >= 0),
  public_key_bytes integer not null check (public_key_bytes > 0),
  secret_key_bytes integer not null check (secret_key_bytes > 0),
  kem_ciphertext_bytes integer not null check (kem_ciphertext_bytes > 0),
  public_key_preview text not null,
  kem_ciphertext_preview text not null,
  aes_iv_hex text not null,
  aes_ciphertext_hex text not null,
  aes_auth_tag_hex text not null,
  keygen_ms double precision not null check (keygen_ms >= 0),
  encaps_ms double precision not null check (encaps_ms >= 0),
  decaps_ms double precision not null check (decaps_ms >= 0),
  aes_encrypt_ms double precision not null check (aes_encrypt_ms >= 0),
  aes_decrypt_ms double precision not null check (aes_decrypt_ms >= 0),
  total_ms double precision not null check (total_ms >= 0)
);

create index if not exists idx_pqc_sessions_created_at
  on public.pqc_sessions (created_at desc);

create index if not exists idx_pqc_sessions_account_algo
  on public.pqc_sessions (account_label, algorithm_id);

create table if not exists public.pqc_benchmarks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_label text not null check (account_label in ('primary', 'secondary', 'custom')),
  algorithm_id text not null,
  algorithm_name text not null,
  total_ms double precision not null check (total_ms >= 0),
  keygen_ms double precision not null check (keygen_ms >= 0),
  encaps_ms double precision not null check (encaps_ms >= 0),
  decaps_ms double precision not null check (decaps_ms >= 0),
  public_key_bytes integer not null check (public_key_bytes > 0),
  kem_ciphertext_bytes integer not null check (kem_ciphertext_bytes > 0),
  quantum_status text not null check (quantum_status in ('vulnerable', 'quantum-safe'))
);

create index if not exists idx_pqc_benchmarks_created_at
  on public.pqc_benchmarks (created_at desc);

-- Expose tables to Supabase Data API & enforce Row-Level Security
grant usage on schema public to anon, authenticated;
grant select, insert, delete on table public.pqc_sessions to anon, authenticated;
grant select, insert, delete on table public.pqc_benchmarks to anon, authenticated;

alter table public.pqc_sessions enable row level security;
alter table public.pqc_benchmarks enable row level security;

-- Public demo policies (note: for user-authenticated production apps, scope by auth.uid())
drop policy if exists "Allow demo read pqc_sessions" on public.pqc_sessions;
create policy "Allow demo read pqc_sessions"
  on public.pqc_sessions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow demo insert pqc_sessions" on public.pqc_sessions;
create policy "Allow demo insert pqc_sessions"
  on public.pqc_sessions
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow demo delete pqc_sessions" on public.pqc_sessions;
create policy "Allow demo delete pqc_sessions"
  on public.pqc_sessions
  for delete
  to anon, authenticated
  using (true);

drop policy if exists "Allow demo read pqc_benchmarks" on public.pqc_benchmarks;
create policy "Allow demo read pqc_benchmarks"
  on public.pqc_benchmarks
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow demo insert pqc_benchmarks" on public.pqc_benchmarks;
create policy "Allow demo insert pqc_benchmarks"
  on public.pqc_benchmarks
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow demo delete pqc_benchmarks" on public.pqc_benchmarks;
create policy "Allow demo delete pqc_benchmarks"
  on public.pqc_benchmarks
  for delete
  to anon, authenticated
  using (true);
