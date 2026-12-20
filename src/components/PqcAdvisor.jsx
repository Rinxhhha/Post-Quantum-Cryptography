import React, { useState } from 'react';
import { Anchor, ArrowRight, Bot, Building2, Cpu, HeartPulse, Layers, Shield, ShieldCheck } from 'lucide-react';

const USE_CASES = [
  {
    id: 'hybrid',
    label: 'Production TLS / Migration (Hybrid)',
    icon: Layers,
    sampleMessage: 'My personal banking information.',
    aad: 'tls13-hybrid-session;pfs=true',
    recommendedKem: 'hybrid-ecdh-mlkem768',
    recommendedLabel: 'Hybrid ECDH P-256 + ML-KEM-768',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-65 (FIPS 204)',
    rationale:
      'Recommended transition path (NIST IR 8547): combines classical ECDH forward secrecy with ML-KEM-768 lattice resistance, matching modern browsers and CDNs.',
    horizon: '2030–2035 migration path',
  },
  {
    id: 'finance',
    label: 'Banking & Finance',
    icon: Building2,
    sampleMessage: 'My personal banking information.',
    aad: 'acct-ledger;classification=confidential',
    recommendedKem: 'ml-kem-768',
    recommendedLabel: 'ML-KEM-768 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-65 (FIPS 204)',
    rationale:
      'NIST default parameter set (Category 3 ≈ AES-192) providing a large security margin at reasonable CPU cost for banking APIs.',
    horizon: '10–25 yrs confidentiality',
  },
  {
    id: 'maritime',
    label: 'Maritime & Critical Infrastructure',
    icon: Anchor,
    sampleMessage: 'VESSEL TELEMETRY: AIS-992140 · Port Manifest & Nav Key',
    aad: 'maritime-ot;satcom-link=v2',
    recommendedKem: 'ml-kem-768',
    recommendedLabel: 'ML-KEM-768 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-65 (FIPS 204)',
    rationale:
      'Designed for maritime cybersecurity awareness and operational satcom links where long vessel lifecycles require quantum-safe key exchange before 2030.',
    horizon: '15–30 yrs operational lifecycle',
  },
  {
    id: 'cnsa',
    label: 'National Security (CNSA 2.0)',
    icon: Shield,
    sampleMessage: 'CLASSIFIED DISPATCH: CNSA 2.0 Category-5 Session',
    aad: 'cnsa2.0;level=cat5',
    recommendedKem: 'ml-kem-1024',
    recommendedLabel: 'ML-KEM-1024 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-87 / SLH-DSA',
    rationale:
      'NSA CNSA 2.0 requires ML-KEM-1024 (Category 5 ≈ AES-256) and AES-256-GCM for national security systems.',
    horizon: '50+ yrs national security',
  },
  {
    id: 'healthcare',
    label: 'Healthcare & Genomics',
    icon: HeartPulse,
    sampleMessage: 'Patient ID #8492 — Genomic sequence & cardiology EHR.',
    aad: 'ehr-record;hipaa=true',
    recommendedKem: 'ml-kem-1024',
    recommendedLabel: 'ML-KEM-1024 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-87 (FIPS 204)',
    rationale:
      'Medical and genomic records cannot be rotated if harvested today. Category 5 maximizes lifetime protection against Harvest Now, Decrypt Later.',
    horizon: '50+ yrs confidentiality',
  },
  {
    id: 'iot',
    label: 'IoT & Constrained Edge',
    icon: Cpu,
    sampleMessage: 'Telemetry packet: Grid-Substation-04 voltage=230.4V',
    aad: 'edge-node=04',
    recommendedKem: 'ml-kem-512',
    recommendedLabel: 'ML-KEM-512 (FIPS 203)',
    symmetric: 'AES-256-GCM',
    signature: 'ML-DSA-44 (FIPS 204)',
    rationale:
      'Smallest public key (800 B) and ciphertext (768 B) in FIPS 203 (Category 1 ≈ AES-128), minimizing RAM and packet overhead.',
    horizon: '5–10 yrs lifespan',
  },
];

export default function PqcAdvisor({ onApplyRecommendation }) {
  const [selectedId, setSelectedId] = useState('hybrid');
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
        Aligned with NIST FIPS 203, NIST IR 8547, and NSA CNSA 2.0 guidance. Pick a domain to load
        its recommended KEM, payload, and AAD directly into the demo.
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
            onClick={() =>
              onApplyRecommendation(active.recommendedKem, active.sampleMessage, active.aad)
            }
          >
            Use in Demo <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
