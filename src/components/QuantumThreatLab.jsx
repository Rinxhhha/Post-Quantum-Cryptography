import React, { useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Eye,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Zap,
} from 'lucide-react';
import { toHex } from '../crypto/pqcEngine';

const THREAT_MATRIX = [
  {
    scheme: 'RSA-2048 / RSA-3072',
    usage: 'Key Transport & Signatures',
    assumption: 'Integer Factorization (N = p × q)',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Broken (Polynomial Time)',
    effectiveSecurity: '0 bits against CRQC',
    status: 'vulnerable',
    mitigation: 'Migrate to ML-KEM (FIPS 203) & ML-DSA (FIPS 204)',
  },
  {
    scheme: 'ECC / ECDH / ECDSA (P-256)',
    usage: 'TLS Handshakes & Auth',
    assumption: 'Elliptic Curve Discrete Log (ECDLP)',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Broken (Polynomial Time)',
    effectiveSecurity: '0 bits against CRQC',
    status: 'vulnerable',
    mitigation: 'Migrate to ML-KEM + X25519 Hybrid, then pure PQC',
  },
  {
    scheme: 'ML-KEM-768 / 1024 (FIPS 203)',
    usage: 'Post-Quantum Key Encapsulation',
    assumption: 'Module Learning With Errors (MLWE)',
    quantumAlgo: 'No efficient quantum attack known',
    impact: 'Quantum-Resistant',
    effectiveSecurity: '192-bit / 256-bit (Cat. 3 / 5)',
    status: 'safe',
    mitigation: 'Recommended NIST standard replacement',
  },
  {
    scheme: 'AES-256-GCM',
    usage: 'Bulk Symmetric Encryption',
    assumption: 'Pseudo-Random Permutation',
    quantumAlgo: "Grover's Search Algorithm",
    impact: 'Quadratic Speedup (√2²⁵⁶ = 2¹²⁸)',
    effectiveSecurity: '128-bit quantum security',
    status: 'caution-safe',
    mitigation: 'Use 256-bit keys (avoid AES-128 for long-term secrets)',
  },
];

export default function QuantumThreatLab({
  message,
  rsaResult,
  mlkemResult,
  activeResult,
}) {
  const [attackLaunched, setAttackLaunched] = useState(false);
  const [attackProgress, setAttackProgress] = useState(0);

  const launchHarvestAttack = () => {
    setAttackLaunched(true);
    setAttackProgress(0);
    let p = 0;
    const timer = setInterval(() => {
      p += 18;
      if (p >= 100) {
        setAttackProgress(100);
        clearInterval(timer);
      } else {
        setAttackProgress(p);
      }
    }, 90);
  };

  const resetSimulation = () => {
    setAttackLaunched(false);
    setAttackProgress(0);
  };

  const capturedRsa = rsaResult || (activeResult?.spec?.kind === 'rsa' ? activeResult : null);
  const capturedPqc = mlkemResult || (activeResult?.spec?.kind === 'ml-kem' ? activeResult : null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header Card */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <span className="pill pill-rose">
                <Cpu size={14} /> Step 6 — Quantum Threat Lab
              </span>
              <span className="pill pill-amber">Harvest Now, Decrypt Later</span>
            </div>
            <h2 style={{ margin: '4px 0 6px', fontSize: '20px' }}>
              Why Classical Key Exchange Fails Against Quantum Computers
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13.5px', maxWidth: '780px' }}>
              An adversary (&ldquo;Eve&rdquo;) can record encrypted traffic today and store it until a
              Cryptographically Relevant Quantum Computer (CRQC) exists. Test what happens to your
              captured session when Eve runs <strong>Shor&apos;s Algorithm</strong>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn btn-danger" onClick={launchHarvestAttack}>
              <Zap size={16} />
              {attackLaunched ? 'Re-Run Quantum Attack' : 'Simulate Shor’s Attack'}
            </button>
            {attackLaunched && (
              <button className="btn btn-ghost" onClick={resetSimulation}>
                Reset
              </button>
            )}
          </div>
        </div>

        {attackLaunched && (
          <div style={{ marginTop: '16px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                color: 'var(--text-secondary)',
                marginBottom: '6px',
              }}
            >
              <span className="mono">
                {attackProgress < 100
                  ? 'Running Quantum Fourier Transform / Period-Finding Simulation…'
                  : 'Quantum Simulation Complete (CRQC Period-Finding Finished)'}
              </span>
              <span className="mono">{attackProgress}%</span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{
                  width: `${attackProgress}%`,
                  background: 'linear-gradient(90deg, #f43f5e, #f59e0b)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Side-by-Side Harvest Attack Simulation */}
      <div className="grid-2">
        {/* RSA Target */}
        <div
          className="card"
          style={{
            borderColor:
              attackLaunched && attackProgress === 100
                ? 'rgba(244, 63, 94, 0.55)'
                : 'var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={18} color="#fb7185" />
              <h3 style={{ margin: 0, fontSize: '15.5px' }}>
                Target A: {capturedRsa ? capturedRsa.spec.shortName : 'RSA-2048'} Session
              </h3>
            </div>
            <span className="pill pill-rose">
              {attackLaunched && attackProgress === 100 ? (
                <>
                  <Unlock size={12} /> COMPROMISED
                </>
              ) : (
                <>
                  <Eye size={12} /> Captured on Wire
                </>
              )}
            </span>
          </div>

          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
            Eve captures Bob&apos;s RSA public key modulus <code className="mono">N</code> and the wrapped key ciphertext.
          </div>

          <div className="hex-box" style={{ marginBottom: '12px', color: '#fda4af' }}>
            {capturedRsa
              ? `RSA Wrapped Key (${capturedRsa.metrics.kemCiphertextBytes} B): ${toHex(capturedRsa.cipherText, 24)}`
              : 'Tip: Run RSA-2048 in Step 2–4 or click "Compare Both" to inspect your live RSA payload here.'}
          </div>

          {attackLaunched && attackProgress === 100 ? (
            <div
              className="card-subtle"
              style={{
                borderColor: 'rgba(244, 63, 94, 0.4)',
                background: 'rgba(244, 63, 94, 0.09)',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#fda4af', marginBottom: '6px' }}>
                SHOR&apos;S ALGORITHM SUCCEEDED — INTEGER FACTORIZATION BROKEN
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Factoring <code className="mono">N = p × q</code> recovers the RSA private key, unwraps
                the 256-bit AES session key, and decrypts the recorded message:
              </div>
              <div
                className="mono"
                style={{
                  padding: '9px 11px',
                  borderRadius: '6px',
                  background: '#090e1a',
                  border: '1px solid rgba(244, 63, 94, 0.4)',
                  color: '#fecdd3',
                  fontSize: '13px',
                }}
              >
                Recovered Plaintext: &ldquo;{capturedRsa?.aes?.decryptedText || message}&rdquo;
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Classical computers require sub-exponential time to factor a 2048-bit modulus, so it
              looks safe today—until Shor&apos;s algorithm runs in <code className="mono">O((log N)³)</code> gates.
            </div>
          )}
        </div>

        {/* ML-KEM Target */}
        <div
          className="card"
          style={{
            borderColor:
              attackLaunched && attackProgress === 100
                ? 'rgba(16, 185, 129, 0.5)'
                : 'var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#34d399" />
              <h3 style={{ margin: 0, fontSize: '15.5px' }}>
                Target B: {capturedPqc ? capturedPqc.spec.shortName : 'ML-KEM-768'} Session
              </h3>
            </div>
            <span className="pill pill-emerald">
              <Lock size={12} /> {attackLaunched && attackProgress === 100 ? 'QUANTUM-SAFE' : 'Protected (FIPS 203)'}
            </span>
          </div>

          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px' }}>
            Eve captures the ML-KEM public key and encapsulated lattice ciphertext.
          </div>

          <div className="hex-box" style={{ marginBottom: '12px', color: '#6ee7b7' }}>
            {capturedPqc
              ? `ML-KEM Ciphertext (${capturedPqc.metrics.kemCiphertextBytes} B): ${toHex(capturedPqc.cipherText, 24)}`
              : 'Tip: Run ML-KEM-768 in Step 2–4 or click "Compare Both" to inspect your live ML-KEM payload here.'}
          </div>

          {attackLaunched && attackProgress === 100 ? (
            <div
              className="card-subtle"
              style={{
                borderColor: 'rgba(16, 185, 129, 0.4)',
                background: 'rgba(16, 185, 129, 0.08)',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#34d399', marginBottom: '6px' }}>
                ATTACK FAILED — MODULE-LWE LATTICE INTACT
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Shor&apos;s period-finding cannot solve noisy high-dimensional lattice equations
                (<code className="mono">A·s + e</code>). Eve still cannot recover the AES-256-GCM key:
              </div>
              <div
                className="mono"
                style={{
                  padding: '9px 11px',
                  borderRadius: '6px',
                  background: '#090e1a',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: '#a7f3d0',
                  fontSize: '13px',
                }}
              >
                Ciphertext Remains Unreadable: {capturedPqc ? toHex(capturedPqc.aes.ciphertextOnly, 18) : '7f9c14a2e8b0… (OPAQUE)'}
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              ML-KEM relies on Module Learning With Errors (MLWE). Combined with AES-256-GCM, both
              key establishment and symmetric encryption remain secure in the quantum era.
            </div>
          )}
        </div>
      </div>

      {/* Cryptographic Assumptions Matrix */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <AlertTriangle size={17} color="#f59e0b" />
          <h3 style={{ margin: 0, fontSize: '15.5px' }}>
            Classical vs. Post-Quantum Cryptographic Assumptions
          </h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-muted)', textAlign: 'left' }}>
                <th style={{ padding: '10px 10px' }}>Algorithm</th>
                <th style={{ padding: '10px 10px' }}>Hardness Assumption</th>
                <th style={{ padding: '10px 10px' }}>Quantum Threat</th>
                <th style={{ padding: '10px 10px' }}>Impact</th>
                <th style={{ padding: '10px 10px' }}>Migration Action</th>
              </tr>
            </thead>
            <tbody>
              {THREAT_MATRIX.map((row) => (
                <tr key={row.scheme} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '12px 10px', fontWeight: 600 }}>{row.scheme}</td>
                  <td style={{ padding: '12px 10px', color: 'var(--text-secondary)' }}>{row.assumption}</td>
                  <td style={{ padding: '12px 10px' }} className="mono">{row.quantumAlgo}</td>
                  <td style={{ padding: '12px 10px' }}>
                    <span
                      className={`pill ${
                        row.status === 'vulnerable'
                          ? 'pill-rose'
                          : row.status === 'safe'
                          ? 'pill-emerald'
                          : 'pill-amber'
                      }`}
                    >
                      {row.impact}
                    </span>
                  </td>
                  <td style={{ padding: '12px 10px', color: 'var(--text-secondary)' }}>{row.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
