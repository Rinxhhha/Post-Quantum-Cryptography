import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Cpu, Eye, Lock, ShieldAlert, ShieldCheck, Unlock, Zap } from 'lucide-react';
import { toHex } from '../crypto/pqcEngine';
import { QUANTUM_THREAT_MATRIX } from '../data/researchSpec';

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
  const capturedPqc =
    mlkemResult ||
    (activeResult?.spec?.kind === 'ml-kem' || activeResult?.spec?.kind === 'hybrid'
      ? activeResult
      : null);
  const attackDone = attackLaunched && attackProgress === 100;

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between">
          <div style={{ maxWidth: '660px' }}>
            <div className="row-gap" style={{ marginBottom: '6px' }}>
              <span className="pill pill-rose">
                <Cpu size={12} /> Quantum Threat Lab (Step 6)
              </span>
              <span className="pill pill-amber">Harvest Now, Decrypt Later</span>
            </div>
            <h2 className="section-title">Shor&apos;s Algorithm vs. Module-LWE &amp; Grover&apos;s Impact</h2>
            <p className="section-desc">
              Peter Shor&apos;s algorithm (1994) solves integer factorization and discrete logarithms
              in polynomial time—breaking RSA, DH, ECDH, ECDSA, and EdDSA regardless of classical key
              size. Grover&apos;s algorithm only gives a quadratic speedup against AES-GCM (halving
              AES-128 → ~64 bits, AES-256 → ~128 bits).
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
                  ? 'CRQC period-finding complete (<1M physical qubits estimate on fault-tolerant hardware)'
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
                  ? 'Larger classical RSA moduli do not restore security once a CRQC exists:'
                  : 'Simulated recovery on your current payload:'}
              </div>
              <div className="hex-box accent-rose">
                &ldquo;{capturedRsa?.aes?.decryptedText ?? message}&rdquo;
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Resource estimates for factoring RSA-2048 have dropped below 1 million physical
              qubits on hypothetical fault-tolerant machines (hours to days).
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
              ? `${capturedPqc.spec.shortName} Wire (${capturedPqc.metrics.kemCiphertextBytes} B): ${toHex(capturedPqc.cipherText, 24)}`
              : 'No live ML-KEM/Hybrid run yet — run ML-KEM or Compare to inspect captured bytes.'}
          </div>

          {attackDone ? (
            <div className="alert alert-emerald">
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>
                Attack Failed — Module-LWE Lattice Intact
              </div>
              <div style={{ fontSize: '12.5px', marginBottom: '8px' }}>
                Shor&apos;s algorithm cannot solve noisy Module-LWE equations (<code className="mono">A·s + e</code>),
                and AES-256 retains ~128-bit security against Grover&apos;s search:
              </div>
              <div className="hex-box accent-emerald">
                {capturedPqc
                  ? `AES Ciphertext: ${toHex(capturedPqc.aes.ciphertextOnly, 20)}`
                  : 'AES Ciphertext remains opaque'}
              </div>
            </div>
          ) : (
            <div className="card-subtle" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              NIST continues to approve AES-128, AES-192, and AES-256 (preferring AES-256 for
              long-lived confidentiality) once the key is established via ML-KEM or Hybrid KEM.
            </div>
          )}
        </div>
      </div>

      {/* NIST IR 8547 Guidance Banner */}
      <div className="alert alert-amber">
        <div className="row-gap" style={{ fontWeight: 600, marginBottom: '3px' }}>
          <CalendarClock size={15} /> NIST IR 8547 Transition Timeline
        </div>
        <div style={{ fontSize: '12.5px' }}>
          NIST transition guidance (IR 8547) <strong>deprecates</strong> classical public-key
          algorithms (RSA, DH, ECDH, ECDSA) after <strong>2030</strong> and{' '}
          <strong>disallows</strong> them after <strong>2035</strong> for many government uses.
        </div>
      </div>

      <div className="card">
        <h3 className="section-title" style={{ fontSize: '15.5px', marginBottom: '10px' }}>
          Table 4. Quantum Impact Summary &amp; Recommended Replacements
        </h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cryptographic Primitive</th>
                <th>Hardness Assumption</th>
                <th>Quantum Vulnerability</th>
                <th>Replacement</th>
              </tr>
            </thead>
            <tbody>
              {QUANTUM_THREAT_MATRIX.map((row) => (
                <tr key={row.scheme}>
                  <td className="strong">{row.scheme}</td>
                  <td>{row.assumption}</td>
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
