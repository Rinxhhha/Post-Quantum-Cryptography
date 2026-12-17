import React, { useState } from 'react';
import { ArrowRight, Bot, Building2, HeartPulse, Cpu, ShieldCheck } from 'lucide-react';

const USE_CASES = [
  {
    id: 'finance',
    label: 'Banking & Financial Services',
    icon: Building2,
    sampleMessage: 'My personal banking information.',
    recommendedKem: 'ml-kem-768',
    recommendedLabel: 'ML-KEM-768 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-65 (FIPS 204)',
    rationale:
      'Financial credentials, account ledgers, and wire authorizations require NIST Category 3 quantum security (~AES-192 equiv.) with low latency for TLS 1.3 / API handshakes.',
    horizon: '10–25 years confidentiality',
  },
  {
    id: 'healthcare',
    label: 'Healthcare & Genomic Records',
    icon: HeartPulse,
    sampleMessage: 'Patient ID #8492 — Genomic sequence & cardiology EHR.',
    recommendedKem: 'ml-kem-1024',
    recommendedLabel: 'ML-KEM-1024 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-87 (FIPS 204)',
    rationale:
      'Medical & genomic data cannot be rotated if compromised later. NIST Category 5 (ML-KEM-1024) protects against "Harvest Now, Decrypt Later" across a patient’s lifetime.',
    horizon: '50+ years lifetime confidentiality',
  },
  {
    id: 'iot',
    label: 'IoT & Constrained Edge Devices',
    icon: Cpu,
    sampleMessage: 'Telemetry packet: Grid-Substation-04 voltage=230.4V',
    recommendedKem: 'ml-kem-512',
    recommendedLabel: 'ML-KEM-512 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-44 (FIPS 204)',
    rationale:
      'ML-KEM-512 offers the smallest public key (800 B) and ciphertext (768 B) in the FIPS 203 family, minimizing bandwidth and RAM on embedded hardware.',
    horizon: '5–10 years operational lifespan',
  },
];

export default function PqcAdvisor({ onApplyRecommendation }) {
  const [selectedId, setSelectedId] = useState('finance');
  const active = USE_CASES.find((u) => u.id === selectedId) || USE_CASES[0];

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
        <span className="pill pill-violet">
          <Bot size={14} /> Post-Quantum Security Advisor
        </span>
      </div>
      <h2 style={{ margin: '4px 0 6px', fontSize: '20px' }}>
        Choose Your Domain for Automated PQC Algorithm Guidance
      </h2>
      <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '13.5px' }}>
        Select a real-world use case to see the recommended NIST FIPS 203 / 204 suite and launch
        it directly in the 6-step interactive demo.
      </p>

      <div className="grid-3" style={{ marginBottom: '18px' }}>
        {USE_CASES.map((uc) => {
          const Icon = uc.icon;
          const isSelected = uc.id === selectedId;
          return (
            <button
              key={uc.id}
              onClick={() => setSelectedId(uc.id)}
              className="card-subtle"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: isSelected ? 'rgba(139, 92, 246, 0.7)' : 'var(--border-subtle)',
                background: isSelected ? 'rgba(139, 92, 246, 0.12)' : 'var(--bg-surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '8px' }}>
                <Icon size={18} color={isSelected ? '#c4b5fd' : '#94a3b8'} />
                <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>
                  {uc.label}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{uc.horizon}</div>
            </button>
          );
        })}
      </div>

      <div
        className="card-subtle"
        style={{
          borderColor: 'rgba(16, 185, 129, 0.35)',
          background: 'rgba(16, 185, 129, 0.06)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div style={{ flex: 1, minWidth: '260px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <ShieldCheck size={18} color="#34d399" />
              <span style={{ fontWeight: 700, fontSize: '15px', color: '#6ee7b7' }}>
                Recommended Stack: {active.recommendedLabel} + {active.symmetric}
              </span>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {active.rationale}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <span className="pill pill-emerald">KEM: {active.recommendedLabel}</span>
              <span className="pill pill-cyan">Cipher: {active.symmetric}</span>
              <span className="pill pill-violet">Auth: {active.signature}</span>
            </div>
          </div>

          <button
            className="btn btn-emerald"
            onClick={() => onApplyRecommendation(active.recommendedKem, active.sampleMessage)}
          >
            Load into 6-Step Demo <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
