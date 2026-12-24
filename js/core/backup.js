
export const FORMAT = 1;
const NS = 'arcade:';
const KIND = 'arcade-backup';

const LOCAL = new Set(['open', 'audio:pack', 'opt:silenced']);

function ownKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(NS) && !LOCAL.has(k.slice(NS.length))) keys.push(k.slice(NS.length));
  }
  return keys.sort();
}

export function makeBackup(storage, { version = '', now = new Date() } = {}) {
  const data = {};
  for (const k of ownKeys(storage)) {
    try { data[k] = JSON.parse(storage.getItem(NS + k)); } catch {  }
  }
  return { kind: KIND, format: FORMAT, version, saved: now.toISOString(), data };
}

export function backupName(now = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `arcade-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export function readBackup(text) {
  let b;
  try { b = JSON.parse(String(text).replace(/^﻿/, '')); } catch {
    return { ok: false, why: 'This isn’t an Arcade backup. Choose a file whose name starts with “arcade-backup”.' };
  }
  if (!b || typeof b !== 'object' || b.kind !== KIND) {
    return { ok: false, why: 'This isn’t an Arcade backup. Choose a file whose name starts with “arcade-backup”.' };
  }
  if (!Number.isInteger(b.format) || b.format < 1) {
    return { ok: false, why: 'This backup is damaged and can’t be read.' };
  }
  if (b.format > FORMAT) {
    return { ok: false, why: 'This backup is from a newer version of Arcade. Connect to the internet so the app can update, then try again.' };
  }
  if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) {
    return { ok: false, why: 'This backup is damaged and can’t be read.' };
  }
  return { ok: true, backup: upgrade(b) };
}

function upgrade(b) {
  return b;
}

export function describe(b) {
  const keys = Object.keys(b.data);
  const wins = keys.filter(k => k.startsWith('stats:')).reduce((n, k) => n + (Number(b.data[k] && b.data[k].won) || 0), 0)
    + (Number(b.data['2048:stats'] && b.data['2048:stats'].wins) || 0);
  const games = keys.filter(k => k.startsWith('save:')).length;
  const when = new Date(b.saved);
  return {
    saved: isNaN(when) ? 'Unknown' : when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
    version: b.version || 'Unknown',
    wins,
    games,
  };
}

export function restoreBackup(storage, b) {
  const before = ownKeys(storage).map(k => [k, storage.getItem(NS + k)]);
  const clear = () => { for (const k of ownKeys(storage)) storage.removeItem(NS + k); };
  try {
    clear();
    for (const [k, v] of Object.entries(b.data)) {
      if (LOCAL.has(k) || v === undefined) continue;
      storage.setItem(NS + k, JSON.stringify(v));
    }
    return true;
  } catch {
    try {
      clear();
      for (const [k, raw] of before) storage.setItem(NS + k, raw);
    } catch {  }
    return false;
  }
}
