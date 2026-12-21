// Netlify Function: POST /api/subscribe
// Adds the email to Beehiiv. Set these in Netlify > Site configuration > Environment variables:
//   BEEHIIV_API_KEY  (Beehiiv > Settings > API)
//   BEEHIIV_PUB_ID   (starts with pub_)
import { getStore } from '@netlify/blobs';
const TIPS_AUTOMATION_ID = 'aut_ddf40260-0b76-4485-886b-c3a3ab09b031';
// Signups only from the game itself (and Netlify preview links), not from other websites.
const ALLOWED_ORIGIN = /^https:\/\/((www\.)?chungusrush\.com|[a-z0-9-]+\.netlify\.app)$/;
// Each network address gets at most this many signups an hour, so a bot can't flood the list.
const PER_HOUR = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async (request, context) => {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const origin = request.headers.get('origin');
  if (origin && !ALLOWED_ORIGIN.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad request' }, 400); }
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return json({ ok: false, error: 'bad email' }, 400);

  const ip = String(context?.ip || request.headers.get('x-nf-client-connection-ip') || 'unknown').replace(/[^0-9a-fA-F:.]/g, '');
  try {
    const store = getStore('chungus-rush-signups');
    const now = Date.now();
    const recent = ((await store.get('ip-' + ip, { type: 'json' })) || []).filter((t) => now - t < 3600e3);
    if (recent.length >= PER_HOUR) return json({ ok: false, error: 'too many' }, 429);
    recent.push(now);
    await store.setJSON('ip-' + ip, recent);
  } catch {}

  // Game signups skip Beehiiv's standard welcome email. They go into the
  // "Chungus Rush: Tips + Welcome" automation instead (tips email, then the welcome journey).
  const subscribe = (automationIds) => fetch(`https://api.beehiiv.com/v2/publications/${process.env.BEEHIIV_PUB_ID}/subscriptions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.BEEHIIV_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      reactivate_existing: false,
      send_welcome_email: false,
      utm_source: 'chungusrush',
      utm_medium: 'game',
      utm_campaign: 'gameover',
      referring_site: 'chungusrush.com',
      ...(automationIds ? { automation_ids: automationIds } : {})
    })
  });
  let res = await subscribe([TIPS_AUTOMATION_ID]);
  // Beehiiv allows a set number of calls a minute. If a rush of signups hits that, wait and try once more.
  if (res.status === 429) { await sleep(2000); res = await subscribe([TIPS_AUTOMATION_ID]); }
  // If the automation is not live yet, still sign the reader up.
  if (!res.ok && res.status !== 429) res = await subscribe(null);
  if (!res.ok) return json({ ok: false, error: 'beehiiv ' + res.status }, 502);

  // Tag every game signup (new or already subscribed) with "chungus".
  try {
    const { data } = await res.json();
    if (data && data.id) {
      await fetch(`https://api.beehiiv.com/v2/publications/${process.env.BEEHIIV_PUB_ID}/subscriptions/${data.id}/tags`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${process.env.BEEHIIV_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: ['chungus'] })
      });
    }
  } catch {}
  return json({ ok: true });
};
export const config = { path: '/api/subscribe' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
