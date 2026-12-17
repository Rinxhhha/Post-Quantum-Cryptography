import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Database,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  ACCOUNT_IDS,
  deletePqcSession,
  fetchPqcBenchmarks,
  fetchPqcSessions,
  getProfileConfig,
  savePqcSession,
  saveProfileConfig,
  testSupabaseConnection,
} from '../db/supabaseClient';

const SQL_MIGRATION_SNIPPET = `-- Run in Supabase Dashboard -> SQL Editor
-- Creates pqc_sessions & pqc_benchmarks with RLS enabled
-- Full script: supabase/migrations/001_pqc_schema.sql`;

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
  const [feedback, setFeedback] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);

  const refreshProfileAndData = async (acct) => {
    const cfg = getProfileConfig(acct);
    setProfile(cfg);
    setUrlInput(cfg.url);
    setKeyInput(cfg.key);
    setFeedback('');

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
  };

  useEffect(() => {
    refreshProfileAndData(activeAccount);
  }, [activeAccount]);

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    saveProfileConfig(activeAccount, { url: urlInput, key: keyInput });
    await refreshProfileAndData(activeAccount);
  };

  const handleSaveCurrentSession = async () => {
    if (!activeFullResult) return;
    setSaving(true);
    setFeedback('');
    try {
      await savePqcSession(activeAccount, activeFullResult, message);
      setFeedback(`Saved encrypted ${activeFullResult.spec.shortName} session to ${profile.label}'s PostgreSQL.`);
      await refreshProfileAndData(activeAccount);
    } catch (err) {
      setFeedback(`Save failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      await deletePqcSession(activeAccount, id);
      setSessions((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      setFeedback(`Delete failed: ${err?.message || 'Unknown error'}`);
    }
  };

  const handleCopySqlPath = () => {
    navigator.clipboard?.writeText('supabase/migrations/001_pqc_schema.sql');
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 1800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Account Switcher & Connection Card */}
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
            <span className="pill pill-emerald" style={{ marginBottom: '6px' }}>
              <Database size={14} /> Supabase PostgreSQL Integration
            </span>
            <h2 style={{ margin: '4px 0 4px', fontSize: '20px' }}>
              Dual-Account Encrypted Vault &amp; Telemetry Store
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13.5px' }}>
              Switch between <strong>Primary DB</strong> and <strong>Secondary DB</strong> Supabase
              PostgreSQL projects. Only ciphertexts, IVs, tags, public key previews, and timings
              are stored—never plaintext messages or shared secrets.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {ACCOUNT_IDS.map((id) => {
              const cfg = getProfileConfig(id);
              const isSelected = activeAccount === id;
              return (
                <button
                  key={id}
                  className={`btn ${isSelected ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => onSelectAccount(id)}
                >
                  <Users size={14} />
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Banner */}
        <div
          className="card-subtle"
          style={{
            marginBottom: '16px',
            borderColor: connStatus?.ok
              ? 'rgba(16, 185, 129, 0.45)'
              : 'rgba(245, 158, 11, 0.4)',
            background: connStatus?.ok
              ? 'rgba(16, 185, 129, 0.08)'
              : 'rgba(245, 158, 11, 0.07)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13.5px' }}>
              {connStatus?.ok ? (
                <CheckCircle2 size={17} color="#34d399" />
              ) : (
                <ShieldAlert size={17} color="#fcd34d" />
              )}
              <span>
                <strong>{profile.label} Status:</strong>{' '}
                {loading ? 'Checking PostgreSQL connection…' : connStatus?.message || 'Not tested'}
                {connStatus?.hint && (
                  <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    {connStatus.hint}
                  </span>
                )}
              </span>
            </div>

            <button
              className="btn btn-ghost"
              style={{ padding: '6px 12px', fontSize: '12.5px' }}
              onClick={() => refreshProfileAndData(activeAccount)}
              disabled={loading}
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        {/* Credentials Form */}
        <form onSubmit={handleSaveCredentials} className="grid-2" style={{ alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {profile.label} Supabase Project URL (<code className="mono">https://&lt;ref&gt;.supabase.co</code>)
            </label>
            <input
              type="url"
              className="input-dark mono"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://your-project-ref.supabase.co"
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {profile.label} Publishable Key (<code className="mono">sb_publishable_...</code>)
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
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

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <span>
            Schema file: <code className="mono">{SQL_MIGRATION_SNIPPET.split('\n')[2].replace('-- Full script: ', '')}</code>
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost" style={{ padding: '5px 10px', fontSize: '12px' }} onClick={handleCopySqlPath}>
              <Copy size={12} /> {copiedSql ? 'Copied path' : 'Copy schema path'}
            </button>
            {activeFullResult && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '5px 12px', fontSize: '12px' }}
                onClick={handleSaveCurrentSession}
                disabled={saving || !connStatus?.ok}
              >
                <Database size={13} />
                {saving ? 'Saving…' : `Save Active ${activeFullResult.spec.shortName} Run`}
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div style={{ marginTop: '10px', fontSize: '12.5px', color: '#6ee7b7' }}>{feedback}</div>
        )}
      </div>

      {/* Stored Encrypted Sessions Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px' }}>
            Stored Encrypted Sessions ({sessions.length})
          </h3>
          <span className="pill pill-cyan">public.pqc_sessions</span>
        </div>

        {sessions.length === 0 ? (
          <div className="card-subtle" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
            {connStatus?.ok
              ? 'No sessions saved yet. Complete Step 4 or click "Save Active Run" to persist an encrypted session to PostgreSQL.'
              : 'Connect a Supabase PostgreSQL project above to view and store encrypted sessions.'}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>Time</th>
                  <th style={{ padding: '8px' }}>Algorithm</th>
                  <th style={{ padding: '8px' }}>Quantum Status</th>
                  <th style={{ padding: '8px' }}>Total ms</th>
                  <th style={{ padding: '8px' }}>AES-GCM Ciphertext (Hex)</th>
                  <th style={{ padding: '8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((row) => (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', color: 'var(--text-secondary)' }}>
                      {new Date(row.created_at).toLocaleTimeString()}
                    </td>
                    <td style={{ padding: '9px 8px', fontWeight: 600 }}>{row.algorithm_name}</td>
                    <td style={{ padding: '9px 8px' }}>
                      {row.quantum_status === 'quantum-safe' ? (
                        <span className="pill pill-emerald">
                          <ShieldCheck size={11} /> Quantum-Safe
                        </span>
                      ) : (
                        <span className="pill pill-rose">
                          <ShieldAlert size={11} /> Vulnerable
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '9px 8px' }} className="mono">{row.total_ms} ms</td>
                    <td style={{ padding: '9px 8px', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} className="mono">
                      {row.aes_ciphertext_hex}
                    </td>
                    <td style={{ padding: '9px 8px' }}>
                      <button
                        className="btn btn-ghost"
                        style={{ padding: '4px 8px', fontSize: '11.5px', color: '#fda4af' }}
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

      {/* Stored Benchmark Runs Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px' }}>
            Stored Benchmark History ({benchmarks.length})
          </h3>
          <span className="pill pill-violet">public.pqc_benchmarks</span>
        </div>

        {benchmarks.length === 0 ? (
          <div className="card-subtle" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
            Benchmark sweeps and RSA vs. ML-KEM comparisons saved to PostgreSQL will appear here.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>Recorded</th>
                  <th style={{ padding: '8px' }}>Algorithm</th>
                  <th style={{ padding: '8px' }}>Total Time</th>
                  <th style={{ padding: '8px' }}>KeyGen</th>
                  <th style={{ padding: '8px' }}>Public Key</th>
                  <th style={{ padding: '8px' }}>Ciphertext</th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map((b) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '9px 8px', color: 'var(--text-secondary)' }}>
                      {new Date(b.created_at).toLocaleTimeString()}
                    </td>
                    <td style={{ padding: '9px 8px', fontWeight: 600 }}>{b.algorithm_name}</td>
                    <td style={{ padding: '9px 8px' }} className="mono">{b.total_ms} ms</td>
                    <td style={{ padding: '9px 8px' }} className="mono">{b.keygen_ms} ms</td>
                    <td style={{ padding: '9px 8px' }} className="mono">{b.public_key_bytes} B</td>
                    <td style={{ padding: '9px 8px' }} className="mono">{b.kem_ciphertext_bytes} B</td>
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
