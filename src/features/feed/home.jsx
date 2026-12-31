import { useUnreadDMs } from '../chat/index.jsx';
import { useEffect, useState } from 'preact/hooks';
import { sb, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Avatar, Tabs, logo, ThemeButton } from '../../ui/index.jsx';
import { Posts } from './lists.jsx';
import { Trending } from './Trending.jsx';
import { forget } from './data.js';
import { ReadingNow, Suggestions } from './readers.jsx';
import { Starter } from '../shelf/Starter.jsx';
import { Tiles } from '../reader/Tiles.jsx';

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

// Último aviso da administração, até a pessoa fechar.
function Notice() {
  const [a, set] = useState(null);
  useEffect(() => {
    sb.from('announcements').select('id,title,body').order('id', { ascending: false }).limit(1).then(({ data }) => {
      let seen = 0;
      try { seen = Number(localStorage.getItem('lendo-aviso')) || 0; } catch { /* sem armazenamento */ }
      if (data?.[0] && data[0].id > seen) set(data[0]);
    });
  }, []);
  if (!a) return null;
  const close = () => { try { localStorage.setItem('lendo-aviso', String(a.id)); } catch { /* sem armazenamento */ } set(null); };
  return (
    <div class="notice fd-announce">
      <span class="grow"><b>{a.title}</b><br />{a.body}</span>
      <button class="btn ghost small" onClick={close}>Ok</button>
    </div>
  );
}

// Convite ao primeiro desafio para quem tem menos de sete dias de leitura anotados.
function StarterInvite() {
  const [days, set] = useState(null);
  useEffect(() => {
    sb.from('reading_log').select('day', { count: 'exact', head: true }).eq('user_id', me.id)
      .then(({ count, error }) => !error && set(count || 0));
  }, []);
  return days === null ? null : <div class="fd-starter"><Starter days={days} compact /></div>;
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
      <div class="fd-tiles"><Tiles /></div>
      <StarterInvite />
      <Tabs items={[['explore', 'Explorar'], ['following', 'Seguindo']]} value={tab} onChange={(t) => { forget(); lastTab = t; setTab(t); }} />
      <div class="row fd-start">
        <Avatar user={me} />
        <button class="fd-ask grow" onClick={() => go('/compose')}><span class="grow">O que você está lendo agora?</span><Icon name="camera" size={20} /><Icon name="book" size={20} /></button>
      </div>
      <div class="fd-types" role="group" aria-label="Filtrar publicações">
        {TYPES.map(([k, label]) => <button type="button" key={k} class={'chip' + (type === k ? ' on' : '')} aria-pressed={type === k} onClick={() => { lastType = k; setType(k); }}>{label}</button>)}
        <button type="button" class="chip" onClick={() => go('/autores')}>✍️ Autores novos</button>
      </div>
      {tab === 'following' ? <>
        {!type && <><ReadingNow /><Suggestions /></>}
        <Posts key={'f' + type} filter={{ following: true, type }} empty={none || 'Seu feed está quieto'} hint={none ? 'De quem você segue, por enquanto.' : 'Siga outros leitores ou veja a aba Explorar.'} />
      </> : <>
        {!type && <Trending />}
        <Posts key={'e' + type} filter={{ top: true, type }} empty={none} hint="Seja a primeira pessoa a publicar." />
      </>}
    </>
  );
}
