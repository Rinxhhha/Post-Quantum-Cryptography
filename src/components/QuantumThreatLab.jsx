import React, { useEffect, useRef, useState } from 'react';
import { Cpu, Eye, Lock, ShieldAlert, ShieldCheck, Unlock, Zap } from 'lucide-react';
import { toHex } from '../crypto/pqcEngine';

const THREAT_MATRIX = [
  {
    scheme: 'RSA-2048 / 3072',
    assumption: 'Integer Factorization (N = p × q)',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Broken (Polynomial)',
    status: 'vulnerable',
    mitigation: 'Migrate to ML-KEM (FIPS 203)',
  },
  {
    scheme: 'ECC / ECDH / ECDSA',
    assumption: 'Elliptic Curve Discrete Log',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Broken (Polynomial)',
    status: 'vulnerable',
    mitigation: 'Use ML-KEM + X25519 Hybrid',
  },
  {
    scheme: 'ML-KEM-768 / 1024',
    assumption: 'Module-LWE (Lattice)',
    quantumAlgo: 'No efficient attack',
    impact: 'Quantum-Safe',
    status: 'safe',
    mitigation: 'NIST FIPS 203 Standard',
  },
  {
    scheme: 'AES-256-GCM',
    assumption: 'Symmetric Block Cipher',
    quantumAlgo: "Grover's Search",
    impact: '128-bit PQ Security',
    status: 'caution-safe',
    mitigation: 'Keep 256-bit key lengths',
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
  const intervalRef = useRef(null);

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => stopTimer, []);

  const launchHarvestAttack = () => {
    stopTimer();
    setAttackLaunched(true);
    setAttackProgress(0);
    let progress = 0;
    intervalRef.current = setInterval(() => {
      progress += 20;
      if (progress >= 100) {
        setAttackProgress(100);
        stopTimer();
      } else {
        setAttackProgress(progress);
      }
    }, 80);
  };

  const resetSimulation = () => {
    stopTimer();
    setAttackLaunched(false);
    setAttackProgress(0);
  };

  const capturedRsa = rsaResult || (activeResult?.spec?.kind === 'rsa' ? activeResult : null);
  const capturedPqc = mlkemResult || (activeResult?.spec?.kind === 'ml-kem' ? activeResult : null);
  const attackDone = attackLaunched && attackProgress === 100;

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between">
          <div style={{ maxWidth: '640px' }}>
            <div className="row-gap" style={{ marginBottom: '6px' }}>
              <span className="pill pill-rose">
                <Cpu size={12} /> Quantum Threat Lab
              </span>
              <span className="pill pill-amber">Harvest Now, Decrypt Later</span>
            </div>
            <h2 className="section-title">Shor&apos;s Algorithm vs. Module-LWE Lattice</h2>
            <p className="section-desc">
              Adversaries can record encrypted traffic today and factor classical public keys later
              using a Cryptographically Relevant Quantum Computer (CRQC).
            </p>
          </div>
          <div className="row-gap">
            <button type="button" className="btn btn-danger" onClick={launchHarvestAttack}>
              <Zap size={14} />
              {attackLaunched ? 'Re-Run Attack' : "Simulate Shor's Attack"}
            </button>
            {attackLaunched && (
              <button type="button" className="btn btn-ghost" onClick={resetSimulation}>
                Reset
              </button>
            )}
          </div>
        </div>

        {attackLaunched && (
          <div style={{ marginTop: '14px' }}>
            <div className="row-between mono" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              <span>
                {attackDone
                  ? 'CRQC period-finding complete'
                  : 'Running quantum period-finding simulation…'}
              </span>
              <span>{attackProgress}%</span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ width: `${attackProgress}%`, background: '#f43f5e' }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div
          className="card"
          style={{ borderColor: attackDone ? 'rgba(244, 63, 94, 0.45)' : undefined }}
        >
          <div className="row-between" style={{ marginBottom: '10px' }}>
            <div className="row-gap">
              <ShieldAlert size={16} color="#fb7185" />
              <strong style={{ fontSize: '14.5px' }}>
                {capturedRsa ? capturedRsa.spec.shortName : 'RSA-2048'} Target
              </strong>
            </div>
            <span className="pill pill-rose">
              {attackDone ? <Unlock size={11} /> : <Eye size={11} />}
              {attackDone ? 'Compromised' : 'On Wire'}
            </span>
          </div>

          <div className="hex-box accent-rose" style={{ marginBottom: '12px' }}>
            {capturedRsa
              ? `Wrapped Key (${capturedRsa.metrics.kemCiphertextBytes} B): ${toHex(capturedRsa.cipherText, 24)}`
              : 'No live RSA run yet — run RSA or Compare to inspect captured bytes.'}
          </div>

          {attackDone ? (
            <div className="alert alert-rose">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>
                Factorization Succeeded (<code className="mono">N = p × q</code>)
              </div>
              <div style={{ fontSize: '12.5px', marginBottom: '8px' }}>
                {capturedRsa
                  ? 'Recovered private key unwraps the AES session key:'
                  : 'Simulated recovery on your current payload:'}
              </div>
              <div className="hex-box accent-rose">
                &ldquo;{capturedRsa?.aes?.decryptedText ?? message}&rdquo;
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Classical factoring is sub-exponential, but Shor&apos;s algorithm solves it in
              polynomial time <code className="mono">O((log N)³)</code>.
            </div>
          )}
        </div>

        <div
          className="card"
          style={{ borderColor: attackDone ? 'rgba(16, 185, 129, 0.45)' : undefined }}
        >
          <div className="row-between" style={{ marginBottom: '10px' }}>
            <div className="row-gap">
              <ShieldCheck size={16} color="#34d399" />
              <strong style={{ fontSize: '14.5px' }}>
                {capturedPqc ? capturedPqc.spec.shortName : 'ML-KEM-768'} Target
              </strong>
            </div>
            <span className="pill pill-emerald">
              <Lock size={11} /> {attackDone ? 'Quantum-Safe' : 'Protected'}
            </span>
          </div>

          <div className="hex-box accent-emerald" style={{ marginBottom: '12px' }}>
            {capturedPqc
              ? `ML-KEM Ciphertext (${capturedPqc.metrics.kemCiphertextBytes} B): ${toHex(capturedPqc.cipherText, 24)}`
              : 'No live ML-KEM run yet — run ML-KEM or Compare to inspect captured bytes.'}
          </div>

          {attackDone ? (
            <div className="alert alert-emerald">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>
                Attack Failed — Lattice Intact
              </div>
              <div style={{ fontSize: '12.5px', marginBottom: '8px' }}>
                Shor&apos;s algorithm cannot solve noisy Module-LWE equations (<code className="mono">A·s + e</code>).
              </div>
              <div className="hex-box accent-emerald">
                {capturedPqc
                  ? `AES Ciphertext: ${toHex(capturedPqc.aes.ciphertextOnly, 20)}`
                  : 'AES Ciphertext remains opaque'}
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              ML-KEM (FIPS 203) combined with HKDF-SHA-256 and AES-256-GCM resists both Shor&apos;s
              and Grover&apos;s quantum attacks.
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '10px' }}>
          Cryptographic Assumptions Matrix
        </h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>Hardness Assumption</th>
                <th>Quantum Threat</th>
                <th>Impact</th>
                <th>Migration</th>
              </tr>
            </thead>
            <tbody>
              {THREAT_MATRIX.map((row) => (
                <tr key={row.scheme}>
                  <td className="strong">{row.scheme}</td>
                  <td>{row.assumption}</td>
                  <td className="mono">{row.quantumAlgo}</td>
                  <td>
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
                  <td>{row.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
