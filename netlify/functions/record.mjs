// Netlify Function: /api/record
// GET  -> the all-time Chungus Rush record { yards, tds, at }
// POST -> { yards, tds, beaten, time } from a finished run; saved if it beats the record
//         and passes basic checks that the score was possible in that run time.
import { getStore } from '@netlify/blobs';

const YARD = 94;
// Same distance curve as the game engine (units run after t seconds).
const units = (t) => {
  const a = Math.min(t, 65), b = Math.min(Math.max(t - 65, 0), 80);
  return a * (235 + 1.9 * a) + b * (482 + .325 * b) + Math.max(t - 145, 0) * 534;
};
// Generous ceiling: 50% extra distance for Chungus Mode plus 20 bonus yards a second.
const possible = (t) => units(t) * 1.5 / YARD + 20 * t + 50;

export default async (request) => {
  const store = getStore('chungus-rush');
  const current = (await store.get('record', { type: 'json' })) || { yards: 0, tds: 0, at: null };

  if (request.method === 'GET') {
    return json(current, 200, { 'Netlify-CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' });
  }
  if (request.method !== 'POST') return json({ ok: false }, 405);

  let body;
  try { body = await request.json(); } catch { return json({ ok: false }, 400); }
  const yards = Math.floor(Number(body.yards)), tds = Math.floor(Number(body.tds) || 0);
  const beaten = Math.floor(Number(body.beaten) || 0), time = Number(body.time);
  const sane = Number.isFinite(yards) && Number.isFinite(time) && yards > 0 && time > 0 && time < 3600 &&
    yards <= possible(time) && tds >= 0 && tds <= yards / 75 + 1 && beaten >= 0 && beaten <= time * 3;
  if (!sane) return json({ ok: false, record: false, ...current }, 400);
  if (yards <= current.yards) return json({ ok: true, record: false, ...current });

  const next = { yards, tds, at: new Date().toISOString() };
  await store.setJSON('record', next);
  return json({ ok: true, record: true, ...next });
};
export const config = { path: '/api/record' };
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
