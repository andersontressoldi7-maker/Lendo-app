// Envia a notificação pelo Firebase. Só o banco chama: o cabeçalho x-hook é conferido em push_data.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const b64 = (d: ArrayBuffer | string) => btoa(typeof d === 'string' ? d : String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let cached = { token: '', until: 0 };
async function accessToken(sa: { client_email: string; private_key: string }) {
  if (cached.until > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + b64(sig) }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('login no Firebase falhou: ' + r.status);
  cached = { token: j.access_token, until: Date.now() + 3000_000 };
  return j.access_token;
}

Deno.serve(async (req) => {
  try {
    const { user, title, body, kind, route } = await req.json();
    const { data, error } = await db.rpc('push_data', { hook: req.headers.get('x-hook') ?? '', target: user });
    if (error) throw error;
    if (!data) return new Response('não autorizado', { status: 401 });
    if (!data.account) return new Response('falta o segredo fcm_service_account');
    const sa = JSON.parse(data.account);
    const token = await accessToken(sa);
    let sent = 0;
    for (const to of data.tokens as string[]) {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: to, android: { priority: 'HIGH' }, data: { title: String(title), body: String(body), kind: String(kind), route: String(route) } } }) });
      if (r.ok) sent++;
      else if (r.status === 404 || (await r.text()).includes('UNREGISTERED')) await db.from('push_tokens').delete().eq('token', to);
    }
    return new Response(JSON.stringify({ sent }));
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return new Response('erro', { status: 500 });
  }
});
