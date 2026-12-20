import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  KeyRound,
  Layers,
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
import CopyButton from './components/CopyButton';
import PqcAdvisor from './components/PqcAdvisor';
import QuantumThreatLab from './components/QuantumThreatLab';
import ResearchDocs from './components/ResearchDocs';
import SupabaseVault from './components/SupabaseVault';
import {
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
  { num: 1, title: 'Message' },
  { num: 2, title: 'Algorithm' },
  { num: 3, title: 'Handshake' },
  { num: 4, title: 'Encrypt' },
  { num: 5, title: 'Compare' },
  { num: 6, title: 'Quantum' },
];

const NAV_ITEMS = [
  { id: 'workflow', label: 'Demo', icon: Activity },
  { id: 'benchmarks', label: 'Benchmarks', icon: BarChart3 },
  { id: 'quantum', label: 'Threat Lab', icon: Cpu },
  { id: 'advisor', label: 'Advisor', icon: Bot },
  { id: 'research', label: 'Research', icon: BookOpen },
  { id: 'database', label: 'Vault', icon: Database },
];

export default function App() {
  const [activeNav, setActiveNav] = useState('workflow');
  const [currentStep, setCurrentStep] = useState(1);
  const [navHistory, setNavHistory] = useState([]);

  const [message, setMessage] = useState('My personal banking information.');
  const [aadText, setAadText] = useState('Q-Shield-Session-v1');
  const [aesBits, setAesBits] = useState(256);
  const [selectedAlgo, setSelectedAlgo] = useState('ml-kem-768');

  const [kemResult, setKemResult] = useState(null);
  const [aesResult, setAesResult] = useState(null);
  const [tamperTest, setTamperTest] = useState(null);

  const [rsaCompare, setRsaCompare] = useState(null);
  const [mlkemCompare, setMlkemCompare] = useState(null);

  const [activeAccount, setActiveAccount] = useState('primary');
  const [dbNote, setDbNote] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const algoSpec = ALGORITHMS[selectedAlgo];
  const accountCfg = getProfileConfig(activeAccount);

  const navigateTo = (nextNav, nextStep = currentStep) => {
    if (nextNav === activeNav && nextStep === currentStep) return;
    setNavHistory((prev) => [...prev.slice(-24), { nav: activeNav, step: currentStep }]);
    setActiveNav(nextNav);
    setCurrentStep(nextStep);
  };

  const goToStep = (nextStep) => {
    if (activeNav === 'workflow' && nextStep === currentStep) return;
    setNavHistory((prev) => [...prev.slice(-24), { nav: activeNav, step: currentStep }]);
    setActiveNav('workflow');
    setCurrentStep(nextStep);
  };

  const prevEntry = navHistory[navHistory.length - 1] || null;
  const canGoBack = Boolean(
    prevEntry || activeNav !== 'workflow' || (activeNav === 'workflow' && currentStep > 1)
  );

  const getPageLabel = (nav, step) => {
    if (nav === 'workflow') return `Demo · Step ${step}`;
    return NAV_ITEMS.find((item) => item.id === nav)?.label || 'Previous';
  };

  const backLabel = prevEntry
    ? `Back to ${getPageLabel(prevEntry.nav, prevEntry.step)}`
    : activeNav !== 'workflow'
    ? `Back to Demo · Step ${currentStep}`
    : currentStep > 1
    ? `Back to Step ${currentStep - 1}`
    : 'Back';

  const handleGoBack = () => {
    if (prevEntry) {
      setNavHistory((prev) => prev.slice(0, -1));
      setActiveNav(prevEntry.nav);
      setCurrentStep(prevEntry.step);
      return;
    }
    if (activeNav !== 'workflow') {
      setActiveNav('workflow');
      return;
    }
    if (currentStep > 1) {
      setCurrentStep((s) => Math.max(1, s - 1));
    }
  };

  const handleMessageChange = (nextMessage) => {
    setMessage(nextMessage);
    setAesResult(null);
    setTamperTest(null);
    setRsaCompare(null);
    setMlkemCompare(null);
    setDbNote('');
    setErrorMsg('');
  };

  const handleAadChange = (nextAad) => {
    setAadText(nextAad);
    setAesResult(null);
    setTamperTest(null);
    setRsaCompare(null);
    setMlkemCompare(null);
    setDbNote('');
    setErrorMsg('');
  };

  const handleAesBitsChange = (bits) => {
    setAesBits(bits);
    setAesResult(null);
    setTamperTest(null);
    setRsaCompare(null);
    setMlkemCompare(null);
    setDbNote('');
    setErrorMsg('');
  };

  const handleSelectAlgo = (id) => {
    setSelectedAlgo(id);
    setKemResult(null);
    setAesResult(null);
    setTamperTest(null);
    setDbNote('');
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

  const persistSessionIfConfigured = (combined) => {
    const cfg = getProfileConfig(activeAccount);
    if (!cfg.configured) return;
    savePqcSession(activeAccount, combined, message)
      .then(() => {
        setDbNote(`Saved ${combined.spec.shortName} session to ${cfg.label}.`);
      })
      .catch((err) => {
        setDbNote(`DB sync skipped: ${err?.message || 'check Supabase setup'}`);
      });
  };

  const handleEncryptDecrypt = async () => {
    if (!kemResult) return;
    setIsBusy(true);
    setErrorMsg('');
    setTamperTest(null);
    setDbNote('');
    try {
      const aes = await encryptWithAesGcm(
        message,
        kemResult.aliceSecret,
        kemResult.bobSecret,
        { aadText, aesBits }
      );
      setAesResult(aes);
      const combined = {
        ...kemResult,
        aes,
        totalMs: +(
          kemResult.metrics.totalKemMs +
          aes.encryptMs +
          aes.decryptMs
        ).toFixed(3),
      };
      if (kemResult.spec.kind === 'rsa') {
        setRsaCompare(combined);
      } else {
        setMlkemCompare(combined);
      }
      persistSessionIfConfigured(combined);
    } catch (err) {
      setErrorMsg(err?.message || 'AES-GCM encryption failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleTamperTest = async (mode = 'ciphertext') => {
    if (!aesResult || !kemResult) return;
    setErrorMsg('');
    try {
      const res = await testTamperedAesGcm(
        aesResult.fullOutput,
        aesResult.iv,
        kemResult.bobSecret,
        { aadText: aesResult.aadText, aesBits: aesResult.aesBits, mode }
      );
      setTamperTest(res);
    } catch (err) {
      setErrorMsg(err?.message || 'Tamper test failed.');
    }
  };

  const getComparisonPairIds = () => {
    const rsaId = selectedAlgo.startsWith('rsa') ? selectedAlgo : 'rsa-2048';
    const pqcId =
      selectedAlgo.startsWith('ml-kem') || selectedAlgo.startsWith('hybrid')
        ? selectedAlgo
        : 'ml-kem-768';
    return { rsaId, pqcId };
  };

  const runComparisonPair = async (rsaId, pqcId) => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      const opts = { aadText, aesBits };
      const [rsaRes, pqcRes] = await Promise.all([
        runFullPipeline(rsaId, message, opts),
        runFullPipeline(pqcId, message, opts),
      ]);
      setRsaCompare(rsaRes);
      setMlkemCompare(pqcRes);

      if (!kemResult) {
        const activeRun = selectedAlgo.startsWith('rsa') ? rsaRes : pqcRes;
        setKemResult(activeRun);
        setAesResult(activeRun.aes);
      }

      const cfg = getProfileConfig(activeAccount);
      if (cfg.configured) {
        saveBenchmarkBatch(activeAccount, [rsaRes, pqcRes]).catch((err) => {
          setDbNote(`Benchmark sync skipped: ${err?.message || 'check Supabase setup'}`);
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Comparison benchmark failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCompareBoth = async () => {
    const { rsaId, pqcId } = getComparisonPairIds();
    await runComparisonPair(rsaId, pqcId);
  };

  const handleCompareEquivalent = async () => {
    await runComparisonPair('rsa-3072', 'ml-kem-768');
  };

  const handleRunFullDemo = async () => {
    setIsBusy(true);
    setErrorMsg('');
    setTamperTest(null);
    setDbNote('');
    try {
      const { rsaId, pqcId } = getComparisonPairIds();
      const opts = { aadText, aesBits };
      const [rsaRes, pqcRes] = await Promise.all([
        runFullPipeline(rsaId, message, opts),
        runFullPipeline(pqcId, message, opts),
      ]);
      const activeRun = selectedAlgo === rsaId ? rsaRes : pqcRes;

      setKemResult(activeRun);
      setAesResult(activeRun.aes);
      setRsaCompare(rsaRes);
      setMlkemCompare(pqcRes);
      navigateTo('workflow', 3);
    } catch (err) {
      setErrorMsg(err?.message || 'Full demo run failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyAdvisor = (recommendedAlgo, sampleMsg, recommendedAad = '') => {
    setSelectedAlgo(recommendedAlgo);
    setMessage(sampleMsg);
    if (recommendedAad) setAadText(recommendedAad);
    setKemResult(null);
    setAesResult(null);
    setTamperTest(null);
    setRsaCompare(null);
    setMlkemCompare(null);
    setDbNote('');
    setErrorMsg('');
    navigateTo('workflow', 2);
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
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <Shield size={16} />
            </div>
            <span>Q-Shield</span>
            <span className="pill">{algoSpec.shortName}</span>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-tab ${activeNav === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  <Icon size={14} />
                  <span>{item.label}</span>
                  {item.id === 'database' && (
                    <span
                      className={`status-dot ${accountCfg.configured ? 'connected' : ''}`}
                      title={accountCfg.configured ? `${accountCfg.label} configured` : 'Database not configured'}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleRunFullDemo}
            disabled={isBusy || !message.trim()}
          >
            <Play size={13} /> Run All
          </button>
        </div>
      </header>

      <main className="content-wrap">
        <div className="section-backbar">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleGoBack}
            disabled={!canGoBack}
            aria-label={backLabel}
          >
            <ArrowLeft size={14} /> {backLabel}
          </button>
        </div>

        {errorMsg && (
          <div className="alert alert-rose" style={{ marginBottom: '16px' }}>
            {errorMsg}
          </div>
        )}

        {activeNav === 'workflow' && (
          <>
            <div className="stepper" role="tablist" aria-label="Demo steps">
              {STEPS.map((s) => {
                const active = currentStep === s.num;
                const done = isStepDone(s.num);
                return (
                  <button
                    key={s.num}
                    type="button"
                    className={`step-btn ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                    aria-current={active ? 'step' : undefined}
                    onClick={() => goToStep(s.num)}
                  >
                    <span className="step-num">{s.num}</span>
                    <span className="step-label">{s.title}</span>
                    {done && (
                      <CheckCircle2 size={13} color="#10b981" style={{ marginLeft: 'auto', flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>

            {currentStep === 1 && (
              <div className="card">
                <div className="row-gap" style={{ marginBottom: '6px' }}>
                  <span className="pill pill-cyan">Step 1 of 6</span>
                </div>
                <h2 className="section-title">Enter Payload</h2>
                <p className="section-desc" style={{ marginBottom: '14px' }}>
                  This message is encrypted locally with AES-256-GCM using an HKDF-SHA-256 key
                  derived from the Alice ↔ Bob shared secret.
                </p>

                <label htmlFor="payload-input" className="field-label">
                  Plaintext ({new TextEncoder().encode(message).length} bytes UTF-8)
                </label>
                <textarea
                  id="payload-input"
                  rows={3}
                  className="textarea-dark mono"
                  value={message}
                  onChange={(e) => handleMessageChange(e.target.value)}
                  placeholder="Enter a sensitive message…"
                />

                <div className="row-gap" style={{ marginTop: '12px' }}>
                  {MESSAGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleMessageChange(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="grid-2" style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
                  <div>
                    <label htmlFor="aad-input" className="field-label">
                      Optional Associated Data (AAD — Authenticated, Unencrypted)
                    </label>
                    <input
                      id="aad-input"
                      type="text"
                      className="input-dark mono"
                      value={aadText}
                      onChange={(e) => handleAadChange(e.target.value)}
                      placeholder="Optional header / context string…"
                    />
                  </div>
                  <div>
                    <span className="field-label">AES-GCM Symmetric Key Length</span>
                    <div className="row-gap">
                      {[256, 128].map((bits) => (
                        <button
                          key={bits}
                          type="button"
                          className={`btn btn-sm ${aesBits === bits ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => handleAesBitsChange(bits)}
                        >
                          AES-{bits}-GCM {bits === 256 ? '(Recommended · ~128-bit PQ)' : '(~64-bit PQ)'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="card-footer">
                  <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    Active algorithm: <strong style={{ color: 'var(--text-primary)' }}>{algoSpec.shortName}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!message.trim()}
                    onClick={() => goToStep(2)}
                  >
                    Select Algorithm <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="card">
                <div className="row-gap" style={{ marginBottom: '6px' }}>
                  <span className="pill pill-cyan">Step 2 of 6</span>
                </div>
                <h2 className="section-title">Choose Key Establishment</h2>
                <p className="section-desc" style={{ marginBottom: '16px' }}>
                  Compare classical RSA-OAEP against post-quantum ML-KEM (NIST FIPS 203).
                </p>

                <div className="grid-2">
                  <div className="card-subtle">
                    <div className="row-between" style={{ marginBottom: '10px' }}>
                      <strong style={{ fontSize: '13.5px' }}>Classical RSA</strong>
                      <span className="pill pill-rose">
                        <ShieldAlert size={11} /> Quantum-Vulnerable
                      </span>
                    </div>
                    <div className="stack" style={{ gap: '8px' }}>
                      {['rsa-2048', 'rsa-3072'].map((id) => {
                        const a = ALGORITHMS[id];
                        const selected = selectedAlgo === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSelectAlgo(id)}
                            className={`option-card ${selected ? 'selected-rose' : ''}`}
                          >
                            <div className="row-between">
                              <strong style={{ fontSize: '13.5px' }}>{a.name}</strong>
                              {selected && <CheckCircle2 size={15} color="#fb7185" />}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                              {a.assumption} · {a.nistLevel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="card-subtle">
                    <div className="row-between" style={{ marginBottom: '10px' }}>
                      <strong style={{ fontSize: '13.5px' }}>ML-KEM (FIPS 203)</strong>
                      <span className="pill pill-emerald">
                        <ShieldCheck size={11} /> Quantum-Safe
                      </span>
                    </div>
                    <div className="stack" style={{ gap: '8px' }}>
                      {['ml-kem-512', 'ml-kem-768', 'ml-kem-1024'].map((id) => {
                        const a = ALGORITHMS[id];
                        const selected = selectedAlgo === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleSelectAlgo(id)}
                            className={`option-card ${selected ? 'selected-emerald' : ''}`}
                          >
                            <div className="row-between">
                              <strong style={{ fontSize: '13.5px' }}>
                                {a.name}
                                {id === 'ml-kem-768' && (
                                  <span style={{ fontSize: '11px', color: '#34d399', marginLeft: '6px' }}>
                                    Recommended
                                  </span>
                                )}
                              </strong>
                              {selected && <CheckCircle2 size={15} color="#34d399" />}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                              {a.assumption} · {a.nistLevel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="card-subtle" style={{ marginTop: '14px' }}>
                  <div className="row-between" style={{ marginBottom: '10px' }}>
                    <div className="row-gap">
                      <Layers size={14} color="#22d3ee" />
                      <strong style={{ fontSize: '13.5px' }}>
                        Hybrid Construction (Active Migration Path — NIST IR 8547)
                      </strong>
                    </div>
                    <span className="pill pill-cyan">
                      <ShieldCheck size={11} /> Classical PFS + Quantum-Safe
                    </span>
                  </div>
                  {(() => {
                    const h = ALGORITHMS['hybrid-ecdh-mlkem768'];
                    const selected = selectedAlgo === 'hybrid-ecdh-mlkem768';
                    return (
                      <button
                        type="button"
                        onClick={() => handleSelectAlgo('hybrid-ecdh-mlkem768')}
                        className={`option-card ${selected ? 'selected-emerald' : ''}`}
                      >
                        <div className="row-between">
                          <strong style={{ fontSize: '13.5px' }}>{h.name}</strong>
                          {selected && <CheckCircle2 size={15} color="#34d399" />}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                          {h.assumption} · {h.nistLevel}
                        </div>
                      </button>
                    );
                  })()}
                </div>

                <div className="card-footer">
                  <button type="button" className="btn btn-ghost" onClick={handleGoBack}>
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goToStep(3)}>
                    Establish Connection <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="card">
                <div className="row-between" style={{ marginBottom: '16px' }}>
                  <div>
                    <div className="row-gap" style={{ marginBottom: '6px' }}>
                      <span className="pill pill-cyan">Step 3 of 6</span>
                      <span className="pill">{algoSpec.shortName}</span>
                    </div>
                    <h2 className="section-title">Alice ↔ Bob Key Establishment</h2>
                    <p className="section-desc">
                      Bob generates a keypair, Alice encapsulates a 256-bit secret, and Bob
                      decapsulates it over the public wire.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    onClick={handleEstablishConnection}
                    disabled={isBusy}
                  >
                    <KeyRound size={14} />
                    {isBusy ? 'Running…' : kemResult ? 'Re-Run Handshake' : 'Establish Secret'}
                  </button>
                </div>

                <div className="grid-3">
                  <div className="card-subtle stack" style={{ gap: '10px' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: '13.5px' }}>Bob (Receiver)</strong>
                      <span className="pill pill-violet">KeyGen + Decaps</span>
                    </div>
                    <div>
                      <div className="row-between" style={{ marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Public Key {kemResult ? `(${kemResult.metrics.publicKeyBytes} B)` : ''}
                        </span>
                        {kemResult && <CopyButton text={toHex(kemResult.publicKey)} label="Copy" />}
                      </div>
                      <div className="hex-box">
                        {kemResult ? toHex(kemResult.publicKey, 20) : 'Waiting for keypair…'}
                      </div>
                    </div>
                    <div>
                      <div className="row-between" style={{ marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Bob&apos;s Secret (256-bit)
                        </span>
                        {kemResult && <CopyButton text={toHex(kemResult.bobSecret)} label="Copy" />}
                      </div>
                      <div className="hex-box accent-emerald">
                        {kemResult ? toHex(kemResult.bobSecret) : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="card-subtle stack" style={{ gap: '10px' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: '13.5px' }}>Public Wire</strong>
                      <span className="pill pill-amber">
                        <Eye size={11} /> Eve Watching
                      </span>
                    </div>
                    <div>
                      <div className="row-between" style={{ marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {algoSpec.kind === 'rsa' ? 'Wrapped Key' : 'KEM Ciphertext'}{' '}
                          {kemResult ? `(${kemResult.metrics.kemCiphertextBytes} B)` : ''}
                        </span>
                        {kemResult && <CopyButton text={toHex(kemResult.cipherText)} label="Copy" />}
                      </div>
                      <div className="hex-box accent-amber">
                        {kemResult ? toHex(kemResult.cipherText, 24) : 'Run handshake to inspect wire bytes.'}
                      </div>
                    </div>
                    {kemResult && (
                      <div className={`alert ${kemResult.secretsMatch ? 'alert-emerald' : 'alert-rose'}`}>
                        <div className="row-gap" style={{ fontWeight: 600 }}>
                          <CheckCircle2 size={14} />
                          {kemResult.secretsMatch
                            ? `Secrets Match (${kemResult.metrics.totalKemMs} ms)`
                            : 'Shared Secret Mismatch'}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="card-subtle stack" style={{ gap: '10px' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: '13.5px' }}>Alice (Sender)</strong>
                      <span className="pill pill-cyan">Encapsulate</span>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                        Timing
                      </div>
                      <div className="hex-box">
                        {kemResult
                          ? `KeyGen ${kemResult.metrics.keygenMs} ms · Encaps ${kemResult.metrics.encapsMs} ms · Decaps ${kemResult.metrics.decapsMs} ms`
                          : 'Waiting for Bob’s public key…'}
                      </div>
                      {kemResult?.hybridBreakdown && (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Hybrid wire: ECDH P-256 ({kemResult.hybridBreakdown.ecdhShareBytes} B) +
                          ML-KEM-768 ({kemResult.hybridBreakdown.mlkemCtBytes} B)
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="row-between" style={{ marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Alice&apos;s Secret (256-bit)
                        </span>
                        {kemResult && <CopyButton text={toHex(kemResult.aliceSecret)} label="Copy" />}
                      </div>
                      <div className="hex-box accent-emerald">
                        {kemResult ? toHex(kemResult.aliceSecret) : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card-subtle" style={{ marginTop: '14px' }}>
                  <div className="row-between" style={{ marginBottom: '10px' }}>
                    <div className="row-gap">
                      <Layers size={14} color="#22d3ee" />
                      <strong style={{ fontSize: '13.5px' }}>
                        Hybrid Construction (Active Migration Path — NIST IR 8547)
                      </strong>
                    </div>
                    <span className="pill pill-cyan">
                      <ShieldCheck size={11} /> Classical PFS + Quantum-Safe
                    </span>
                  </div>
                  {(() => {
                    const h = ALGORITHMS['hybrid-ecdh-mlkem768'];
                    const selected = selectedAlgo === 'hybrid-ecdh-mlkem768';
                    return (
                      <button
                        type="button"
                        onClick={() => handleSelectAlgo('hybrid-ecdh-mlkem768')}
                        className={`option-card ${selected ? 'selected-emerald' : ''}`}
                      >
                        <div className="row-between">
                          <strong style={{ fontSize: '13.5px' }}>{h.name}</strong>
                          {selected && <CheckCircle2 size={15} color="#34d399" />}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                          {h.assumption} · {h.nistLevel}
                        </div>
                      </button>
                    );
                  })()}
                </div>

                <div className="card-footer">
                  <button type="button" className="btn btn-ghost" onClick={handleGoBack}>
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!kemResult}
                    onClick={() => goToStep(4)}
                  >
                    Encrypt Message <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 4 && (
              <div className="card">
                <div className="row-between" style={{ marginBottom: '16px' }}>
                  <div>
                    <div className="row-gap" style={{ marginBottom: '6px' }}>
                      <span className="pill pill-cyan">Step 4 of 6</span>
                      <span className="pill">HKDF-SHA-256 + AES-{aesBits}-GCM</span>
                    </div>
                    <h2 className="section-title">Encrypt &amp; Verify Integrity</h2>
                    <p className="section-desc">
                      Derives an AES-{aesBits}-GCM key via HKDF-SHA-256, binds optional Associated
                      Data, and verifies the 128-bit authentication tag.
                    </p>
                  </div>
                  <div className="row-gap">
                    <button
                      type="button"
                      className="btn btn-emerald"
                      onClick={handleEncryptDecrypt}
                      disabled={!kemResult || isBusy}
                    >
                      <Lock size={14} />
                      {aesResult ? 'Re-Encrypt' : 'Encrypt & Decrypt'}
                    </button>
                    {aesResult && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleTamperTest('ciphertext')}
                      >
                        <Zap size={14} /> Tamper 1 Byte
                      </button>
                    )}
                    {aesResult?.aadText && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleTamperTest('aad')}
                      >
                        <Zap size={14} /> Tamper AAD
                      </button>
                    )}
                    {aesResult && (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          if (!accountCfg.configured) {
                            navigateTo('database');
                            return;
                          }
                          persistSessionIfConfigured(activeFullResult);
                        }}
                      >
                        <Database size={14} />
                        {accountCfg.configured ? `Save (${accountCfg.label})` : 'Setup DB'}
                      </button>
                    )}
                  </div>
                </div>

                {dbNote && (
                  <div className="alert alert-emerald" style={{ marginBottom: '14px' }}>
                    {dbNote}
                  </div>
                )}

                {!aesResult ? (
                  <div className="empty-state">
                    Click <strong>Encrypt &amp; Decrypt</strong> to protect{' '}
                    <code className="mono">&ldquo;{message}&rdquo;</code>.
                  </div>
                ) : (
                  <div className="grid-2">
                    <div className="card-subtle stack" style={{ gap: '10px' }}>
                      <div className="row-between">
                        <strong style={{ fontSize: '13.5px' }}>Alice Encrypts</strong>
                        <span className="pill pill-cyan">{aesResult.encryptMs} ms</span>
                      </div>
                      <div>
                        <div className="row-between" style={{ marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            96-bit IV (12 B)
                          </span>
                          <CopyButton text={toHex(aesResult.iv)} label="Copy" />
                        </div>
                        <div className="hex-box">{toHex(aesResult.iv)}</div>
                      </div>
                      <div>
                        <div className="row-between" style={{ marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            Ciphertext ({aesResult.ciphertextOnly.length} B)
                          </span>
                          <CopyButton text={toHex(aesResult.ciphertextOnly)} label="Copy" />
                        </div>
                        <div className="hex-box accent-amber">{toHex(aesResult.ciphertextOnly)}</div>
                      </div>
                      <div>
                        <div className="row-between" style={{ marginBottom: '4px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            128-bit Auth Tag (16 B)
                          </span>
                          <CopyButton text={toHex(aesResult.authTag)} label="Copy" />
                        </div>
                        <div className="hex-box">{toHex(aesResult.authTag)}</div>
                      </div>
                      {aesResult.aadText && (
                        <div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                            Authenticated Associated Data (AAD)
                          </div>
                          <div className="hex-box">{aesResult.aadText}</div>
                        </div>
                      )}
                    </div>

                    <div className="card-subtle stack" style={{ gap: '10px' }}>
                      <div className="row-between">
                        <strong style={{ fontSize: '13.5px' }}>Bob Decrypts</strong>
                        <span className="pill pill-emerald">
                          <Unlock size={11} /> {aesResult.decryptMs} ms
                        </span>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          Verified Plaintext
                        </div>
                        <div className="hex-box accent-emerald">
                          &ldquo;{aesResult.decryptedText}&rdquo;
                        </div>
                      </div>
                      {tamperTest ? (
                        <div className={`alert ${tamperTest.rejected ? 'alert-rose' : 'alert-amber'}`}>
                          <div style={{ fontWeight: 600, marginBottom: '3px' }}>
                            {tamperTest.rejected
                              ? tamperTest.mode === 'aad'
                                ? 'Tamper Test Passed: Modified AAD Rejected'
                                : 'Tamper Test Passed: Ciphertext Rejected'
                              : 'Warning: Ciphertext Accepted'}
                          </div>
                          <div style={{ fontSize: '12px' }}>
                            {tamperTest.mode === 'aad'
                              ? 'Modifying Associated Data triggered '
                              : 'Flipping 1 byte triggered '}
                            <code className="mono">{tamperTest.error}</code>.
                          </div>
                        </div>
                      ) : (
                        <div className="empty-state" style={{ padding: '14px' }}>
                          Click <strong>Tamper 1 Byte</strong> to verify AES-GCM rejects modified
                          packets.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="card-footer">
                  <button type="button" className="btn btn-ghost" onClick={handleGoBack}>
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      if (!rsaCompare || !mlkemCompare) handleCompareBoth();
                      goToStep(5);
                    }}
                  >
                    Compare Results <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 5 && (
              <div className="stack">
                <BenchmarkDashboard
                  message={message}
                  cryptoOptions={{ aadText, aesBits }}
                  rsaResult={rsaCompare}
                  mlkemResult={mlkemCompare}
                  onCompareBoth={handleCompareBoth}
                  onCompareEquivalent={handleCompareEquivalent}
                  isBusy={isBusy}
                  fullSuiteMode={false}
                  activeAccount={activeAccount}
                />
                <div className="row-between">
                  <button type="button" className="btn btn-ghost" onClick={handleGoBack}>
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goToStep(6)}>
                    Quantum Threat Lab <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 6 && (
              <div className="stack">
                <QuantumThreatLab
                  message={message}
                  rsaResult={rsaCompare}
                  mlkemResult={mlkemCompare}
                  activeResult={activeFullResult}
                />
                <div className="row-between">
                  <button type="button" className="btn btn-ghost" onClick={handleGoBack}>
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    onClick={() => navigateTo('advisor')}
                  >
                    <Sparkles size={14} /> Open Security Advisor
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeNav === 'benchmarks' && (
          <BenchmarkDashboard
            message={message}
            cryptoOptions={{ aadText, aesBits }}
            rsaResult={rsaCompare}
            mlkemResult={mlkemCompare}
            onCompareBoth={handleCompareBoth}
            onCompareEquivalent={handleCompareEquivalent}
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

        {activeNav === 'research' && <ResearchDocs />}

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
  );
}
