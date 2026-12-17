# Q-Shield — Post-Quantum Cryptography Demo

Interactive web application comparing conventional **RSA-OAEP** against **NIST FIPS 203 ML-KEM** key establishment, **HKDF-SHA-256 + AES-256-GCM** message encryption, live benchmarking, quantum threat simulation, and dual-profile **Supabase PostgreSQL** persistence.

## Features
- **6-Step Interactive Demo:** Enter a plaintext payload, select `RSA-2048` / `RSA-3072` or `ML-KEM-512` / `ML-KEM-768` / `ML-KEM-1024`, run an Alice ↔ Bob handshake (with Eve's public wire view), encrypt/decrypt with HKDF-SHA-256 + AES-256-GCM, and run a 1-byte tamper test.
- **Benchmark Suite:** Side-by-side latency and byte-size comparison plus a full 5-algorithm sweep (`@noble/post-quantum` + Web Crypto API).
- **Quantum Threat Lab:** *"Harvest Now, Decrypt Later"* simulation contrasting Shor's Algorithm against Module-LWE lattice security.
- **Security Advisor:** Domain presets (Finance, Healthcare, IoT) recommending FIPS 203/204 parameter sets.
- **PostgreSQL Vault:** Switch between **Primary DB** and **Secondary DB** Supabase projects to store and manage encrypted session artifacts and benchmark history (`public.pqc_sessions`, `public.pqc_benchmarks`).

## Local Setup

```bash
npm install
cp .env.example .env.local
```

1. In Supabase Dashboard → **SQL Editor**, run [`supabase/migrations/001_pqc_schema.sql`](supabase/migrations/001_pqc_schema.sql).
2. Add your Supabase Project URL (`https://<project-ref>.supabase.co`) and Publishable Key (`sb_publishable_...`) in `.env.local` or in the in-app **Vault** tab.
3. Run the dev server:

```bash
npm run dev
```
