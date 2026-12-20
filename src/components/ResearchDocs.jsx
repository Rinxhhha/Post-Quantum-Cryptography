import React from 'react';
import { BookOpen, FileText, Layers, ShieldCheck } from 'lucide-react';
import {
  EQUIV_SIZE_TABLE,
  FIPS_203_TABLE,
  HARDWARE_PERF_TABLE,
  RESEARCH_REFERENCES,
} from '../data/researchSpec';

export default function ResearchDocs() {
  return (
    <div className="stack">
      <div className="card">
        <div className="row-gap" style={{ marginBottom: '6px' }}>
          <span className="pill pill-cyan">
            <BookOpen size={12} /> Research Documentation v1.0
          </span>
          <span className="pill">Educational / Research</span>
        </div>
        <h2 className="section-title">
          Classical RSA Key Establishment vs. Post-Quantum ML-KEM with AES-GCM Hybrid Encryption
        </h2>
        <p className="section-desc">
          Technical analysis for cybersecurity curricula, maritime cybersecurity awareness programs,
          and post-quantum migration planning. All cryptographic operations execute locally in a
          controlled browser environment.
        </p>
      </div>

      {/* Technical Background: Classical RSA vs ML-KEM */}
      <div className="grid-2">
        <div className="card">
          <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '8px' }}>
            3.1 Classical RSA Key Establishment
          </h3>
          <p className="section-desc" style={{ marginBottom: '10px' }}>
            RSA relies on the hardness of integer factorization. Bob generates an RSA keypair; Alice
            encrypts a random 32-byte symmetric key under Bob&apos;s public key with{' '}
            <code className="mono">RSA-OAEP</code>, and Bob decrypts it with his private key.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <li>
              <strong>NIST SP 800-57:</strong> Maps RSA-2048 to ~112 bits of classical security and
              RSA-3072 to 128 bits.
            </li>
            <li>
              <strong>No Forward Secrecy:</strong> RSA key transport was removed from{' '}
              <strong>TLS 1.3</strong> in favor of ephemeral Diffie–Hellman / ECDH.
            </li>
            <li>
              <strong>Private-Key Bottleneck:</strong> Recipient RSA decryption is computationally
              expensive compared to modern alternatives.
            </li>
          </ul>
        </div>

        <div className="card">
          <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '8px' }}>
            3.2 ML-KEM (NIST FIPS 203)
          </h3>
          <p className="section-desc" style={{ marginBottom: '10px' }}>
            Published on <strong>13 August 2024</strong> (derived from CRYSTALS-Kyber, not
            byte-compatible with earlier drafts). Security rests on{' '}
            <strong>Module Learning With Errors (MLWE)</strong> over a polynomial ring.
          </p>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            <li>
              <strong>KEM Paradigm:</strong> Alice encapsulates against Bob&apos;s public key to
              obtain a ciphertext and a fixed <strong>32-byte (256-bit)</strong> shared secret.
            </li>
            <li>
              <strong>NIST Default:</strong> <strong>ML-KEM-768</strong> balances a large security
              margin with low CPU overhead.
            </li>
            <li>
              <strong>NSA CNSA 2.0:</strong> Requires <strong>ML-KEM-1024</strong> for national
              security systems.
            </li>
          </ul>
        </div>
      </div>

      {/* Table 1: FIPS 203 Parameter Sets */}
      <div className="card">
        <div className="row-between" style={{ marginBottom: '10px' }}>
          <h3 className="section-title" style={{ fontSize: '15.5px', margin: 0 }}>
            Table 1. ML-KEM Parameter Sets (FIPS 203, Table 3)
          </h3>
          <span className="pill pill-emerald">Fixed 32 B Shared Secret</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Parameter Set</th>
                <th>NIST Category</th>
                <th>Public Key (B)</th>
                <th>Private Key (B)</th>
                <th>Ciphertext (B)</th>
                <th>Shared Secret (B)</th>
                <th>Use Case</th>
              </tr>
            </thead>
            <tbody>
              {FIPS_203_TABLE.map((row) => (
                <tr key={row.parameterSet}>
                  <td className="strong">{row.parameterSet}</td>
                  <td>{row.nistCategory}</td>
                  <td className="mono">{row.publicKeyBytes.toLocaleString()}</td>
                  <td className="mono">{row.privateKeyBytes.toLocaleString()}</td>
                  <td className="mono">{row.ciphertextBytes.toLocaleString()}</td>
                  <td className="mono">{row.sharedSecretBytes}</td>
                  <td>{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2 & Table 3 */}
      <div className="grid-2">
        <div className="card">
          <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '10px' }}>
            Table 2. Size Comparison (RSA-3072 vs. ML-KEM-768)
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>RSA-3072 (OAEP)</th>
                  <th>ML-KEM-768</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {EQUIV_SIZE_TABLE.map((row) => (
                  <tr key={row.metric}>
                    <td className="strong">{row.metric}</td>
                    <td className="mono">{row.rsa3072}</td>
                    <td className="mono">{row.mlkem768}</td>
                    <td>{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '10px' }}>
            Table 3. Native Hardware Performance (Reference)
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Operation</th>
                  <th>ML-KEM-768</th>
                  <th>RSA-2048 Private</th>
                  <th>Relative</th>
                </tr>
              </thead>
              <tbody>
                {HARDWARE_PERF_TABLE.map((row) => (
                  <tr key={row.operation}>
                    <td className="strong">{row.operation}</td>
                    <td className="mono">{row.mlkem768}</td>
                    <td className="mono">{row.rsa2048}</td>
                    <td>{row.relative}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="section-desc" style={{ marginTop: '10px', fontSize: '12px' }}>
            On x86-64 native implementations (e.g., liboqs), ML-KEM key establishment runs ~10–50×
            faster on recipient decapsulation than RSA-2048 decryption.
          </p>
        </div>
      </div>

      {/* Conclusions & Migration Recommendations */}
      <div className="card">
        <div className="row-gap" style={{ marginBottom: '8px' }}>
          <Layers size={16} color="#34d399" />
          <h3 className="section-title" style={{ fontSize: '15.5px', margin: 0 }}>
            7. Conclusions &amp; Recommended Migration Path
          </h3>
        </div>
        <div className="alert alert-emerald" style={{ marginBottom: '12px' }}>
          <div className="row-gap" style={{ fontWeight: 600, marginBottom: '4px' }}>
            <ShieldCheck size={15} /> Recommended Strategy: Hybrid ECDH + ML-KEM-768 → Pure ML-KEM
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            During migration (NIST IR 8547: classical deprecation after 2030, disallowance after
            2035), deploy <strong>hybrid key establishment</strong> (classical ECDH/X25519 +
            ML-KEM-768) paired with <strong>AES-256-GCM</strong> for long-lived confidentiality,
            transitioning to pure ML-KEM once confidence in lattice assumptions deepens.
          </div>
        </div>

        <div className="row-gap" style={{ marginBottom: '8px' }}>
          <FileText size={15} color="#94a3b8" />
          <strong style={{ fontSize: '14px' }}>8. Selected References</strong>
        </div>
        <div className="stack" style={{ gap: '6px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          {RESEARCH_REFERENCES.map((ref) => (
            <div key={ref.id}>
              <span className="mono" style={{ color: 'var(--accent-cyan)', marginRight: '8px' }}>
                {ref.id}
              </span>
              <strong style={{ color: 'var(--text-primary)' }}>{ref.title}:</strong> {ref.detail}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
