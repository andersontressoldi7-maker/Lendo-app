import { useUnreadDMs } from '../chat/index.jsx';
import { useEffect, useState } from 'preact/hooks';
import { sb, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Tabs, logo, ThemeButton } from '../../ui/index.jsx';
import { Posts } from './lists.jsx';
import { Trending } from './Trending.jsx';
import { forget } from './data.js';
import { ReadingNow, Suggestions } from './readers.jsx';
import { ReadChip } from '../shelf/ReadLog.jsx';

let lastTab = 'explore';
let lastType = '';
// Filtro por tipo de publicação, com o texto da lista vazia.
const TYPES = [['', 'Tudo'], ['review', 'Resenhas', 'Nenhuma resenha'], ['quote', 'Citações', 'Nenhuma citação'], ['poll', 'Enquetes', 'Nenhuma enquete'], ['milestone', 'Marcos', 'Nenhum marco']];

function useUnread() {
  const [n, set] = useState(0);
  useEffect(() => {
    const load = () => sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me.id).is('read_at', null)
      .then(({ count }) => set(count || 0));
    load();
    const ch = sb.channel('unread-' + crypto.randomUUID())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + me.id }, load)
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, []);
  return n;
}

// Último aviso da administração: aparece uma vez por conta, mesmo que o app seja reinstalado.
function Notice() {
  const [a, set] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await sb.from('announcements').select('id,title,body,created_at').order('id', { ascending: false }).limit(1);
      const last = data?.[0];
      if (!last || Date.now() - new Date(last.created_at) > 7 * 864e5) return;
      let local = 0;
      try { local = Number(localStorage.getItem('lendo-aviso')) || 0; } catch { /* sem armazenamento */ }
      const { data: auth } = await sb.auth.getSession();
      if (last.id <= Math.max(local, Number(auth.session?.user.user_metadata?.aviso) || 0)) return;
      set(last);
      // Marca ao mostrar: quem não toca em "Ok" também não vê de novo.
      try { localStorage.setItem('lendo-aviso', String(last.id)); } catch { /* sem armazenamento */ }
      sb.auth.updateUser({ data: { aviso: last.id } });
    })();
  }, []);
  if (!a) return null;
  return (
    <div class="notice fd-announce">
      <span class="grow"><b>{a.title}</b><br />{a.body}</span>
      <button class="btn ghost small" onClick={() => set(null)}>Ok</button>
    </div>
  );
}

// Uma linha só de atalhos, para os posts aparecerem logo.
function Shortcuts() {
  const [days, set] = useState(null);
  useEffect(() => {
    sb.from('reading_log').select('day', { count: 'exact', head: true }).eq('user_id', me.id)
      .then(({ count, error }) => !error && set(count || 0));
  }, []);
  return (
    <div class="fd-shortcuts">
      <ReadChip />
      <button type="button" class="chip" onClick={() => go('/ler')}>📖 Ler grátis</button>
      <button type="button" class="chip" onClick={() => go('/escrever')}>✍️ Escrever</button>
      {days !== null && days < 7 && <button type="button" class="chip" onClick={() => go('/goals')}>🏅 Desafio {days}/7</button>}
      <button type="button" class="chip" onClick={() => go('/autores')}>✨ Autores novos</button>
    </div>
  );
}

export function Home() {
  const [tab, setTab] = useState(lastTab);
  const [type, setType] = useState(lastType);
  const none = TYPES.find(([k]) => k === type)[2];
  const unread = useUnread();
  const dms = useUnreadDMs();
  return (
    <>
      <header class="top">
        <img src={logo} alt="" width="30" /><h1 class="fd-brand">Lendo</h1>
        <span class="grow" />
        <button class="icon" onClick={() => go('/search')} aria-label="Buscar"><Icon name="search" /></button>
        <ThemeButton />
        <button class="icon" onClick={() => go('/messages')} aria-label={dms ? `Mensagens, ${dms} não lidas` : 'Mensagens'}>
          <Icon name="comment" />{dms > 0 && <span class="fd-count">{dms > 99 ? '99+' : dms}</span>}
        </button>
        <button class="icon" onClick={() => go('/notifications')} aria-label={unread ? `Notificações, ${unread} não lidas` : 'Notificações'}>
          <Icon name="bell" />{unread > 0 && <span class="fd-count">{unread > 99 ? '99+' : unread}</span>}
        </button>
      </header>
      <Notice />
      <Tabs items={[['explore', 'Explorar'], ['following', 'Seguindo']]} value={tab} onChange={(t) => { forget(); lastTab = t; setTab(t); }} />
      <Shortcuts />
      <div class="fd-filter">
        <select aria-label="Filtrar publicações" value={type} onChange={(e) => { lastType = e.currentTarget.value; setType(lastType); }}>
          {TYPES.map(([k, label]) => <option key={k} value={k}>{k ? label : 'Todas as publicações'}</option>)}
        </select>
      </div>
      {tab === 'following' ? <>
        {!type && <><ReadingNow /><Suggestions /></>}
        <Posts key={'f' + type} filter={{ following: true, type }} empty={none || 'Seu feed está quieto'} hint={none ? 'De quem você segue, por enquanto.' : 'Siga outros leitores ou veja a aba Explorar.'} />
      </> : <Posts key={'e' + type} filter={{ top: true, type }} empty={none} hint="Seja a primeira pessoa a publicar." insert={!type && <Trending />} />}
    </>
  );
}
