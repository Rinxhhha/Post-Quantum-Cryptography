import React, { useState } from 'react';
import { BarChart3, Clock, Database, Play, RefreshCw, ShieldCheck, ShieldAlert } from 'lucide-react';
import { ALGORITHMS, runFullPipeline } from '../crypto/pqcEngine';
import { getProfileConfig, saveBenchmarkBatch } from '../db/supabaseClient';

function MetricBar({ label, value, maxValue, unit, color, subtext }) {
  const pct = maxValue > 0 ? Math.max(4, Math.min(100, (value / maxValue) * 100)) : 0;
  return (
    <div style={{ marginBottom: '12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '12.5px',
          marginBottom: '5px',
        }}
      >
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
  const [dbFeedback, setDbFeedback] = useState('');

  const persistBenchmarks = async (rows) => {
    const cfg = getProfileConfig(activeAccount);
    if (!cfg.configured) return;
    try {
      await saveBenchmarkBatch(activeAccount, rows);
      setDbFeedback(`Synced ${rows.length} benchmark rows to ${cfg.label}'s PostgreSQL.`);
    } catch (err) {
      setDbFeedback(`PostgreSQL sync skipped: ${err?.message || 'table not ready'}`);
    }
  };

  const runAllBenchmarks = async () => {
    setSuiteRunning(true);
    setDbFeedback('');
    try {
      const ids = ['rsa-2048', 'rsa-3072', 'ml-kem-512', 'ml-kem-768', 'ml-kem-1024'];
      const out = [];
      for (const id of ids) {
        out.push(await runFullPipeline(id, message));
      }
      setSuiteResults(out);
      await persistBenchmarks(out);
    } finally {
      setSuiteRunning(false);
    }
  };

  const pair = [rsaResult, mlkemResult].filter(Boolean);
  const maxTime = Math.max(...pair.map((r) => r.totalMs), 1);
  const maxPubKey = Math.max(...pair.map((r) => r.metrics.publicKeyBytes), 1);
  const maxKemCt = Math.max(...pair.map((r) => r.metrics.kemCiphertextBytes), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Head-to-Head RSA vs ML-KEM Comparison */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div>
            <span className="pill pill-cyan" style={{ marginBottom: '6px' }}>
              <BarChart3 size={14} /> Step 5 — Live Performance & Size Comparison
            </span>
            <h2 style={{ margin: '4px 0 4px', fontSize: '19px' }}>
              RSA-2048 vs. ML-KEM-768 (FIPS 203) Telemetry
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13px' }}>
              Real timings measured in your browser using Web Crypto API &amp;{' '}
              <code className="mono">@noble/post-quantum</code>.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={onCompareBoth}
            disabled={isBusy}
          >
            <RefreshCw size={15} />
            {pair.length === 2 ? 'Re-Run RSA vs ML-KEM' : 'Run RSA vs ML-KEM Comparison'}
          </button>
        </div>

        {pair.length < 2 ? (
          <div className="card-subtle" style={{ textAlign: 'center', padding: '26px', color: 'var(--text-secondary)' }}>
            Click <strong>&ldquo;Run RSA vs ML-KEM Comparison&rdquo;</strong> above to benchmark both algorithms
            on your message (<code className="mono">&ldquo;{message}&rdquo;</code>) side by side.
          </div>
        ) : (
          <>
            <div className="grid-3" style={{ marginBottom: '18px' }}>
              {/* Execution Time */}
              <div className="card-subtle">
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '12px', fontWeight: 600, fontSize: '13.5px' }}>
                  <Clock size={15} color="#38bdf8" /> Total Execution Time
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.totalMs}
                    maxValue={maxTime}
                    unit="ms"
                    color={
                      r.spec.kind === 'rsa'
                        ? 'linear-gradient(90deg, #f43f5e, #fb7185)'
                        : 'linear-gradient(90deg, #10b981, #06b6d4)'
                    }
                    subtext={`KeyGen ${r.metrics.keygenMs}ms`}
                  />
                ))}
              </div>

              {/* Public Key Size */}
              <div className="card-subtle">
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '12px', fontWeight: 600, fontSize: '13.5px' }}>
                  <Database size={15} color="#a78bfa" /> Public Key Size
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.metrics.publicKeyBytes}
                    maxValue={maxPubKey}
                    unit="B"
                    color={
                      r.spec.kind === 'rsa'
                        ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                        : 'linear-gradient(90deg, #8b5cf6, #3b82f6)'
                    }
                  />
                ))}
              </div>

              {/* Ciphertext / Wrapped Key Size */}
              <div className="card-subtle">
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '12px', fontWeight: 600, fontSize: '13.5px' }}>
                  <Database size={15} color="#34d399" /> KEM Ciphertext Size
                </div>
                {pair.map((r) => (
                  <MetricBar
                    key={r.algoId}
                    label={r.spec.shortName}
                    value={r.metrics.kemCiphertextBytes}
                    maxValue={maxKemCt}
                    unit="B"
                    color={
                      r.spec.kind === 'rsa'
                        ? 'linear-gradient(90deg, #f43f5e, #fb7185)'
                        : 'linear-gradient(90deg, #06b6d4, #3b82f6)'
                    }
                  />
                ))}
              </div>
            </div>

            {/* Detailed Breakdown Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '9px' }}>Algorithm</th>
                    <th style={{ padding: '9px' }}>KeyGen</th>
                    <th style={{ padding: '9px' }}>Encaps / Wrap</th>
                    <th style={{ padding: '9px' }}>Decaps / Unwrap</th>
                    <th style={{ padding: '9px' }}>AES-GCM Enc+Dec</th>
                    <th style={{ padding: '9px' }}>Public Key</th>
                    <th style={{ padding: '9px' }}>Secret Key</th>
                    <th style={{ padding: '9px' }}>KEM Ciphertext</th>
                    <th style={{ padding: '9px' }}>Quantum Safety</th>
                  </tr>
                </thead>
                <tbody>
                  {pair.map((r) => (
                    <tr key={r.algoId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '10px 9px', fontWeight: 600 }}>{r.spec.shortName}</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.keygenMs} ms</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.encapsMs} ms</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.decapsMs} ms</td>
                      <td style={{ padding: '10px 9px' }} className="mono">
                        {(r.aes.encryptMs + r.aes.decryptMs).toFixed(3)} ms
                      </td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.publicKeyBytes} B</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.secretKeyBytes} B</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.kemCiphertextBytes} B</td>
                      <td style={{ padding: '10px 9px' }}>
                        {r.spec.quantumStatus === 'quantum-safe' ? (
                          <span className="pill pill-emerald">
                            <ShieldCheck size={12} /> Safe
                          </span>
                        ) : (
                          <span className="pill pill-rose">
                            <ShieldAlert size={12} /> Broken by Shor
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Full 5-Algorithm Benchmark Suite */}
      {fullSuiteMode && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '17px' }}>
                Full 5-Algorithm Sweep (RSA-2048/3072 &amp; ML-KEM-512/768/1024)
              </h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13px' }}>
                Benchmark all classical RSA and NIST FIPS 203 ML-KEM parameter sets live on your hardware.
              </p>
            </div>
            <button
              className="btn btn-emerald"
              onClick={runAllBenchmarks}
              disabled={suiteRunning}
            >
              <Play size={15} />
              {suiteRunning ? 'Benchmarking…' : 'Run All 5 Algorithms'}
            </button>
          </div>

          {dbFeedback && (
            <div style={{ marginBottom: '12px', fontSize: '12.5px', color: '#6ee7b7' }}>
              {dbFeedback}
            </div>
          )}

          {suiteResults.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '9px' }}>Algorithm</th>
                    <th style={{ padding: '9px' }}>Standard</th>
                    <th style={{ padding: '9px' }}>Total Time</th>
                    <th style={{ padding: '9px' }}>KeyGen</th>
                    <th style={{ padding: '9px' }}>Public Key</th>
                    <th style={{ padding: '9px' }}>KEM Ciphertext</th>
                    <th style={{ padding: '9px' }}>AES Payload</th>
                    <th style={{ padding: '9px' }}>Security Category</th>
                  </tr>
                </thead>
                <tbody>
                  {suiteResults.map((r) => (
                    <tr key={r.algoId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '10px 9px', fontWeight: 600 }}>{r.spec.shortName}</td>
                      <td style={{ padding: '10px 9px', color: 'var(--text-secondary)' }}>{r.spec.standard}</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.totalMs} ms</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.keygenMs} ms</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.publicKeyBytes} B</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.metrics.kemCiphertextBytes} B</td>
                      <td style={{ padding: '10px 9px' }} className="mono">{r.aes.fullOutput.length} B</td>
                      <td style={{ padding: '10px 9px', color: 'var(--text-secondary)' }}>{r.spec.nistLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card-subtle" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
              Available profiles: {Object.values(ALGORITHMS).map((a) => a.shortName).join(' • ')}.
              Click <strong>Run All 5 Algorithms</strong> to populate live metrics.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
