import React, { useState } from 'react';
import { ArrowRight, Bot, Building2, Cpu, HeartPulse, ShieldCheck } from 'lucide-react';

const USE_CASES = [
  {
    id: 'finance',
    label: 'Banking & Finance',
    icon: Building2,
    sampleMessage: 'My personal banking information.',
    recommendedKem: 'ml-kem-768',
    recommendedLabel: 'ML-KEM-768 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-65 (FIPS 204)',
    rationale:
      'Provides NIST Category 3 quantum security (~AES-192 equiv.) with low latency for financial APIs and TLS 1.3.',
    horizon: '10–25 yrs confidentiality',
  },
  {
    id: 'healthcare',
    label: 'Healthcare & Genomics',
    icon: HeartPulse,
    sampleMessage: 'Patient ID #8492 — Genomic sequence & cardiology EHR.',
    recommendedKem: 'ml-kem-1024',
    recommendedLabel: 'ML-KEM-1024 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-87 (FIPS 204)',
    rationale:
      'Medical and genomic records cannot be rotated if harvested today. Category 5 maximizes lifetime protection.',
    horizon: '50+ yrs confidentiality',
  },
  {
    id: 'iot',
    label: 'IoT & Edge Devices',
    icon: Cpu,
    sampleMessage: 'Telemetry packet: Grid-Substation-04 voltage=230.4V',
    recommendedKem: 'ml-kem-512',
    recommendedLabel: 'ML-KEM-512 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-44 (FIPS 204)',
    rationale:
      'Smallest public key (800 B) and ciphertext (768 B) in FIPS 203, minimizing RAM and packet overhead.',
    horizon: '5–10 yrs lifespan',
  },
];

export default function PqcAdvisor({ onApplyRecommendation }) {
  const [selectedId, setSelectedId] = useState('finance');
  const active = USE_CASES.find((u) => u.id === selectedId) || USE_CASES[0];

  return (
    <div className="card">
      <div className="row-gap" style={{ marginBottom: '6px' }}>
        <span className="pill pill-violet">
          <Bot size={12} /> Security Advisor
        </span>
      </div>
      <h2 className="section-title">Domain PQC Recommendation</h2>
      <p className="section-desc" style={{ marginBottom: '16px' }}>
        Pick a domain to select the appropriate NIST FIPS 203/204 parameter set and load it into the
        demo.
      </p>

      <div className="grid-3" style={{ marginBottom: '16px' }}>
        {USE_CASES.map((uc) => {
          const Icon = uc.icon;
          const isSelected = uc.id === selectedId;
          return (
            <button
              key={uc.id}
              type="button"
              onClick={() => setSelectedId(uc.id)}
              className={`option-card ${isSelected ? 'selected-blue' : ''}`}
            >
              <div className="row-gap" style={{ marginBottom: '6px' }}>
                <Icon size={16} color={isSelected ? '#60a5fa' : '#94a3b8'} />
                <strong style={{ fontSize: '13.5px' }}>{uc.label}</strong>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{uc.horizon}</div>
            </button>
          );
        })}
      </div>

      <div className="alert alert-emerald">
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <div className="row-gap" style={{ marginBottom: '6px' }}>
              <ShieldCheck size={16} color="#34d399" />
              <strong>
                {active.recommendedLabel} + {active.symmetric}
              </strong>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--text-secondary)' }}>
              {active.rationale}
            </p>
            <div className="row-gap">
              <span className="pill pill-emerald">KEM: {active.recommendedLabel}</span>
              <span className="pill pill-cyan">AEAD: {active.symmetric}</span>
              <span className="pill pill-violet">Sig: {active.signature}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-emerald"
            onClick={() => onApplyRecommendation(active.recommendedKem, active.sampleMessage)}
          >
            Use in Demo <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
