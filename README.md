# Q-Shield Command Center — Post-Quantum Cryptography Demo

Interactive web application demonstrating **Classical RSA Key Establishment** versus **NIST FIPS 203 ML-KEM** and **Hybrid ECDH P-256 + ML-KEM-768**, paired with **HKDF-SHA-256 + AES-GCM (256/128-bit)** authenticated encryption, performance/size comparisons, quantum threat modeling, and dual-database **Supabase PostgreSQL** persistence.

## Features (Aligned with Research Documentation v1.0)
- **Step 1 — Message & Context:** Enter plaintext (e.g. `"My personal banking information."`), optional Associated Data (AAD), and select `AES-256-GCM` or `AES-128-GCM`.
- **Step 2 — Algorithm Selection:** Choose Classical RSA (`RSA-2048` / `RSA-3072`), Post-Quantum ML-KEM (`ML-KEM-512` / `768` / `1024`), or **Hybrid (`ECDH P-256 + ML-KEM-768`)**.
- **Step 3 — Alice ↔ Bob Key Establishment:** Live keypair generation, encapsulation/wrapping, decapsulation, and Eve's public wire inspection.
- **Step 4 — AES-GCM Encryption & Integrity:** Displays 96-bit IV, ciphertext, 128-bit auth tag, optional AAD binding, verified decryption, plus 1-byte ciphertext and AAD tamper tests.
- **Step 5 — Performance & Size Telemetry:** Side-by-side comparison (including `RSA-3072 vs. ML-KEM-768` equivalent security and `Run All 6` sweep), plus FIPS 203 Table 1 & native hardware reference tables.
- **Step 6 — Quantum Threat Lab:** *"Harvest Now, Decrypt Later"* simulation contrasting Shor's Algorithm (RSA/DH/ECDH) and Grover's Algorithm (AES/SHA), plus NIST IR 8547 (2030/2035) transition timeline.
- **Research Documentation & Advisor:** Dedicated **Research** view with technical background, FIPS 203 / size / performance tables, conclusions, and references `[1]`–`[7]`, plus domain recommendations (including Hybrid Migration, Maritime OT, and CNSA 2.0).
- **PostgreSQL Vault (Dual Database Support):** Switch between **Primary DB** and **Secondary DB** Supabase PostgreSQL projects to persist encrypted session artifacts and benchmark telemetry (`public.pqc_sessions`, `public.pqc_benchmarks`).

## Local Setup

```bash
npm install
cp .env.example .env.local
```

1. In Supabase Dashboard → **SQL Editor**, run [`supabase/migrations/001_pqc_schema.sql`](supabase/migrations/001_pqc_schema.sql).
2. Add your Supabase Project URL (`https://<project-ref>.supabase.co`) and Publishable Key (`sb_publishable_...`) in `.env.local` or directly in the **Vault** tab.
3. Run the dev server:

```bash
npm run dev
```
