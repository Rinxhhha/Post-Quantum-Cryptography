export const FIPS_203_TABLE = [
  {
    parameterSet: 'ML-KEM-512',
    nistCategory: '1 (≈ AES-128)',
    publicKeyBytes: 800,
    privateKeyBytes: 1632,
    ciphertextBytes: 768,
    sharedSecretBytes: 32,
    notes: 'Lightweight / IoT constrained links',
  },
  {
    parameterSet: 'ML-KEM-768',
    nistCategory: '3 (≈ AES-192)',
    publicKeyBytes: 1184,
    privateKeyBytes: 2400,
    ciphertextBytes: 1088,
    sharedSecretBytes: 32,
    notes: 'NIST recommended default parameter set',
  },
  {
    parameterSet: 'ML-KEM-1024',
    nistCategory: '5 (≈ AES-256)',
    publicKeyBytes: 1568,
    privateKeyBytes: 3168,
    ciphertextBytes: 1568,
    sharedSecretBytes: 32,
    notes: 'Required by NSA CNSA 2.0 for national security',
  },
];

export const EQUIV_SIZE_TABLE = [
  {
    metric: 'Public / Encapsulation key',
    rsa3072: '~384 bytes (modulus)',
    mlkem768: '1,184 bytes',
    notes: 'ML-KEM larger',
  },
  {
    metric: 'Private / Decapsulation key',
    rsa3072: '~1,536 bytes (approx.)',
    mlkem768: '2,400 bytes',
    notes: 'Expanded form',
  },
  {
    metric: 'Ciphertext (key establishment)',
    rsa3072: '384 bytes',
    mlkem768: '1,088 bytes',
    notes: 'Always full size',
  },
  {
    metric: 'Shared secret',
    rsa3072: '32 bytes (chosen)',
    mlkem768: '32 bytes (fixed)',
    notes: 'Identical output',
  },
  {
    metric: 'AES-GCM ciphertext + tag',
    rsa3072: 'msg length + 16 B',
    mlkem768: 'msg length + 16 B',
    notes: 'Identical',
  },
];

export const HARDWARE_PERF_TABLE = [
  {
    operation: 'Key generation',
    mlkem768: '~50–80 µs',
    rsa2048: '~5–50 ms',
    relative: 'ML-KEM much faster',
  },
  {
    operation: 'Encapsulation / Encrypt',
    mlkem768: '~70–100 µs',
    rsa2048: '~0.02–0.1 ms',
    relative: 'Comparable or faster',
  },
  {
    operation: 'Decapsulation / Decrypt',
    mlkem768: '~80–120 µs',
    rsa2048: '~1–5 ms',
    relative: 'ML-KEM ~10–50× faster',
  },
];

export const QUANTUM_THREAT_MATRIX = [
  {
    scheme: 'RSA key transport / signatures',
    assumption: 'Integer Factorization (N = p × q)',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Shor – complete break',
    status: 'vulnerable',
    mitigation: 'ML-KEM (key establishment); ML-DSA or SLH-DSA (signatures)',
  },
  {
    scheme: 'Finite-field Diffie–Hellman',
    assumption: 'Discrete Logarithm (GF(p))',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Shor – complete break',
    status: 'vulnerable',
    mitigation: 'Hybrid ECDH + ML-KEM or pure ML-KEM',
  },
  {
    scheme: 'ECDH / X25519 / ECDSA / EdDSA',
    assumption: 'Elliptic Curve Discrete Log',
    quantumAlgo: "Shor's Algorithm",
    impact: 'Shor – complete break',
    status: 'vulnerable',
    mitigation: 'Hybrid X25519 + ML-KEM or pure ML-KEM',
  },
  {
    scheme: 'ML-KEM-768 / 1024 (FIPS 203)',
    assumption: 'Module-LWE (Polynomial Ring)',
    quantumAlgo: 'No efficient attack known',
    impact: 'Quantum-Safe',
    status: 'safe',
    mitigation: 'NIST FIPS 203 standard (Aug 13, 2024)',
  },
  {
    scheme: 'AES-GCM (128 / 256)',
    assumption: 'Symmetric Block Cipher',
    quantumAlgo: "Grover's Search (quadratic)",
    impact: 'Grover – quadratic only',
    status: 'caution-safe',
    mitigation: 'Continue using; prefer AES-256 (~128-bit PQ) for long-lived data',
  },
  {
    scheme: 'SHA-256 / SHA-3',
    assumption: 'Cryptographic Hash Function',
    quantumAlgo: "Grover's Search (quadratic)",
    impact: 'Grover – quadratic only',
    status: 'caution-safe',
    mitigation: 'Continue using',
  },
];

export const RESEARCH_REFERENCES = [
  {
    id: '[1]',
    title: 'NIST FIPS 203',
    detail: 'Module-Lattice-Based Key-Encapsulation Mechanism Standard, August 13, 2024.',
  },
  {
    id: '[2]',
    title: 'NIST IR 8547',
    detail: 'Transition to Post-Quantum Cryptography Standards (deprecates classical public-key algorithms after 2030; disallows after 2035 for many government uses).',
  },
  {
    id: '[3]',
    title: 'NIST SP 800-57 Part 1',
    detail: 'Recommendation for Key Management (maps RSA-2048 to ~112-bit classical and RSA-3072 to 128-bit classical security).',
  },
  {
    id: '[4]',
    title: 'CRYSTALS-Kyber',
    detail: 'Submission to the NIST Post-Quantum Cryptography Standardization Process (ML-KEM is derived from Kyber but not byte-compatible with earlier drafts).',
  },
  {
    id: '[5]',
    title: 'Shor, P. W. (1994)',
    detail: 'Algorithms for quantum computation: discrete logarithms and factoring.',
  },
  {
    id: '[6]',
    title: 'Grover, L. K. (1996)',
    detail: 'A fast quantum mechanical algorithm for database search.',
  },
  {
    id: '[7]',
    title: 'Open Quantum Safe (liboqs)',
    detail: 'Reference implementations and benchmarks for post-quantum algorithms.',
  },
];
