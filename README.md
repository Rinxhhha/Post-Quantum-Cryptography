# Q-Shield Command Center — Post-Quantum Cryptography Demo

Interactive web application demonstrating conventional **RSA-OAEP** vs. **NIST FIPS 203 ML-KEM** key establishment, **AES-256-GCM** message encryption, performance benchmarking, quantum threat simulation, and dual-account **Supabase PostgreSQL** persistence.

## Features
- **Step 1 — Payload Studio:** Enter any sensitive message (e.g., `"My personal banking information."`).
- **Step 2 — Algorithm Selection:** Choose between `RSA-2048` / `RSA-3072` (Web Crypto API) and `ML-KEM-512` / `ML-KEM-768` / `ML-KEM-1024` (`@noble/post-quantum`).
- **Step 3 — Alice ↔ Bob Key Establishment:** Live keypair generation, encapsulation/wrapping, decapsulation, and Eve's public wire inspection.
- **Step 4 — AES-256-GCM Encryption & Integrity:** Displays 96-bit IV, ciphertext, 128-bit auth tag, verified decryption, and a 1-byte tamper test.
- **Step 5 — Performance & Size Telemetry:** Side-by-side execution time, public key size, and ciphertext size comparison.
- **Step 6 — Quantum Threat Lab:** *"Harvest Now, Decrypt Later"* simulation contrasting Shor's Algorithm against Module-LWE lattice security.
- **PostgreSQL Vault (Dual Database Support):** Switch between **Primary DB** and **Secondary DB** Supabase PostgreSQL projects to persist encrypted session artifacts and benchmark telemetry (`public.pqc_sessions`, `public.pqc_benchmarks`).

## Local Setup

```bash
npm install
cp .env.example .env.local
```

1. In Supabase Dashboard → **SQL Editor**, run [`supabase/migrations/001_pqc_schema.sql`](supabase/migrations/001_pqc_schema.sql).
2. Add your Supabase Project URL (`https://<project-ref>.supabase.co`) and Publishable Key (`sb_publishable_...`) in `.env.local` or directly in the in-app **PostgreSQL Vault** tab.
3. Run the dev server:

```bash
npm run dev
```
