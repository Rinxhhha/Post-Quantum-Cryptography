import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  KeyRound,
  Lock,
  Play,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  ALGORITHMS,
  encryptWithAesGcm,
  runFullPipeline,
  runKeyEstablishment,
  testTamperedAesGcm,
  toHex,
} from './crypto/pqcEngine';
import BenchmarkDashboard from './components/BenchmarkDashboard';
import QuantumThreatLab from './components/QuantumThreatLab';
import PqcAdvisor from './components/PqcAdvisor';
import SupabaseVault from './components/SupabaseVault';
import {
  ACCOUNT_IDS,
  getProfileConfig,
  saveBenchmarkBatch,
  savePqcSession,
} from './db/supabaseClient';

const MESSAGE_PRESETS = [
  'My personal banking information.',
  'WIRE TRANSFER AUTH: Acct #4491-8820 -> $24,500.00',
  'Patient EHR #9042: Blood panel & genomic risk profile',
  'PROD_API_SECRET=sk_live_98f2a4c7e11d04b9',
];

const STEPS = [
  { num: 1, title: 'Enter Message', subtitle: 'Plaintext payload' },
  { num: 2, title: 'Select RSA / ML-KEM', subtitle: 'Key mechanism' },
  { num: 3, title: 'Secure Connection', subtitle: 'Alice ↔ Bob secret' },
  { num: 4, title: 'AES-GCM Cipher', subtitle: 'Encrypt & decrypt' },
  { num: 5, title: 'Compare Results', subtitle: 'Time & byte sizes' },
  { num: 6, title: 'Quantum Threat', subtitle: "Shor's vs Lattice" },
];

export default function App() {
  const [activeNav, setActiveNav] = useState('workflow');
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1 & 2 state
  const [message, setMessage] = useState('My personal banking information.');
  const [selectedAlgo, setSelectedAlgo] = useState('ml-kem-768');

  // Step 3 & 4 cryptographic results
  const [kemResult, setKemResult] = useState(null);
  const [aesResult, setAesResult] = useState(null);
  const [tamperTest, setTamperTest] = useState(null);

  // Side-by-side comparison cache (RSA-2048 & ML-KEM-768)
  const [rsaCompare, setRsaCompare] = useState(null);
  const [mlkemCompare, setMlkemCompare] = useState(null);

  // Supabase PostgreSQL active profile ('primary' | 'secondary')
  const [activeAccount, setActiveAccount] = useState('primary');
  const [dbNote, setDbNote] = useState('');

  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const algoSpec = ALGORITHMS[selectedAlgo];
  const accountCfg = getProfileConfig(activeAccount);

  const handleSelectAlgo = (id) => {
    setSelectedAlgo(id);
    setKemResult(null);
    setAesResult(null);
    setTamperTest(null);
    setErrorMsg('');
  };

  const handleEstablishConnection = async () => {
    setIsBusy(true);
    setErrorMsg('');
    setTamperTest(null);
    try {
      const res = await runKeyEstablishment(selectedAlgo);
      setKemResult(res);
      setAesResult(null);
    } catch (err) {
      setErrorMsg(err?.message || 'Key establishment failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleEncryptDecrypt = async () => {
    if (!kemResult) return;
    setIsBusy(true);
    setErrorMsg('');
    setTamperTest(null);
    try {
      const aes = await encryptWithAesGcm(
        message,
        kemResult.aliceSecret,
        kemResult.bobSecret
      );
      setAesResult(aes);
      const combined = {
        ...kemResult,
        aes,
        totalMs: +(kemResult.metrics.totalKemMs + aes.encryptMs + aes.decryptMs).toFixed(3),
      };
      if (kemResult.spec.kind === 'rsa') {
        setRsaCompare(combined);
      } else {
        setMlkemCompare(combined);
      }
      setDbNote('');
      if (getProfileConfig(activeAccount).configured) {
        savePqcSession(activeAccount, combined, message)
          .then(() => {
            setDbNote(`Saved ${combined.spec.shortName} session to ${getProfileConfig(activeAccount).label}'s PostgreSQL.`);
          })
          .catch(() => {});
      }
    } catch (err) {
      setErrorMsg(err?.message || 'AES-GCM encryption failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleTamperTest = async () => {
    if (!aesResult || !kemResult) return;
    const res = await testTamperedAesGcm(
      aesResult.fullOutput,
      aesResult.iv,
      kemResult.bobSecret
    );
    setTamperTest(res);
  };

  const handleCompareBoth = async () => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      const [rsaRes, pqcRes] = await Promise.all([
        runFullPipeline('rsa-2048', message),
        runFullPipeline('ml-kem-768', message),
      ]);
      setRsaCompare(rsaRes);
      setMlkemCompare(pqcRes);

      // Also populate active flow if user jumped straight here
      const activeRun = selectedAlgo.startsWith('rsa') ? rsaRes : pqcRes;
      if (!kemResult) {
        setKemResult(activeRun);
        setAesResult(activeRun.aes);
      }
      if (getProfileConfig(activeAccount).configured) {
        saveBenchmarkBatch(activeAccount, [rsaRes, pqcRes]).catch(() => {});
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Comparison benchmark failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunFullDemo = async () => {
    setIsBusy(true);
    setErrorMsg('');
    setTamperTest(null);
    try {
      const [activeRun, rsaRes, pqcRes] = await Promise.all([
        runFullPipeline(selectedAlgo, message),
        runFullPipeline('rsa-2048', message),
        runFullPipeline('ml-kem-768', message),
      ]);
      setKemResult(activeRun);
      setAesResult(activeRun.aes);
      setRsaCompare(rsaRes);
      setMlkemCompare(pqcRes);
      setActiveNav('workflow');
      setCurrentStep(3);
    } catch (err) {
      setErrorMsg(err?.message || 'Full demo run failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyAdvisor = (recommendedAlgo, sampleMsg) => {
    setSelectedAlgo(recommendedAlgo);
    setMessage(sampleMsg);
    setKemResult(null);
    setAesResult(null);
    setTamperTest(null);
    setActiveNav('workflow');
    setCurrentStep(2);
  };

  const isStepDone = (num) => {
    if (num === 1) return message.trim().length > 0;
    if (num === 2) return Boolean(selectedAlgo);
    if (num === 3) return Boolean(kemResult?.secretsMatch);
    if (num === 4) return Boolean(aesResult?.verified);
    if (num === 5) return Boolean(rsaCompare && mlkemCompare);
    return false;
  };

  const activeFullResult =
    kemResult && aesResult
      ? {
          ...kemResult,
          aes: aesResult,
          totalMs: +(
            kemResult.metrics.totalKemMs +
            aesResult.encryptMs +
            aesResult.decryptMs
          ).toFixed(3),
        }
      : null;

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-icon">
            <Shield size={19} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px', letterSpacing: '-0.01em' }}>
              Q-Shield<span style={{ color: '#38bdf8' }}>™</span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              PQC Interactive Demo Platform
            </div>
          </div>
        </div>

        <div className="nav-section-label">Demo Modules</div>
        <button
          className={`nav-item ${activeNav === 'workflow' ? 'active' : ''}`}
          onClick={() => setActiveNav('workflow')}
        >
          <Activity size={16} /> 6-Step Live Demo
        </button>
        <button
          className={`nav-item ${activeNav === 'benchmarks' ? 'active' : ''}`}
          onClick={() => setActiveNav('benchmarks')}
        >
          <BarChart3 size={16} /> Benchmark Suite
        </button>
        <button
          className={`nav-item ${activeNav === 'quantum' ? 'active' : ''}`}
          onClick={() => setActiveNav('quantum')}
        >
          <Cpu size={16} /> Quantum Threat Lab
        </button>
        <button
          className={`nav-item ${activeNav === 'advisor' ? 'active' : ''}`}
          onClick={() => setActiveNav('advisor')}
        >
          <Bot size={16} /> PQC Security Advisor
        </button>
        <button
          className={`nav-item ${activeNav === 'database' ? 'active' : ''}`}
          onClick={() => setActiveNav('database')}
        >
          <Database size={16} /> PostgreSQL Vault
        </button>

        <div className="nav-section-label" style={{ marginTop: '12px' }}>
          Quick Step Jump
        </div>
        {STEPS.map((s) => (
          <button
            key={s.num}
            className="nav-item"
            style={{ padding: '7px 10px', fontSize: '12.5px' }}
            onClick={() => {
              setActiveNav('workflow');
              setCurrentStep(s.num);
            }}
          >
            <span
              className="mono"
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '6px',
                display: 'grid',
                placeItems: 'center',
                fontSize: '11px',
                background:
                  activeNav === 'workflow' && currentStep === s.num
                    ? 'rgba(59, 130, 246, 0.25)'
                    : 'rgba(255,255,255,0.05)',
                color: isStepDone(s.num) ? '#34d399' : 'var(--text-secondary)',
              }}
            >
              {s.num}
            </span>
            <span style={{ flex: 1 }}>{s.title}</span>
            {isStepDone(s.num) && <CheckCircle2 size={13} color="#34d399" />}
          </button>
        ))}

        <div style={{ marginTop: 'auto', paddingTop: '18px' }}>
          <div className="card-subtle" style={{ padding: '12px', fontSize: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '6px', fontWeight: 600 }}>
              <span className="pulse-dot" /> Live Browser Crypto
            </div>
            <div style={{ color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Runs genuine NIST FIPS 203 <code className="mono">ML-KEM</code>,{' '}
              <code className="mono">RSA-OAEP</code>, and <code className="mono">AES-256-GCM</code>{' '}
              locally in your browser.
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        {/* Topbar */}
        <header className="topbar">
          <div>
            <div style={{ fontWeight: 600, fontSize: '14.5px' }}>
              Post-Quantum Cryptography Command Center
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              RSA Key Transport vs. ML-KEM (FIPS 203) + AES-256-GCM Session Protection
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', gap: '4px', padding: '3px', borderRadius: '999px', border: '1px solid var(--border-subtle)', background: 'var(--bg-code)' }}>
              {ACCOUNT_IDS.map((id) => {
                const c = getProfileConfig(id);
                const active = activeAccount === id;
                return (
                  <button
                    key={id}
                    onClick={() => setActiveAccount(id)}
                    style={{
                      border: 'none',
                      borderRadius: '999px',
                      padding: '4px 10px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: active ? 'rgba(59, 130, 246, 0.25)' : 'transparent',
                      color: active ? '#93c5fd' : 'var(--text-muted)',
                    }}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            <button
              className={`pill ${accountCfg.configured ? 'pill-emerald' : 'pill-amber'}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveNav('database')}
              title="Open Supabase PostgreSQL Vault"
            >
              <Database size={12} />
              {accountCfg.configured ? 'PG Connected' : 'PG Setup'}
            </button>
            <span
              className={`pill ${
                algoSpec.quantumStatus === 'quantum-safe' ? 'pill-emerald' : 'pill-rose'
              }`}
            >
              {algoSpec.quantumStatus === 'quantum-safe' ? (
                <ShieldCheck size={13} />
              ) : (
                <ShieldAlert size={13} />
              )}
              {algoSpec.shortName}
            </span>
            <span className="pill pill-cyan">AES-256-GCM</span>
            <button
              className="btn btn-primary"
              style={{ padding: '7px 13px', fontSize: '12.5px' }}
              onClick={handleRunFullDemo}
              disabled={isBusy || !message.trim()}
            >
              <Play size={14} /> Run All &amp; Compare
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {errorMsg && (
            <div
              className="card"
              style={{
                marginBottom: '18px',
                borderColor: 'rgba(244, 63, 94, 0.5)',
                background: 'rgba(244, 63, 94, 0.1)',
                color: '#fecdd3',
                padding: '13px 16px',
                fontSize: '13.5px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {activeNav === 'workflow' && (
            <>
              {/* 6-Step Progress Rail */}
              <div className="step-rail">
                {STEPS.map((s) => {
                  const active = currentStep === s.num;
                  const done = isStepDone(s.num);
                  return (
                    <button
                      key={s.num}
                      className={`step-chip ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                      onClick={() => setCurrentStep(s.num)}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '4px',
                        }}
                      >
                        <span
                          className="mono"
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: active ? '#60a5fa' : 'var(--text-muted)',
                          }}
                        >
                          STEP {s.num}
                        </span>
                        {done && <CheckCircle2 size={14} color="#10b981" />}
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
                        {s.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {s.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* STEP 1: Enter a message */}
              {currentStep === 1 && (
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span className="pill pill-cyan">Step 1 of 6</span>
                    <span className="pill pill-violet">Confidential Payload</span>
                  </div>
                  <h2 style={{ margin: '4px 0 6px', fontSize: '21px' }}>
                    Enter a Sensitive Message to Protect
                  </h2>
                  <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: '13.5px' }}>
                    This message will be encrypted with <strong>AES-256-GCM</strong> using the shared
                    secret established between Alice and Bob.
                  </p>

                  <label
                    htmlFor="payload-input"
                    style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}
                  >
                    Plaintext Message ({new TextEncoder().encode(message).length} bytes UTF-8)
                  </label>
                  <textarea
                    id="payload-input"
                    rows={3}
                    className="textarea-dark mono"
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      setAesResult(null);
                    }}
                    placeholder="My personal banking information."
                  />

                  <div style={{ marginTop: '14px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      Quick Sample Payloads:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {MESSAGE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          className="btn btn-ghost"
                          style={{ padding: '6px 11px', fontSize: '12px' }}
                          onClick={() => {
                            setMessage(preset);
                            setAesResult(null);
                          }}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '22px',
                      paddingTop: '16px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      Recommended for banking: <strong style={{ color: '#34d399' }}>ML-KEM-768 + AES-256-GCM</strong>
                    </div>
                    <button
                      className="btn btn-primary"
                      disabled={!message.trim()}
                      onClick={() => setCurrentStep(2)}
                    >
                      Next: Select RSA or ML-KEM <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Select RSA or ML-KEM */}
              {currentStep === 2 && (
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <span className="pill pill-cyan">Step 2 of 6</span>
                    <span className="pill pill-amber">Key Establishment Selection</span>
                  </div>
                  <h2 style={{ margin: '4px 0 6px', fontSize: '21px' }}>
                    Select Conventional RSA or Post-Quantum ML-KEM
                  </h2>
                  <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '13.5px' }}>
                    Compare conventional <strong>RSA-OAEP</strong> key transport against NIST&apos;s
                    standardized <strong>ML-KEM (FIPS 203)</strong> lattice key encapsulation mechanism.
                  </p>

                  <div className="grid-2" style={{ marginBottom: '18px' }}>
                    {/* Classical RSA Column */}
                    <div className="card-subtle" style={{ borderColor: 'rgba(244, 63, 94, 0.3)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <strong style={{ fontSize: '15px' }}>Conventional RSA (Classical)</strong>
                        <span className="pill pill-rose">
                          <ShieldAlert size={12} /> Quantum-Vulnerable
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {['rsa-2048', 'rsa-3072'].map((id) => {
                          const a = ALGORITHMS[id];
                          const selected = selectedAlgo === id;
                          return (
                            <button
                              key={id}
                              onClick={() => handleSelectAlgo(id)}
                              className="card-subtle"
                              style={{
                                textAlign: 'left',
                                cursor: 'pointer',
                                borderColor: selected ? '#f43f5e' : 'var(--border-subtle)',
                                background: selected ? 'rgba(244, 63, 94, 0.12)' : 'var(--bg-code)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>
                                <span>{a.name}</span>
                                {selected && <CheckCircle2 size={16} color="#fb7185" />}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                {a.assumption} • {a.nistLevel}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* ML-KEM Column */}
                    <div className="card-subtle" style={{ borderColor: 'rgba(16, 185, 129, 0.35)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <strong style={{ fontSize: '15px' }}>ML-KEM (NIST FIPS 203 PQC)</strong>
                        <span className="pill pill-emerald">
                          <ShieldCheck size={12} /> Quantum-Safe
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {['ml-kem-512', 'ml-kem-768', 'ml-kem-1024'].map((id) => {
                          const a = ALGORITHMS[id];
                          const selected = selectedAlgo === id;
                          return (
                            <button
                              key={id}
                              onClick={() => handleSelectAlgo(id)}
                              className="card-subtle"
                              style={{
                                textAlign: 'left',
                                cursor: 'pointer',
                                borderColor: selected ? '#10b981' : 'var(--border-subtle)',
                                background: selected ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-code)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>
                                <span>
                                  {a.name}{' '}
                                  {id === 'ml-kem-768' && (
                                    <span style={{ fontSize: '11px', color: '#34d399', marginLeft: '4px' }}>
                                      (Recommended)
                                    </span>
                                  )}
                                </span>
                                {selected && <CheckCircle2 size={16} color="#34d399" />}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                {a.assumption} • {a.nistLevel}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '14px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <button className="btn btn-ghost" onClick={() => setCurrentStep(1)}>
                      <ArrowLeft size={15} /> Back
                    </button>
                    <button className="btn btn-primary" onClick={() => setCurrentStep(3)}>
                      Next: Establish Secure Connection <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Establish a secure connection */}
              {currentStep === 3 && (
                <div className="card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <span className="pill pill-cyan" style={{ marginBottom: '6px' }}>
                        Step 3 of 6 — Alice ↔ Bob Key Establishment
                      </span>
                      <h2 style={{ margin: '4px 0 4px', fontSize: '21px' }}>
                        Establish Shared Secret via {algoSpec.shortName}
                      </h2>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13.5px' }}>
                        Bob generates a keypair, Alice derives &amp; encapsulates a 256-bit secret,
                        and Bob decapsulates it—while Eve watches the public channel.
                      </p>
                    </div>
                    <button
                      className="btn btn-emerald"
                      onClick={handleEstablishConnection}
                      disabled={isBusy}
                    >
                      <KeyRound size={16} />
                      {isBusy ? 'Running Crypto…' : kemResult ? 'Re-Run Handshake' : 'Establish Connection'}
                    </button>
                  </div>

                  <div className="handshake-grid">
                    {/* Bob */}
                    <div className="card-subtle">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                        <strong>Bob (Receiver)</strong>
                        <span className="pill pill-violet">KeyGen + Decaps</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        1. Generates {algoSpec.shortName} keypair
                      </div>
                      <div className="hex-box" style={{ marginBottom: '10px' }}>
                        {kemResult
                          ? `Public Key (${kemResult.metrics.publicKeyBytes} B): ${toHex(kemResult.publicKey, 20)}`
                          : 'Waiting for key generation…'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        3. Bob&apos;s Recovered 256-bit Shared Secret
                      </div>
                      <div className="hex-box" style={{ color: '#6ee7b7' }}>
                        {kemResult ? toHex(kemResult.bobSecret) : '—'}
                      </div>
                    </div>

                    {/* Public Network Wire (Eve) */}
                    <div
                      className="card-subtle"
                      style={{
                        borderColor: 'rgba(245, 158, 11, 0.35)',
                        background: 'rgba(245, 158, 11, 0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <strong style={{ color: '#fcd34d' }}>Public Network Wire</strong>
                          <span className="pill pill-amber">
                            <Eye size={12} /> Eve Watching
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          Transmitted {algoSpec.kind === 'rsa' ? 'RSA-Wrapped Key' : 'ML-KEM Ciphertext'} (
                          {kemResult ? `${kemResult.metrics.kemCiphertextBytes} bytes` : '—'}):
                        </div>
                        <div className="hex-box" style={{ color: '#fde68a', marginBottom: '12px' }}>
                          {kemResult
                            ? toHex(kemResult.cipherText, 24)
                            : 'Click "Establish Connection" to watch the handshake.'}
                        </div>
                      </div>

                      {kemResult && (
                        <div
                          className="card-subtle"
                          style={{
                            borderColor: kemResult.secretsMatch
                              ? 'rgba(16, 185, 129, 0.5)'
                              : 'rgba(244, 63, 94, 0.5)',
                            background: 'rgba(16, 185, 129, 0.1)',
                            textAlign: 'center',
                            padding: '10px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', fontWeight: 700, color: '#34d399', fontSize: '13px' }}>
                            <CheckCircle2 size={16} />
                            Alice &amp; Bob Shared Secrets Match (256-bit)
                          </div>
                          <div className="mono" style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                            Total KEM Handshake: {kemResult.metrics.totalKemMs} ms
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Alice */}
                    <div className="card-subtle">
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                        <strong>Alice (Sender)</strong>
                        <span className="pill pill-cyan">Encapsulate</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        2. Encapsulates secret with Bob&apos;s public key
                      </div>
                      <div className="hex-box" style={{ marginBottom: '10px' }}>
                        {kemResult
                          ? `Encaps Time: ${kemResult.metrics.encapsMs} ms`
                          : 'Waiting for Bob’s public key…'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        Alice&apos;s Derived 256-bit Shared Secret
                      </div>
                      <div className="hex-box" style={{ color: '#6ee7b7' }}>
                        {kemResult ? toHex(kemResult.aliceSecret) : '—'}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '20px',
                      paddingTop: '14px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <button className="btn btn-ghost" onClick={() => setCurrentStep(2)}>
                      <ArrowLeft size={15} /> Back
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={!kemResult}
                      onClick={() => setCurrentStep(4)}
                    >
                      Next: Encrypt &amp; Decrypt with AES-GCM <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: Encrypt and decrypt with AES-GCM */}
              {currentStep === 4 && (
                <div className="card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <span className="pill pill-cyan" style={{ marginBottom: '6px' }}>
                        Step 4 of 6 — Authenticated Encryption
                      </span>
                      <h2 style={{ margin: '4px 0 4px', fontSize: '21px' }}>
                        Protect Message with AES-256-GCM
                      </h2>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13.5px' }}>
                        Uses the 256-bit shared secret established by{' '}
                        <strong>{algoSpec.shortName}</strong> to encrypt and authenticate your message.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-emerald"
                        onClick={handleEncryptDecrypt}
                        disabled={!kemResult || isBusy}
                      >
                        <Lock size={15} />
                        {aesResult ? 'Re-Encrypt & Decrypt' : 'Encrypt & Decrypt Message'}
                      </button>
                      {aesResult && (
                        <button className="btn btn-danger" onClick={handleTamperTest}>
                          <Zap size={15} /> Tamper 1 Byte (Test Auth Tag)
                        </button>
                      )}
                      {aesResult && (
                        <button
                          className="btn btn-ghost"
                          onClick={async () => {
                            if (!accountCfg.configured) {
                              setActiveNav('database');
                              return;
                            }
                            try {
                              await savePqcSession(activeAccount, activeFullResult, message);
                              setDbNote(`Saved ${activeFullResult.spec.shortName} session to ${accountCfg.label}'s PostgreSQL.`);
                            } catch (err) {
                              setDbNote(`Save error: ${err?.message || 'Check schema/URL'}`);
                            }
                          }}
                        >
                          <Database size={15} />
                          {accountCfg.configured ? `Save to ${accountCfg.label} DB` : 'Connect PostgreSQL'}
                        </button>
                      )}
                    </div>
                  </div>

                  {dbNote && (
                    <div style={{ marginBottom: '12px', fontSize: '12.5px', color: '#6ee7b7' }}>
                      {dbNote}
                    </div>
                  )}

                  {!aesResult ? (
                    <div className="card-subtle" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      Click <strong>&ldquo;Encrypt &amp; Decrypt Message&rdquo;</strong> to seal{' '}
                      <code className="mono">&ldquo;{message}&rdquo;</code> with AES-256-GCM.
                    </div>
                  ) : (
                    <div className="grid-2">
                      {/* Sender Encryption */}
                      <div className="card-subtle">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <strong>Alice Encrypts (AES-256-GCM)</strong>
                          <span className="pill pill-cyan">{aesResult.encryptMs} ms</span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          96-bit Random Nonce / IV (12 bytes)
                        </div>
                        <div className="hex-box" style={{ marginBottom: '10px' }}>
                          {toHex(aesResult.iv)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          AES-GCM Ciphertext ({aesResult.ciphertextOnly.length} bytes)
                        </div>
                        <div className="hex-box" style={{ marginBottom: '10px', color: '#fde68a' }}>
                          {toHex(aesResult.ciphertextOnly)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          128-bit Authentication Tag (16 bytes)
                        </div>
                        <div className="hex-box" style={{ color: '#c4b5fd' }}>
                          {toHex(aesResult.authTag)}
                        </div>
                      </div>

                      {/* Receiver Decryption & Integrity */}
                      <div className="card-subtle">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <strong>Bob Decrypts &amp; Verifies</strong>
                          <span className="pill pill-emerald">
                            <Unlock size={12} /> {aesResult.decryptMs} ms
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          Verified Decrypted Plaintext:
                        </div>
                        <div
                          className="mono"
                          style={{
                            padding: '12px',
                            borderRadius: '8px',
                            background: 'rgba(16, 185, 129, 0.1)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            color: '#a7f3d0',
                            fontSize: '13.5px',
                            marginBottom: '12px',
                          }}
                        >
                          &ldquo;{aesResult.decryptedText}&rdquo;
                        </div>

                        {tamperTest ? (
                          <div
                            className="card-subtle"
                            style={{
                              borderColor: 'rgba(244, 63, 94, 0.45)',
                              background: 'rgba(244, 63, 94, 0.09)',
                            }}
                          >
                            <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#fda4af', marginBottom: '4px' }}>
                              TAMPER TEST PASSED: CIPHERTEXT REJECTED
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                              Flipping 1 bit in byte 0 caused Bob&apos;s AES-GCM verification to fail
                              immediately (<code className="mono">{tamperTest.error}</code>).
                            </div>
                          </div>
                        ) : (
                          <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                            Try clicking <strong>&ldquo;Tamper 1 Byte&rdquo;</strong> above to prove AES-GCM
                            blocks any attacker-modified packets.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '20px',
                      paddingTop: '14px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <button className="btn btn-ghost" onClick={() => setCurrentStep(3)}>
                      <ArrowLeft size={15} /> Back
                    </button>
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        if (!rsaCompare || !mlkemCompare) handleCompareBoth();
                        setCurrentStep(5);
                      }}
                    >
                      Next: Compare Results <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5: Compare results */}
              {currentStep === 5 && (
                <div>
                  <BenchmarkDashboard
                    message={message}
                    rsaResult={rsaCompare}
                    mlkemResult={mlkemCompare}
                    onCompareBoth={handleCompareBoth}
                    isBusy={isBusy}
                    fullSuiteMode={false}
                    activeAccount={activeAccount}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '16px',
                    }}
                  >
                    <button className="btn btn-ghost" onClick={() => setCurrentStep(4)}>
                      <ArrowLeft size={15} /> Back
                    </button>
                    <button className="btn btn-primary" onClick={() => setCurrentStep(6)}>
                      Next: Show Quantum Threat <ArrowRight size={15} />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 6: Show the quantum threat */}
              {currentStep === 6 && (
                <div>
                  <QuantumThreatLab
                    message={message}
                    rsaResult={rsaCompare}
                    mlkemResult={mlkemCompare}
                    activeResult={activeFullResult}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '16px',
                    }}
                  >
                    <button className="btn btn-ghost" onClick={() => setCurrentStep(5)}>
                      <ArrowLeft size={15} /> Back to Comparison
                    </button>
                    <button
                      className="btn btn-emerald"
                      onClick={() => {
                        setActiveNav('advisor');
                      }}
                    >
                      <Sparkles size={15} /> Open PQC Security Advisor
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {activeNav === 'benchmarks' && (
            <BenchmarkDashboard
              message={message}
              rsaResult={rsaCompare}
              mlkemResult={mlkemCompare}
              onCompareBoth={handleCompareBoth}
              isBusy={isBusy}
              fullSuiteMode={true}
              activeAccount={activeAccount}
            />
          )}

          {activeNav === 'quantum' && (
            <QuantumThreatLab
              message={message}
              rsaResult={rsaCompare}
              mlkemResult={mlkemCompare}
              activeResult={activeFullResult}
            />
          )}

          {activeNav === 'advisor' && (
            <PqcAdvisor onApplyRecommendation={handleApplyAdvisor} />
          )}

          {activeNav === 'database' && (
            <SupabaseVault
              activeAccount={activeAccount}
              onSelectAccount={setActiveAccount}
              activeFullResult={activeFullResult}
              message={message}
            />
          )}
        </main>
      </div>
    </div>
  );
}
