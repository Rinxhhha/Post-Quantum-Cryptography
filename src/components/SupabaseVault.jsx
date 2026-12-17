import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  ACCOUNT_IDS,
  clearProfileOverride,
  deletePqcBenchmark,
  deletePqcSession,
  fetchPqcBenchmarks,
  fetchPqcSessions,
  getProfileConfig,
  savePqcSession,
  saveProfileConfig,
  testSupabaseConnection,
} from '../db/supabaseClient';
import CopyButton from './CopyButton';

const SCHEMA_PATH = 'supabase/migrations/001_pqc_schema.sql';

export default function SupabaseVault({
  activeAccount,
  onSelectAccount,
  activeFullResult,
  message,
}) {
  const [profile, setProfile] = useState(() => getProfileConfig(activeAccount));
  const [urlInput, setUrlInput] = useState(profile.url);
  const [keyInput, setKeyInput] = useState(profile.key);

  const [connStatus, setConnStatus] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [benchmarks, setBenchmarks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const refreshProfileAndData = useCallback(async (acct) => {
    const cfg = getProfileConfig(acct);
    setProfile(cfg);
    setUrlInput(cfg.url);
    setKeyInput(cfg.key);
    setFeedback(null);

    setLoading(true);
    try {
      const status = await testSupabaseConnection(acct);
      setConnStatus(status);
      if (status.ok) {
        const [sessRows, benchRows] = await Promise.all([
          fetchPqcSessions(acct),
          fetchPqcBenchmarks(acct),
        ]);
        setSessions(sessRows);
        setBenchmarks(benchRows);
      } else {
        setSessions([]);
        setBenchmarks([]);
      }
    } catch (err) {
      setConnStatus({ ok: false, message: err?.message || 'Connection error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfileAndData(activeAccount);
  }, [activeAccount, refreshProfileAndData]);

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    saveProfileConfig(activeAccount, { url: urlInput, key: keyInput });
    await refreshProfileAndData(activeAccount);
  };

  const handleResetOverride = async () => {
    clearProfileOverride(activeAccount);
    await refreshProfileAndData(activeAccount);
  };

  const handleSaveCurrentSession = async () => {
    if (!activeFullResult) return;
    setSaving(true);
    setFeedback(null);
    try {
      await savePqcSession(activeAccount, activeFullResult, message);
      await refreshProfileAndData(activeAccount);
      setFeedback({
        type: 'emerald',
        text: `Saved ${activeFullResult.spec.shortName} session to ${profile.label}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'rose',
        text: `Save failed: ${err?.message || 'Unknown error'}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await deletePqcSession(activeAccount, id);
      setSessions((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      setFeedback({ type: 'rose', text: `Delete failed: ${err?.message || 'Unknown error'}` });
    }
  };

  const handleDeleteBenchmark = async (id) => {
    try {
      await deletePqcBenchmark(activeAccount, id);
      setBenchmarks((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      setFeedback({ type: 'rose', text: `Delete failed: ${err?.message || 'Unknown error'}` });
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between" style={{ marginBottom: '14px' }}>
          <div>
            <div className="row-gap" style={{ marginBottom: '6px' }}>
              <span className="pill pill-emerald">
                <Database size={12} /> PostgreSQL Vault
              </span>
            </div>
            <h2 className="section-title">Encrypted Session &amp; Benchmark Store</h2>
            <p className="section-desc">
              Stores ciphertexts, IVs, auth tags, and timings only — never plaintext or shared
              secrets.
            </p>
          </div>

          <div className="row-gap">
            {ACCOUNT_IDS.map((id) => {
              const cfg = getProfileConfig(id);
              const isSelected = activeAccount === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => onSelectAccount(id)}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`alert ${connStatus?.ok ? 'alert-emerald' : 'alert-amber'}`}
          style={{ marginBottom: '14px' }}
        >
          <div className="row-between">
            <div className="row-gap">
              {connStatus?.ok ? <CheckCircle2 size={15} /> : <ShieldAlert size={15} />}
              <div>
                <strong>{profile.label}:</strong>{' '}
                {loading ? 'Checking connection…' : connStatus?.message || 'Not tested'}
                {connStatus?.hint && (
                  <div style={{ fontSize: '12px', opacity: 0.9, marginTop: '2px' }}>
                    {connStatus.hint}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => refreshProfileAndData(activeAccount)}
              disabled={loading}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveCredentials} className="grid-2" style={{ alignItems: 'end' }}>
          <div>
            <label className="field-label" htmlFor="sb-url">
              Project URL
            </label>
            <input
              id="sb-url"
              type="url"
              className="input-dark mono"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://your-project-ref.supabase.co"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="sb-key">
              Publishable Key
            </label>
            <div className="row-gap" style={{ flexWrap: 'nowrap' }}>
              <input
                id="sb-key"
                type="password"
                className="input-dark mono"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="sb_publishable_..."
              />
              <button type="submit" className="btn btn-emerald" style={{ flexShrink: 0 }}>
                <Save size={14} /> Connect
              </button>
            </div>
          </div>
        </form>

        <div className="card-footer">
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Schema: <code className="mono">{SCHEMA_PATH}</code>
          </span>
          <div className="row-gap">
            <CopyButton text={SCHEMA_PATH} label="Copy Path" />
            {profile.hasOverride && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleResetOverride}
              >
                <RotateCcw size={12} /> Reset Override
              </button>
            )}
            {activeFullResult && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveCurrentSession}
                disabled={saving || !connStatus?.ok}
              >
                <Database size={12} />
                {saving ? 'Saving…' : `Save ${activeFullResult.spec.shortName} Run`}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div className={`alert alert-${feedback.type}`} style={{ marginTop: '12px' }}>
            {feedback.text}
          </div>
        )}
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: '12px' }}>
          <h3 className="section-title" style={{ fontSize: '15.5px', margin: 0 }}>
            Encrypted Sessions ({sessions.length})
          </h3>
          <span className="pill pill-cyan">public.pqc_sessions</span>
        </div>

        {sessions.length === 0 ? (
          <div className="empty-state">
            {connStatus?.ok
              ? 'No sessions stored yet.'
              : 'Connect a Supabase PostgreSQL database above to view stored sessions.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Algorithm</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>AES-GCM Ciphertext</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.created_at).toLocaleTimeString()}</td>
                    <td className="strong">{row.algorithm_name}</td>
                    <td>
                      {row.quantum_status === 'quantum-safe' ? (
                        <span className="pill pill-emerald">
                          <ShieldCheck size={11} /> Safe
                        </span>
                      ) : (
                        <span className="pill pill-rose">
                          <ShieldAlert size={11} /> Vulnerable
                        </span>
                      )}
                    </td>
                    <td className="mono">{row.total_ms} ms</td>
                    <td
                      className="mono"
                      style={{
                        maxWidth: '220px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.aes_ciphertext_hex}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: '#fda4af' }}
                        onClick={() => handleDeleteSession(row.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: '12px' }}>
          <h3 className="section-title" style={{ fontSize: '15.5px', margin: 0 }}>
            Benchmark History ({benchmarks.length})
          </h3>
          <span className="pill pill-violet">public.pqc_benchmarks</span>
        </div>

        {benchmarks.length === 0 ? (
          <div className="empty-state">
            Saved benchmark runs will appear here.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Recorded</th>
                  <th>Algorithm</th>
                  <th>Total</th>
                  <th>KeyGen</th>
                  <th>Public Key</th>
                  <th>Ciphertext</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map((b) => (
                  <tr key={b.id}>
                    <td>{new Date(b.created_at).toLocaleTimeString()}</td>
                    <td className="strong">{b.algorithm_name}</td>
                    <td className="mono">{b.total_ms} ms</td>
                    <td className="mono">{b.keygen_ms} ms</td>
                    <td className="mono">{b.public_key_bytes} B</td>
                    <td className="mono">{b.kem_ciphertext_bytes} B</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: '#fda4af' }}
                        onClick={() => handleDeleteBenchmark(b.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
