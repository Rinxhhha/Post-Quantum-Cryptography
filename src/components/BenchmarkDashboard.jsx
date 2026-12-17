import React, { useState } from 'react';
import { BarChart3, Clock, Database, Play, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ALGORITHMS, runFullPipeline } from '../crypto/pqcEngine';
import { getProfileConfig, saveBenchmarkBatch } from '../db/supabaseClient';

function MetricBar({ label, value, maxValue, unit, color, subtext }) {
  const pct = maxValue > 0 ? Math.max(5, Math.min(100, (value / maxValue) * 100)) : 0;
  return (
    <div style={{ marginBottom: '12px' }}>
      <div className="row-between" style={{ fontSize: '12.5px', marginBottom: '5px' }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
          {label}
          {subtext && (
            <span style={{ color: 'var(--text-muted)', marginLeft: '6px', fontSize: '11.5px' }}>
              ({subtext})
            </span>
          )}
        </span>
        <span className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {value} {unit}
        </span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function BenchmarkDashboard({
  message,
  rsaResult,
  mlkemResult,
  onCompareBoth,
  isBusy,
  fullSuiteMode = false,
  activeAccount = 'primary',
}) {
  const [suiteResults, setSuiteResults] = useState([]);
  const [suiteRunning, setSuiteRunning] = useState(false);
  const [suiteError, setSuiteError] = useState('');
  const [dbFeedback, setDbFeedback] = useState('');

  const persistBenchmarks = async (rows) => {
    const cfg = getProfileConfig(activeAccount);
    if (!cfg.configured) return;
    try {
      await saveBenchmarkBatch(activeAccount, rows);
      setDbFeedback(`Synced ${rows.length} rows to ${cfg.label}.`);
    } catch (err) {
      setDbFeedback(`PostgreSQL sync skipped: ${err?.message || 'table not ready'}`);
    }
  };

  const runAllBenchmarks = async () => {
    setSuiteRunning(true);
    setSuiteError('');
    setDbFeedback('');
    try {
      const ids = ['rsa-2048', 'rsa-3072', 'ml-kem-512', 'ml-kem-768', 'ml-kem-1024'];
      const out = [];
      for (const id of ids) {
        out.push(await runFullPipeline(id, message));
      }
      setSuiteResults(out);
      await persistBenchmarks(out);
    } catch (err) {
      setSuiteError(err?.message || 'Benchmark suite failed.');
    } finally {
      setSuiteRunning(false);
    }
  };

  const pair = [rsaResult, mlkemResult].filter(Boolean);
  const maxTime = Math.max(...pair.map((r) => r.totalMs), 1);
  const maxPubKey = Math.max(...pair.map((r) => r.metrics.publicKeyBytes), 1);
  const maxKemCt = Math.max(...pair.map((r) => r.metrics.kemCiphertextBytes), 1);

  const comparisonTitle =
    pair.length === 2
      ? `${rsaResult.spec.shortName} vs. ${mlkemResult.spec.shortName}`
      : 'RSA vs. ML-KEM Comparison';

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between" style={{ marginBottom: '16px' }}>
          <div>
            <div className="row-gap" style={{ marginBottom: '6px' }}>
              <span className="pill pill-cyan">
                <BarChart3 size={12} /> Performance &amp; Size
              </span>
            </div>
            <h2 className="section-title">{comparisonTitle}</h2>
            <p className="section-desc">
              Live timings in your browser via Web Crypto API and{' '}
              <code className="mono">@noble/post-quantum</code>.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onCompareBoth}
            disabled={isBusy}
          >
            <RefreshCw size={14} />
            {pair.length === 2 ? 'Re-Run Comparison' : 'Run Comparison'}
          </button>
        </div>

        {pair.length < 2 ? (
          <div className="empty-state">
            Click <strong>Run Comparison</strong> to benchmark RSA and ML-KEM side by side on your
            message.
          </div>
        ) : (
          <div className="stack">
            <div className="grid-3">
              <div className="card-subtle">
                <div className="row-gap" style={{ marginBottom: '10px', fontWeight: 600, fontSize: '13px' }}>
                  <Clock size={14} color="#60a5fa" /> Total Time
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.totalMs}
                    maxValue={maxTime}
                    unit="ms"
                    color={r.spec.kind === 'rsa' ? '#f43f5e' : '#10b981'}
                    subtext={`KeyGen ${r.metrics.keygenMs} ms`}
                  />
                ))}
              </div>

              <div className="card-subtle">
                <div className="row-gap" style={{ marginBottom: '10px', fontWeight: 600, fontSize: '13px' }}>
                  <Database size={14} color="#a78bfa" /> Public Key
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.metrics.publicKeyBytes}
                    maxValue={maxPubKey}
                    unit="B"
                    color={r.spec.kind === 'rsa' ? '#f59e0b' : '#8b5cf6'}
                  />
                ))}
              </div>

              <div className="card-subtle">
                <div className="row-gap" style={{ marginBottom: '10px', fontWeight: 600, fontSize: '13px' }}>
                  <Database size={14} color="#22d3ee" /> KEM Ciphertext
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.metrics.kemCiphertextBytes}
                    maxValue={maxKemCt}
                    unit="B"
                    color={r.spec.kind === 'rsa' ? '#f43f5e' : '#06b6d4'}
                  />
                ))}
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Algorithm</th>
                    <th>KeyGen</th>
                    <th>Encaps / Wrap</th>
                    <th>Decaps / Unwrap</th>
                    <th>AES-GCM</th>
                    <th>Public Key</th>
                    <th>Secret Key</th>
                    <th>Ciphertext</th>
                    <th>Quantum Safety</th>
                  </tr>
                </thead>
                <tbody>
                  {pair.map((r) => (
                    <tr key={r.algoId}>
                      <td className="strong">{r.spec.shortName}</td>
                      <td className="mono">{r.metrics.keygenMs} ms</td>
                      <td className="mono">{r.metrics.encapsMs} ms</td>
                      <td className="mono">{r.metrics.decapsMs} ms</td>
                      <td className="mono">{(r.aes.encryptMs + r.aes.decryptMs).toFixed(3)} ms</td>
                      <td className="mono">{r.metrics.publicKeyBytes} B</td>
                      <td className="mono">{r.metrics.secretKeyBytes} B</td>
                      <td className="mono">{r.metrics.kemCiphertextBytes} B</td>
                      <td>
                        {r.spec.quantumStatus === 'quantum-safe' ? (
                          <span className="pill pill-emerald">
                            <ShieldCheck size={11} /> Safe
                          </span>
                        ) : (
                          <span className="pill pill-rose">
                            <ShieldAlert size={11} /> Vulnerable
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {fullSuiteMode && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: '14px' }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '16px' }}>
                Full 5-Algorithm Sweep
              </h3>
              <p className="section-desc">
                Compare RSA-2048/3072 and ML-KEM-512/768/1024 on your hardware.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-emerald"
              onClick={runAllBenchmarks}
              disabled={suiteRunning}
            >
              <Play size={14} />
              {suiteRunning ? 'Running…' : 'Run All 5'}
            </button>
          </div>

          {suiteError && (
            <div className="alert alert-rose" style={{ marginBottom: '12px' }}>
              {suiteError}
            </div>
          )}

          {dbFeedback && (
            <div className="alert alert-emerald" style={{ marginBottom: '12px' }}>
              {dbFeedback}
            </div>
          )}

          {suiteResults.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Algorithm</th>
                    <th>Standard</th>
                    <th>Total</th>
                    <th>KeyGen</th>
                    <th>Public Key</th>
                    <th>Ciphertext</th>
                    <th>AES Output</th>
                    <th>Security Category</th>
                  </tr>
                </thead>
                <tbody>
                  {suiteResults.map((r) => (
                    <tr key={r.algoId}>
                      <td className="strong">{r.spec.shortName}</td>
                      <td>{r.spec.standard}</td>
                      <td className="mono">{r.totalMs} ms</td>
                      <td className="mono">{r.metrics.keygenMs} ms</td>
                      <td className="mono">{r.metrics.publicKeyBytes} B</td>
                      <td className="mono">{r.metrics.kemCiphertextBytes} B</td>
                      <td className="mono">{r.aes.fullOutput.length} B</td>
                      <td>{r.spec.nistLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              Profiles: {Object.values(ALGORITHMS).map((a) => a.shortName).join(' · ')}. Click{' '}
              <strong>Run All 5</strong> to measure live metrics.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
