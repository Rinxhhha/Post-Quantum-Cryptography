import { createClient } from '@supabase/supabase-js';
import { toHex } from '../crypto/pqcEngine';

const STORAGE_KEY = 'qshield_supabase_profiles_v2';

export const ACCOUNT_IDS = ['primary', 'secondary'];

export const ACCOUNT_META = {
  primary: {
    id: 'primary',
    label: 'Primary DB',
    envUrl: import.meta.env.VITE_SUPABASE_PRIMARY_URL || '',
    envKey: import.meta.env.VITE_SUPABASE_PRIMARY_KEY || '',
  },
  secondary: {
    id: 'secondary',
    label: 'Secondary DB',
    envUrl: import.meta.env.VITE_SUPABASE_SECONDARY_URL || '',
    envKey: import.meta.env.VITE_SUPABASE_SECONDARY_KEY || '',
  },
};

function loadStoredOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredOverrides(all) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function isValidSupabaseUrl(url) {
  if (!url || url.includes('YOUR_')) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

export function getProfileConfig(accountId) {
  const meta = ACCOUNT_META[accountId] || ACCOUNT_META.primary;
  const overrides = loadStoredOverrides()[accountId] || {};
  const hasOverride = Boolean(overrides.url || overrides.key);
  const url = (overrides.url ?? meta.envUrl ?? '').trim();
  const key = (overrides.key ?? meta.envKey ?? '').trim();
  const isUrlValid = isValidSupabaseUrl(url);
  const isKeyValid = key.length > 10 && !key.includes('YOUR_');
  return {
    ...meta,
    url,
    key,
    hasOverride,
    configured: isUrlValid && isKeyValid,
    hasKeyOnly: !isUrlValid && isKeyValid,
  };
}

export function saveProfileConfig(accountId, { url, key }) {
  const all = loadStoredOverrides();
  all[accountId] = {
    url: (url || '').trim(),
    key: (key || '').trim(),
  };
  saveStoredOverrides(all);
}

export function clearProfileOverride(accountId) {
  const all = loadStoredOverrides();
  delete all[accountId];
  saveStoredOverrides(all);
}

const clientCache = new Map();

export function getSupabaseClient(accountId) {
  const cfg = getProfileConfig(accountId);
  if (!cfg.configured) return null;
  const cacheKey = `${cfg.url}::${cfg.key}`;
  if (!clientCache.has(cacheKey)) {
    clientCache.set(
      cacheKey,
      createClient(cfg.url, cfg.key, {
        auth: { persistSession: false },
      })
    );
  }
  return clientCache.get(cacheKey);
}

export async function testSupabaseConnection(accountId) {
  const cfg = getProfileConfig(accountId);
  if (!cfg.configured) {
    return {
      ok: false,
      needsUrl: cfg.hasKeyOnly,
      message: cfg.hasKeyOnly
        ? `Key loaded for ${cfg.label}, but a valid https:// Project URL is missing.`
        : `Configure Project URL and Publishable Key for ${cfg.label}.`,
    };
  }
  const client = getSupabaseClient(accountId);
  const [sessionsCheck, benchmarksCheck] = await Promise.all([
    client.from('pqc_sessions').select('id').limit(1),
    client.from('pqc_benchmarks').select('id').limit(1),
  ]);
  const error = sessionsCheck.error || benchmarksCheck.error;
  if (error) {
    return {
      ok: false,
      message: error.message,
      hint:
        error.code === '42P01' || error.message?.includes('does not exist')
          ? 'Run supabase/migrations/001_pqc_schema.sql in your Supabase SQL Editor first.'
          : undefined,
    };
  }
  return { ok: true, message: `Connected to ${cfg.label}` };
}

export async function savePqcSession(accountId, fullResult, message) {
  const client = getSupabaseClient(accountId);
  if (!client) {
    throw new Error('Supabase Project URL and Publishable Key must be configured first.');
  }
  const msgBytes = new TextEncoder().encode(message || '').length;
  const payload = {
    account_label: accountId,
    algorithm_id: fullResult.algoId,
    algorithm_name: fullResult.spec.name,
    quantum_status: fullResult.spec.quantumStatus,
    message_length_bytes: msgBytes,
    public_key_bytes: fullResult.metrics.publicKeyBytes,
    secret_key_bytes: fullResult.metrics.secretKeyBytes,
    kem_ciphertext_bytes: fullResult.metrics.kemCiphertextBytes,
    public_key_preview: toHex(fullResult.publicKey, 16),
    kem_ciphertext_preview: toHex(fullResult.cipherText, 16),
    aes_iv_hex: toHex(fullResult.aes.iv),
    aes_ciphertext_hex: toHex(fullResult.aes.ciphertextOnly),
    aes_auth_tag_hex: toHex(fullResult.aes.authTag),
    keygen_ms: fullResult.metrics.keygenMs,
    encaps_ms: fullResult.metrics.encapsMs,
    decaps_ms: fullResult.metrics.decapsMs,
    aes_encrypt_ms: fullResult.aes.encryptMs,
    aes_decrypt_ms: fullResult.aes.decryptMs,
    total_ms: fullResult.totalMs,
  };

  const { data, error } = await client
    .from('pqc_sessions')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchPqcSessions(accountId, limit = 20) {
  const client = getSupabaseClient(accountId);
  if (!client) return [];
  const { data, error } = await client
    .from('pqc_sessions')
    .select('*')
    .eq('account_label', accountId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function deletePqcSession(accountId, id) {
  const client = getSupabaseClient(accountId);
  if (!client) return;
  const { error } = await client.from('pqc_sessions').delete().eq('id', id);
  if (error) throw error;
}

export async function saveBenchmarkBatch(accountId, results) {
  const client = getSupabaseClient(accountId);
  if (!client) {
    throw new Error('Supabase Project URL and Publishable Key must be configured first.');
  }
  const rows = results.map((r) => ({
    account_label: accountId,
    algorithm_id: r.algoId,
    algorithm_name: r.spec.name,
    total_ms: r.totalMs,
    keygen_ms: r.metrics.keygenMs,
    encaps_ms: r.metrics.encapsMs,
    decaps_ms: r.metrics.decapsMs,
    public_key_bytes: r.metrics.publicKeyBytes,
    kem_ciphertext_bytes: r.metrics.kemCiphertextBytes,
    quantum_status: r.spec.quantumStatus,
  }));
  const { data, error } = await client.from('pqc_benchmarks').insert(rows).select();
  if (error) throw error;
  return data || [];
}

export async function fetchPqcBenchmarks(accountId, limit = 25) {
  const client = getSupabaseClient(accountId);
  if (!client) return [];
  const { data, error } = await client
    .from('pqc_benchmarks')
    .select('*')
    .eq('account_label', accountId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function deletePqcBenchmark(accountId, id) {
  const client = getSupabaseClient(accountId);
  if (!client) return;
  const { error } = await client.from('pqc_benchmarks').delete().eq('id', id);
  if (error) throw error;
}
