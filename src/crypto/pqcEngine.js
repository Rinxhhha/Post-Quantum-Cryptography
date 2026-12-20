import { ml_kem512, ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem';

const HKDF_SALT = new TextEncoder().encode('Q-Shield-PQC-Demo-Salt-v1');
const HKDF_INFO = new TextEncoder().encode('Q-Shield-AES-256-GCM-Key-v1');
const HYBRID_COMBINER_INFO = new TextEncoder().encode('Q-Shield-Hybrid-ECDH-MLKEM-v1');

export const ALGORITHMS = {
  'rsa-2048': {
    id: 'rsa-2048',
    name: 'RSA-2048 (OAEP-SHA256)',
    shortName: 'RSA-2048',
    family: 'Classical Asymmetric',
    standard: 'PKCS#1 v2.2 / NIST SP 800-57',
    assumption: 'Integer Factorization',
    quantumStatus: 'vulnerable',
    nistLevel: '~112-bit classical, 0-bit PQ (no forward secrecy)',
    modulusLength: 2048,
    kind: 'rsa',
  },
  'rsa-3072': {
    id: 'rsa-3072',
    name: 'RSA-3072 (OAEP-SHA256)',
    shortName: 'RSA-3072',
    family: 'Classical Asymmetric',
    standard: 'PKCS#1 v2.2 / NIST SP 800-57',
    assumption: 'Integer Factorization',
    quantumStatus: 'vulnerable',
    nistLevel: '128-bit classical, 0-bit PQ (removed from TLS 1.3)',
    modulusLength: 3072,
    kind: 'rsa',
  },
  'ml-kem-512': {
    id: 'ml-kem-512',
    name: 'ML-KEM-512 (Kyber-512)',
    shortName: 'ML-KEM-512',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203 (Aug 2024)',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 1 (≈ AES-128)',
    impl: ml_kem512,
    kind: 'ml-kem',
  },
  'ml-kem-768': {
    id: 'ml-kem-768',
    name: 'ML-KEM-768 (Kyber-768)',
    shortName: 'ML-KEM-768',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203 (Aug 2024)',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 3 (≈ AES-192)',
    impl: ml_kem768,
    kind: 'ml-kem',
  },
  'ml-kem-1024': {
    id: 'ml-kem-1024',
    name: 'ML-KEM-1024 (Kyber-1024)',
    shortName: 'ML-KEM-1024',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203 / CNSA 2.0',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 5 (≈ AES-256)',
    impl: ml_kem1024,
    kind: 'ml-kem',
  },
  'hybrid-ecdh-mlkem768': {
    id: 'hybrid-ecdh-mlkem768',
    name: 'Hybrid (ECDH P-256 + ML-KEM-768)',
    shortName: 'Hybrid ML-KEM-768',
    family: 'Hybrid Classical + PQC',
    standard: 'NIST IR 8547 Migration Path',
    assumption: 'ECDLP + Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'Dual Security (ECDH Forward Secrecy + Cat. 3 PQ)',
    impl: ml_kem768,
    kind: 'hybrid',
  },
};

export function toHex(bytes, maxBytes = null) {
  if (!bytes) return '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const slice = maxBytes && arr.length > maxBytes ? arr.subarray(0, maxBytes) : arr;
  const hex = Array.from(slice, (b) => b.toString(16).padStart(2, '0')).join('');
  return maxBytes && arr.length > maxBytes ? `${hex}… (+${arr.length - maxBytes} B)` : hex;
}

export function bytesEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function concatBytes(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function assertCryptoContext() {
  if (
    typeof window === 'undefined' ||
    !window.crypto?.subtle ||
    !window.crypto?.getRandomValues
  ) {
    throw new Error(
      'Web Crypto API requires a secure browser context (localhost or HTTPS).'
    );
  }
  return window.crypto;
}

async function combineHybridSecrets(subtle, ecdhBytes, mlkemBytes) {
  const ikm = concatBytes(ecdhBytes, mlkemBytes);
  const baseKey = await subtle.importKey('raw', ikm, { name: 'HKDF' }, false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: HKDF_SALT,
      info: HYBRID_COMBINER_INFO,
    },
    baseKey,
    256
  );
  return new Uint8Array(bits);
}

/**
 * Derives a domain-separated 128-bit or 256-bit AES-GCM CryptoKey from a KEM shared secret
 * using HKDF-SHA-256.
 */
async function deriveAesGcmKey(subtle, sharedSecret, usage, aesBits = 256) {
  if (!sharedSecret || sharedSecret.length === 0) {
    throw new Error('Shared secret is empty; cannot derive AES-GCM key.');
  }
  const bitLen = aesBits === 128 ? 128 : 256;
  const baseKey = await subtle.importKey(
    'raw',
    sharedSecret,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: HKDF_SALT,
      info: HKDF_INFO,
    },
    baseKey,
    { name: 'AES-GCM', length: bitLen },
    false,
    [usage]
  );
}

/**
 * Establishes a 256-bit shared secret between Bob (key holder) and Alice (initiator)
 * using RSA-OAEP key transport, NIST FIPS 203 ML-KEM, or Hybrid ECDH P-256 + ML-KEM-768.
 */
export async function runKeyEstablishment(algoId) {
  const spec = ALGORITHMS[algoId];
  if (!spec) throw new Error(`Unknown algorithm: ${algoId}`);

  if (spec.kind === 'rsa') {
    const cryptoApi = assertCryptoContext();
    const subtle = cryptoApi.subtle;

    const t0 = performance.now();
    const keyPair = await subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: spec.modulusLength,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['encrypt', 'decrypt']
    );
    const t1 = performance.now();

    const [spkiBuf, pkcs8Buf] = await Promise.all([
      subtle.exportKey('spki', keyPair.publicKey),
      subtle.exportKey('pkcs8', keyPair.privateKey),
    ]);
    const publicKeyBytes = new Uint8Array(spkiBuf);
    const secretKeyBytes = new Uint8Array(pkcs8Buf);

    // Alice generates a fresh 256-bit secret and wraps it with Bob's RSA public key
    const t2 = performance.now();
    const aliceSecret = cryptoApi.getRandomValues(new Uint8Array(32));
    const wrappedBuf = await subtle.encrypt(
      { name: 'RSA-OAEP' },
      keyPair.publicKey,
      aliceSecret
    );
    const cipherText = new Uint8Array(wrappedBuf);
    const t3 = performance.now();

    // Bob unwraps the 256-bit secret with his RSA private key
    const t4 = performance.now();
    const unwrappedBuf = await subtle.decrypt(
      { name: 'RSA-OAEP' },
      keyPair.privateKey,
      cipherText
    );
    const bobSecret = new Uint8Array(unwrappedBuf);
    const t5 = performance.now();

    return {
      algoId,
      spec,
      publicKey: publicKeyBytes,
      secretKey: secretKeyBytes,
      cipherText,
      aliceSecret,
      bobSecret,
      secretsMatch: bytesEqual(aliceSecret, bobSecret),
      metrics: {
        keygenMs: +(t1 - t0).toFixed(3),
        encapsMs: +(t3 - t2).toFixed(3),
        decapsMs: +(t5 - t4).toFixed(3),
        totalKemMs: +(t1 - t0 + (t3 - t2) + (t5 - t4)).toFixed(3),
        publicKeyBytes: publicKeyBytes.length,
        secretKeyBytes: secretKeyBytes.length,
        kemCiphertextBytes: cipherText.length,
        sharedSecretBytes: aliceSecret.length,
      },
    };
  }

  if (spec.kind === 'hybrid') {
    const cryptoApi = assertCryptoContext();
    const subtle = cryptoApi.subtle;
    const kem = spec.impl;

    // 1. Bob generates ECDH P-256 + ML-KEM-768 keypairs
    const t0 = performance.now();
    const bobEcdh = await subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    const { publicKey: kemPub, secretKey: kemSec } = kem.keygen();
    const t1 = performance.now();

    const [bobEcdhPubRaw, bobEcdhSecPkcs8] = await Promise.all([
      subtle.exportKey('raw', bobEcdh.publicKey),
      subtle.exportKey('pkcs8', bobEcdh.privateKey),
    ]);
    const bobEcdhPubBytes = new Uint8Array(bobEcdhPubRaw);
    const bobEcdhSecBytes = new Uint8Array(bobEcdhSecPkcs8);

    // 2. Alice generates ephemeral ECDH P-256 key, encapsulates ML-KEM-768, and combines secrets
    const t2 = performance.now();
    const aliceEcdh = await subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    const aliceEcdhPubRaw = await subtle.exportKey('raw', aliceEcdh.publicKey);
    const aliceEcdhPubBytes = new Uint8Array(aliceEcdhPubRaw);
    const aliceEcdhBits = await subtle.deriveBits(
      { name: 'ECDH', public: bobEcdh.publicKey },
      aliceEcdh.privateKey,
      256
    );
    const { cipherText: kemCt, sharedSecret: aliceKemSecret } = kem.encapsulate(kemPub);
    const aliceSecret = await combineHybridSecrets(
      subtle,
      new Uint8Array(aliceEcdhBits),
      aliceKemSecret
    );
    const t3 = performance.now();

    // 3. Bob derives ECDH secret from Alice's ephemeral pubkey, decapsulates ML-KEM, and combines
    const t4 = performance.now();
    const importedAliceEcdhPub = await subtle.importKey(
      'raw',
      aliceEcdhPubBytes,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );
    const bobEcdhBits = await subtle.deriveBits(
      { name: 'ECDH', public: importedAliceEcdhPub },
      bobEcdh.privateKey,
      256
    );
    const bobKemSecret = kem.decapsulate(kemCt, kemSec);
    const bobSecret = await combineHybridSecrets(
      subtle,
      new Uint8Array(bobEcdhBits),
      bobKemSecret
    );
    const t5 = performance.now();

    const publicKey = concatBytes(bobEcdhPubBytes, kemPub);
    const secretKey = concatBytes(bobEcdhSecBytes, kemSec);
    const cipherText = concatBytes(aliceEcdhPubBytes, kemCt);

    return {
      algoId,
      spec,
      publicKey,
      secretKey,
      cipherText,
      aliceSecret,
      bobSecret,
      secretsMatch: bytesEqual(aliceSecret, bobSecret),
      hybridBreakdown: {
        ecdhPubBytes: bobEcdhPubBytes.length,
        mlkemPubBytes: kemPub.length,
        ecdhShareBytes: aliceEcdhPubBytes.length,
        mlkemCtBytes: kemCt.length,
      },
      metrics: {
        keygenMs: +(t1 - t0).toFixed(3),
        encapsMs: +(t3 - t2).toFixed(3),
        decapsMs: +(t5 - t4).toFixed(3),
        totalKemMs: +(t1 - t0 + (t3 - t2) + (t5 - t4)).toFixed(3),
        publicKeyBytes: publicKey.length,
        secretKeyBytes: secretKey.length,
        kemCiphertextBytes: cipherText.length,
        sharedSecretBytes: aliceSecret.length,
      },
    };
  }

  // ML-KEM (FIPS 203)
  assertCryptoContext();
  const kem = spec.impl;

  const t0 = performance.now();
  const { publicKey, secretKey } = kem.keygen();
  const t1 = performance.now();

  const t2 = performance.now();
  const { cipherText, sharedSecret: aliceSecret } = kem.encapsulate(publicKey);
  const t3 = performance.now();

  const t4 = performance.now();
  const bobSecret = kem.decapsulate(cipherText, secretKey);
  const t5 = performance.now();

  return {
    algoId,
    spec,
    publicKey,
    secretKey,
    cipherText,
    aliceSecret,
    bobSecret,
    secretsMatch: bytesEqual(aliceSecret, bobSecret),
    metrics: {
      keygenMs: +(t1 - t0).toFixed(3),
      encapsMs: +(t3 - t2).toFixed(3),
      decapsMs: +(t5 - t4).toFixed(3),
      totalKemMs: +(t1 - t0 + (t3 - t2) + (t5 - t4)).toFixed(3),
      publicKeyBytes: publicKey.length,
      secretKeyBytes: secretKey.length,
      kemCiphertextBytes: cipherText.length,
      sharedSecretBytes: aliceSecret.length,
    },
  };
}

/**
 * Encrypts a UTF-8 message using AES-GCM (128 or 256-bit) with an HKDF-SHA-256 key
 * derived from the established 256-bit shared secret and optional Associated Data (AAD).
 */
export async function encryptWithAesGcm(
  message,
  aliceSecret,
  bobSecret,
  { aadText = '', aesBits = 256 } = {}
) {
  const cryptoApi = assertCryptoContext();
  const subtle = cryptoApi.subtle;
  const safeMessage = typeof message === 'string' ? message : String(message ?? '');
  const safeAad = typeof aadText === 'string' ? aadText.trim() : '';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const plaintextBytes = encoder.encode(safeMessage);
  const aadBytes = safeAad ? encoder.encode(safeAad) : null;
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));

  const bitLen = aesBits === 128 ? 128 : 256;
  const aliceAesKey = await deriveAesGcmKey(subtle, aliceSecret, 'encrypt', bitLen);

  const encParams = aadBytes
    ? { name: 'AES-GCM', iv, additionalData: aadBytes, tagLength: 128 }
    : { name: 'AES-GCM', iv, tagLength: 128 };

  const t0 = performance.now();
  const encryptedBuf = await subtle.encrypt(encParams, aliceAesKey, plaintextBytes);
  const t1 = performance.now();

  const fullOutput = new Uint8Array(encryptedBuf);
  const ciphertextOnly = fullOutput.subarray(0, fullOutput.length - 16);
  const authTag = fullOutput.subarray(fullOutput.length - 16);

  const bobAesKey = await deriveAesGcmKey(subtle, bobSecret, 'decrypt', bitLen);

  const t2 = performance.now();
  const decryptedBuf = await subtle.decrypt(encParams, bobAesKey, fullOutput);
  const t3 = performance.now();

  const decryptedText = decoder.decode(decryptedBuf);

  return {
    plaintextBytes,
    aadText: safeAad,
    aadBytes,
    aesBits: bitLen,
    iv,
    fullOutput,
    ciphertextOnly,
    authTag,
    decryptedText,
    verified: decryptedText === safeMessage,
    kdf: 'HKDF-SHA-256',
    encryptMs: +(t1 - t0).toFixed(3),
    decryptMs: +(t3 - t2).toFixed(3),
  };
}

/**
 * Attempts AES-GCM decryption against either a 1-byte tampered ciphertext or tampered AAD
 * to verify authenticated integrity protection.
 */
export async function testTamperedAesGcm(
  fullOutput,
  iv,
  bobSecret,
  { aadText = '', aesBits = 256, mode = 'ciphertext' } = {}
) {
  if (!fullOutput || fullOutput.length === 0) {
    throw new Error('No ciphertext available to tamper with.');
  }
  const { subtle } = assertCryptoContext();
  const encoder = new TextEncoder();
  const bitLen = aesBits === 128 ? 128 : 256;
  const bobAesKey = await deriveAesGcmKey(subtle, bobSecret, 'decrypt', bitLen);

  const tamperedCipher = new Uint8Array(fullOutput);
  let aadBytes = aadText ? encoder.encode(aadText) : null;

  if (mode === 'aad') {
    const modifiedAad = `${aadText || 'header'} [TAMPERED]`;
    aadBytes = encoder.encode(modifiedAad);
  } else {
    tamperedCipher[0] = tamperedCipher[0] ^ 0xff;
  }

  const decParams = aadBytes
    ? { name: 'AES-GCM', iv, additionalData: aadBytes, tagLength: 128 }
    : { name: 'AES-GCM', iv, tagLength: 128 };

  try {
    await subtle.decrypt(decParams, bobAesKey, tamperedCipher);
    return { rejected: false, mode };
  } catch (err) {
    return {
      rejected: true,
      mode,
      error: err?.name || 'OperationError',
      tamperedHex: toHex(tamperedCipher, 32),
    };
  }
}

/**
 * Runs a complete workflow (key establishment + HKDF + AES-GCM)
 * for a given algorithm, message, and optional AAD / AES key length.
 */
export async function runFullPipeline(algoId, message, options = {}) {
  const kemResult = await runKeyEstablishment(algoId);
  const aesResult = await encryptWithAesGcm(
    message,
    kemResult.aliceSecret,
    kemResult.bobSecret,
    options
  );
  return {
    ...kemResult,
    aes: aesResult,
    totalMs: +(
      kemResult.metrics.totalKemMs +
      aesResult.encryptMs +
      aesResult.decryptMs
    ).toFixed(3),
  };
}
