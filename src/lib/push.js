// Notificações no celular (só no app Android; na web não faz nada).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { sb, q } from './sb.js';
import { go } from './router.js';

const native = Capacitor.isNativePlatform();
const Push = registerPlugin('Push');
let token = '';
const route = () => location.hash.slice(1).split('?')[0] || '/';

if (native) {
  Push.addListener('open', (e) => go(e.route));
  const tell = () => Push.screen({ route: route() }).catch(() => {});
  addEventListener('hashchange', tell);
  tell();
}

export async function startPush() {
  if (!native) return;
  try {
    const launched = await Push.launch();
    if (launched.route) go(launched.route);
    token = (await Push.register()).token || '';
    if (token) await q(sb.rpc('register_push', { t: token }));
  } catch { /* sem aviso o app funciona igual */ }
}

/** Ao sair da conta, este aparelho deixa de receber os avisos dela. */
export async function stopPush() {
  if (token) await sb.rpc('unregister_push', { t: token }).then(() => {}, () => {});
}
