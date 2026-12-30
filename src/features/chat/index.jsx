import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { Messages } from './list.jsx';
import { Conversation } from './conversation.jsx';
import { useLive } from './live.js';
import './chat.css';

export const routes = [
  ['/messages', Messages],
  ['/dm/:id', Conversation],
];

/** Total de mensagens privadas não lidas (para o selo no cabeçalho). */
export function useUnreadDMs() {
  const [n, set] = useState(0);
  useLive(() => {
    if (!me) return;
    sb.from('direct_messages').select('id', { count: 'exact', head: true }).eq('recipient_id', me.id).is('read_at', null)
      .then(({ count, error }) => { if (!error) set(count || 0); });
  });
  return n;
}

/** true quando os dois se seguem e não há bloqueio (para o botão "Mensagem" no perfil). */
export async function canMessage(userId) {
  if (!userId || userId === me?.id) return false;
  try { return !!(await q(sb.rpc('can_dm', { other: userId }))); }
  catch { return false; }
}
