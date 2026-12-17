import { ml_kem512, ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem';

const HKDF_SALT = new TextEncoder().encode('Q-Shield-PQC-Demo-Salt-v1');
const HKDF_INFO = new TextEncoder().encode('Q-Shield-AES-256-GCM-Key-v1');

export const ALGORITHMS = {
  'rsa-2048': {
    id: 'rsa-2048',
    name: 'RSA-2048 (OAEP-SHA256)',
    shortName: 'RSA-2048',
    family: 'Classical Asymmetric',
    standard: 'PKCS#1 v2.2 / RFC 8017',
    assumption: 'Integer Factorization',
    quantumStatus: 'vulnerable',
    nistLevel: '~112-bit classical, 0-bit PQ',
    modulusLength: 2048,
    kind: 'rsa',
  },
  'rsa-3072': {
    id: 'rsa-3072',
    name: 'RSA-3072 (OAEP-SHA256)',
    shortName: 'RSA-3072',
    family: 'Classical Asymmetric',
    standard: 'PKCS#1 v2.2 / RFC 8017',
    assumption: 'Integer Factorization',
    quantumStatus: 'vulnerable',
    nistLevel: '128-bit classical, 0-bit PQ',
    modulusLength: 3072,
    kind: 'rsa',
  },
  'ml-kem-512': {
    id: 'ml-kem-512',
    name: 'ML-KEM-512 (Kyber-512)',
    shortName: 'ML-KEM-512',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 1 (AES-128 equiv.)',
    impl: ml_kem512,
    kind: 'ml-kem',
  },
  'ml-kem-768': {
    id: 'ml-kem-768',
    name: 'ML-KEM-768 (Kyber-768)',
    shortName: 'ML-KEM-768',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 3 (AES-192 equiv.)',
    impl: ml_kem768,
    kind: 'ml-kem',
  },
  'ml-kem-1024': {
    id: 'ml-kem-1024',
    name: 'ML-KEM-1024 (Kyber-1024)',
    shortName: 'ML-KEM-1024',
    family: 'Post-Quantum Lattice',
    standard: 'NIST FIPS 203',
    assumption: 'Module-LWE',
    quantumStatus: 'quantum-safe',
    nistLevel: 'NIST Cat. 5 (AES-256 equiv.)',
    impl: ml_kem1024,
    kind: 'ml-kem',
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

/**
 * Derives a domain-separated 256-bit AES-GCM CryptoKey from a KEM shared secret
 * using HKDF-SHA-256.
 */
async function deriveAesGcmKey(subtle, sharedSecret, usage) {
  if (!sharedSecret || sharedSecret.length === 0) {
    throw new Error('Shared secret is empty; cannot derive AES-256-GCM key.');
  }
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
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]
  );
}

/**
 * Establishes a 256-bit shared secret between Bob (key holder) and Alice (initiator)
 * using either RSA-OAEP key transport or NIST FIPS 203 ML-KEM key encapsulation.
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
 * Encrypts a UTF-8 message using AES-256-GCM with an HKDF-SHA-256 key
 * derived from the established 256-bit shared secret.
 */
export async function encryptWithAesGcm(message, aliceSecret, bobSecret) {
  const cryptoApi = assertCryptoContext();
  const subtle = cryptoApi.subtle;
  const safeMessage = typeof message === 'string' ? message : String(message ?? '');
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const plaintextBytes = encoder.encode(safeMessage);
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));

  const aliceAesKey = await deriveAesGcmKey(subtle, aliceSecret, 'encrypt');

  const t0 = performance.now();
  const encryptedBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    aliceAesKey,
    plaintextBytes
  );
  const t1 = performance.now();

  const fullOutput = new Uint8Array(encryptedBuf);
  const ciphertextOnly = fullOutput.subarray(0, fullOutput.length - 16);
  const authTag = fullOutput.subarray(fullOutput.length - 16);

  const bobAesKey = await deriveAesGcmKey(subtle, bobSecret, 'decrypt');

  const t2 = performance.now();
  const decryptedBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    bobAesKey,
    fullOutput
  );
  const t3 = performance.now();

  const decryptedText = decoder.decode(decryptedBuf);

  return {
    plaintextBytes,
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
 * Attempts AES-GCM decryption against a 1-byte tampered ciphertext to verify
 * authenticated integrity protection.
 */
export async function testTamperedAesGcm(fullOutput, iv, bobSecret) {
  if (!fullOutput || fullOutput.length === 0) {
    throw new Error('No ciphertext available to tamper with.');
  }
  const { subtle } = assertCryptoContext();
  const tampered = new Uint8Array(fullOutput);
  tampered[0] = tampered[0] ^ 0xff;

  const bobAesKey = await deriveAesGcmKey(subtle, bobSecret, 'decrypt');

  try {
    await subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      bobAesKey,
      tampered
    );
    return { rejected: false };
  } catch (err) {
    return {
      rejected: true,
      error: err?.name || 'OperationError',
      tamperedHex: toHex(tampered, 32),
    };
  }
}

/**
 * Runs a complete workflow (key establishment + HKDF + AES-256-GCM)
 * for a given algorithm and message.
 */
export async function runFullPipeline(algoId, message) {
  const kemResult = await runKeyEstablishment(algoId);
  const aesResult = await encryptWithAesGcm(
    message,
    kemResult.aliceSecret,
    kemResult.bobSecret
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
