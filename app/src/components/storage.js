// ============================================================
// HOMUNCULUS — LONG-TERM MEMORY (local persistence)
// ============================================================
// Flow-mode high scores and Studio sequences, kept in localStorage.
// In nervous-system terms: the hippocampus writes, the cortex keeps.

import { CONFIG } from './config.js';

// ------------------------- leaderboard ---------------------------

export function loadScores(routineId) {
  try {
    const raw = localStorage.getItem(CONFIG.LB_PREFIX + routineId);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function addScore(routineId, entry) {
  const list = loadScores(routineId);
  const stamped = {
    name: (entry.name || 'ANON').slice(0, 12),
    score: Math.max(0, Math.round(entry.score ?? 0)),
    accuracy: Math.round((entry.accuracy ?? 0) * 100),
    maxCombo: Math.round(entry.maxCombo ?? 0),
    perfects: entry.perfects ?? 0,
    goods: entry.goods ?? 0,
    misses: entry.misses ?? 0,
    date: new Date().toISOString().slice(0, 10),
  };
  list.push(stamped);
  list.sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
  const trimmed = list.slice(0, 10);
  try {
    localStorage.setItem(
      CONFIG.LB_PREFIX + routineId,
      JSON.stringify(trimmed),
    );
  } catch {
    // storage unavailable; scores live for this session only
  }
  return trimmed;
}

export function clearScores(routineId) {
  try {
    localStorage.removeItem(CONFIG.LB_PREFIX + routineId);
  } catch {
    // ignore
  }
}

export function bestScore(routineId) {
  const list = loadScores(routineId);
  return list.length > 0 ? list[0].score : null;
}

// --------------------------- sequences ---------------------------

export function loadSequences() {
  try {
    const raw = localStorage.getItem(CONFIG.SEQUENCES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    return map && typeof map === 'object' ? map : {};
  } catch {
    return {};
  }
}

export function saveSequences(map) {
  try {
    localStorage.setItem(CONFIG.SEQUENCES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function putSequence(name, sequence) {
  const map = loadSequences();
  map[name] = sequence;
  saveSequences(map);
  return map;
}

export function deleteSequence(name) {
  const map = loadSequences();
  delete map[name];
  saveSequences(map);
  return map;
}
