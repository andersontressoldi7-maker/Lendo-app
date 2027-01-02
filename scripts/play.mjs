// Envia o .aab ao teste fechado pela API do Google Play. Uso: node scripts/play.mjs check | upload <arquivo.aab>
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PKG = 'br.com.andersontressoldi.lendo';
const TRACK = 'alpha'; // "Teste fechado - Alpha". A produção não é enviada por aqui.
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PKG;

// O repositório é público: o diagnóstico só mostra tamanho e sim/não, nunca o conteúdo.
function readAccount() {
  const raw = (process.env.PLAY_SERVICE_ACCOUNT_JSON || '').replace(/^\uFEFF/, '').replaceAll('\u00a0', ' ').trim();
  const quotes = raw.replace(/[\u201C\u201D]/g, '"');
  // Editores de celular podem quebrar linhas no meio de um texto, o que invalida o JSON.
  const joined = quotes.replace(/"(?:[^"\\]|\\.)*"/g, (t) => t.replace(/[\r\n]+/g, ''));
  for (const text of [raw, quotes, joined]) {
    try { const a = JSON.parse(text); if (a.client_email && a.private_key) return a; } catch { /* tenta a próxima forma */ }
  }
  const yes = (v) => (v ? 'sim' : 'não');
  console.log(`Diagnóstico do segredo: ${raw.length} caracteres (o arquivo tem cerca de 2400); começa com { ${yes(raw.startsWith('{'))}; termina com } ${yes(raw.endsWith('}'))}; tem private_key ${yes(raw.includes('private_key'))}; tem client_email ${yes(raw.includes('client_email'))}; aspas curvas ${yes(raw !== quotes)}.`);
  throw new Error('O segredo PLAY_SERVICE_ACCOUNT_JSON está faltando ou não é o arquivo .json completo.');
}
const account = readAccount();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function call(url, init) {
  const r = await fetch(url, init);
  const text = await r.text();
  if (!r.ok) {
    // Só a mensagem do Google: o corpo inteiro é mascarado no registro do GitHub.
    let why = '';
    try { const e = JSON.parse(text).error; why = [e.message, e.status, ...(e.details || []).map((d) => d.reason), ...(e.errors || []).map((d) => d.reason)].filter(Boolean).join(' | '); } catch { why = text.slice(0, 300); }
    throw new Error(`${r.status} em ${url.split('?')[0]}: ${why.slice(0, 600)}`);
  }
  return text ? JSON.parse(text) : {};
}
async function token() {
  const now = Math.floor(Date.now() / 1000);
  const body = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const signature = createSign('RSA-SHA256').update(body).sign(account.private_key, 'base64url');
  const out = await call('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: body + '.' + signature }) });
  return out.access_token;
}

const [mode, file] = process.argv.slice(2);
const auth = { authorization: 'Bearer ' + await token() };
const json = { ...auth, 'content-type': 'application/json' };
const edit = await call(API + '/edits', { method: 'POST', headers: json, body: '{}' });
const base = `${API}/edits/${edit.id}`;

if (mode === 'check') {
  const { tracks = [] } = await call(base + '/tracks', { headers: auth });
  for (const t of tracks) console.log(t.track, (t.releases || []).map((r) => `${r.name || ''} [${r.versionCodes || ''}] ${r.status}`).join(' | '));
  await call(base, { method: 'DELETE', headers: auth });
  // Situação de cada versão na análise do Google (a lista de faixas acima não informa isso).
  const { releases = [] } = await call(`${API}/tracks/${TRACK}/releases`, { headers: auth });
  for (const r of releases) console.log('SITUACAO', r.releaseName, `[${(r.activeArtifacts || []).map((a) => a.versionCode)}]`, String(r.releaseLifecycleState).replace('RELEASE_LIFECYCLE_STATE_', ''));
  console.log('Acesso ao Google Play funcionando.');
} else if (mode === 'upload') {
  const bundle = await call(base.replace('/androidpublisher/v3', '/upload/androidpublisher/v3') + '/bundles?uploadType=media', { method: 'POST', headers: { ...auth, 'content-type': 'application/octet-stream' }, body: readFileSync(file) });
  const notes = (process.env.NOTES || '').trim().slice(0, 500);
  await call(`${base}/tracks/${TRACK}`, { method: 'PUT', headers: json, body: JSON.stringify({ track: TRACK, releases: [{ name: process.env.VERSION_NAME, versionCodes: [String(bundle.versionCode)], status: 'completed', releaseNotes: notes ? [{ language: 'pt-BR', text: notes }] : [] }] }) });
  await call(base + ':commit', { method: 'POST', headers: auth });
  console.log(`Versão ${process.env.VERSION_NAME} (código ${bundle.versionCode}) enviada para o teste fechado.`);
} else throw new Error('Use check ou upload.');
