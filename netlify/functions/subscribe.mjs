// Netlify Function: POST /api/subscribe
// Adds the email to Beehiiv. Set these in Netlify > Site configuration > Environment variables:
//   BEEHIIV_API_KEY  (Beehiiv > Settings > API)
//   BEEHIIV_PUB_ID   (starts with pub_)
const TIPS_AUTOMATION_ID = 'aut_ddf40260-0b76-4485-886b-c3a3ab09b031';

export default async (request) => {
  if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'bad request' }, 400); }
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return json({ ok: false, error: 'bad email' }, 400);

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
