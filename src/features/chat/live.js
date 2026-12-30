import { useEffect, useRef } from 'preact/hooks';
import { sb, me } from '../../lib/sb.js';

let seq = 0;
/**
 * Chama sync() ao abrir, a cada (re)conexão, quando o app volta para a frente e quando chega,
 * muda ou some uma mensagem privada minha. `on` recebe o evento, se a tela quiser tratá-lo.
 */
export function useLive(sync, on, deps = []) {
  const ref = useRef();
  ref.current = { sync, on };
  useEffect(() => {
    let alive = true;
    const refresh = () => alive && ref.current.sync();
    const event = (e) => alive && (ref.current.on ? ref.current.on(e) : refresh());
    const wake = () => document.visibilityState === 'visible' && refresh();
    refresh();
    addEventListener('online', refresh);
    document.addEventListener('visibilitychange', wake);
    let live;
    if (me) {
      const table = { schema: 'public', table: 'direct_messages' };
      live = sb.channel(`dm:${Date.now()}:${seq++}`)
        .on('postgres_changes', { ...table, event: 'INSERT', filter: 'recipient_id=eq.' + me.id }, event)
        .on('postgres_changes', { ...table, event: 'INSERT', filter: 'sender_id=eq.' + me.id }, event)
        .on('postgres_changes', { ...table, event: 'UPDATE', filter: 'recipient_id=eq.' + me.id }, event)
        // Avisa quando a outra pessoa visualizou o que eu mandei.
        .on('postgres_changes', { ...table, event: 'UPDATE', filter: 'sender_id=eq.' + me.id }, event)
        // Exclusões não aceitam filtro no realtime; chega só o id.
        .on('postgres_changes', { ...table, event: 'DELETE' }, event)
        .subscribe((status) => status === 'SUBSCRIBED' && refresh());
    }
    return () => {
      alive = false;
      removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', wake);
      if (live) sb.removeChannel(live);
    };
  }, deps);
}
