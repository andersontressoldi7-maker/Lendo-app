import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { App as Native } from '@capacitor/app';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import './styles.css';
import './ui/theme.js';
import { DarkTip } from './ui/darktip.jsx';
import { pullToRefresh } from './ui/pull.js';
import { forget } from './features/feed/data.js';
import { sb, q, setMe, friendly, OFFLINE } from './lib/sb.js';
import { useHash, match, go, back } from './lib/router.js';
import { Icon, Splash, Empty, Header, closeSheet, confirmar, run } from './ui/index.jsx';
import { Auth } from './auth.jsx';
import { routes as feed } from './features/feed/index.jsx';
import { routes as shelf, ReadFab } from './features/shelf/index.jsx';
import { routes as groups } from './features/groups/index.jsx';
import { routes as chat } from './features/chat/index.jsx';
import { routes as support } from './features/support/index.jsx';
import { routes as admin } from './features/admin/index.jsx';
import { routes as welcome, needsTour } from './features/welcome/index.jsx';
import { status, loadStatus } from './lib/status.js';
import { routes as pro } from './features/pro/index.jsx';
import { startAds } from './lib/ads.js';
import { startPush, stopPush } from './lib/push.js';
import { storeAge, markUnderage } from './lib/age.js';
import { routes as family } from './features/family/index.jsx';
import { routes as reader } from './features/reader/index.jsx';
import { routes as write } from './features/write/index.jsx';
import { routes as works } from './features/works/index.jsx';

const routes = [...feed, ...shelf, ...groups, ...chat, ...support, ...admin, ...welcome, ...pro, ...family, ...reader, ...write, ...works];
const TABS = [['/', 'home', 'Início'], ['/groups', 'users', 'Grupos'], ['/shelf', 'shelf', 'Estante'], ['/goals', 'target', 'Leitura'], ['/me', 'user', 'Perfil']];
// Telas com o botão "Registrar leitura".
const FAB = ['/', '/shelf', '/goals'];
const NotFound = () => <><Header title="Ops" /><Empty title="Página não encontrada" /></>;

if (Capacitor.isNativePlatform()) {
  Native.addListener('backButton', () => {
    if (closeSheet()) return;
    if ((location.hash.slice(1) || '/') === '/') Native.exitApp(); else back();
  });
}

const Suspended = () => (
  <div class="page">
    <Empty title="Sua conta está suspensa">{status.until ? `Até ${new Date(status.until).toLocaleDateString('pt-BR')}. ` : ''}{status.reason ? `Motivo: ${status.reason}` : ''}</Empty>
    <p class="muted center">Não concorda? Você pode contestar.</p>
    <button class="btn" onClick={() => go('/support')}>Contestar ou falar com o suporte</button>
    <button class="btn ghost" onClick={async () => { await stopPush(); await sb.auth.signOut({ scope: 'local' }); go('/'); }}>Sair</button>
    <button class="btn danger" onClick={async () => {
      if (!(await confirmar('Excluir sua conta e tudo que você publicou?', 'Excluir'))) return;
      await run(async () => { await q(sb.rpc('delete_my_account')); await sb.auth.signOut({ scope: 'local' }); go('/'); });
    }}>Excluir conta</button>
  </div>
);

function App() {
  const [user, setUser] = useState(undefined);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const url = useHash();
  const [rev, setRev] = useState(0);
  const [intro, setIntro] = useState(true);
  const [minor, setMinor] = useState(false);
  useEffect(() => {
    if (!ready) return;
    storeAge().then(async (upper) => {
      if (upper == null || upper >= 18) return;
      if (upper < 13) { markUnderage(); return setMinor(true); }
      await q(sb.rpc('store_age', { upper_age: upper })).then(loadStatus).catch(() => {});
      setRev((r) => r + 1);
    });
  }, [ready]);
  useEffect(() => {
    setTimeout(() => setIntro(false), 900);
    pullToRefresh(() => { forget(); setRev((r) => r + 1); });
  }, []);
  useEffect(() => {
    sb.auth.getSession().then(({ data, error }) => {
      if (error && friendly(error.message) === OFFLINE) setError(OFFLINE);
      else setUser(data.session?.user || null);
    });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(s?.user || null));
    return () => data.subscription.unsubscribe();
  }, [attempt]);
  useEffect(() => {
    setReady(false);
    if (!user) { setMe(null); return; }
    q(sb.from('profiles').select('*').eq('id', user.id).maybeSingle()).then(async (p) => {
      if (!p) return sb.auth.signOut({ scope: 'local' }); // conta não existe mais
      setMe(p);
      await loadStatus().catch(() => {}); // sem isso o app abre normal; o banco continua barrando o que não pode
      if (status.askBirth && !status.suspended) go('/birth');
      else if (needsTour() && !status.suspended) go('/welcome');
      setReady(true);
      if (!status.suspended) { startAds(); startPush(); }
    }, (e) => setError(e.message));
  }, [user?.id, attempt]);
  const again = () => { setError(''); setAttempt(attempt + 1); };
  // Sem internet (ou sem conseguir carregar a conta), os livros guardados no app continuam abrindo.
  if (!ready && url.startsWith('/ler')) {
    const [Page, params] = match(reader, url) || [NotFound, {}];
    return <main><Page key={url} {...params} /></main>;
  }
  if (error && !ready) return <Splash error={error} onRetry={again}><button type="button" class="btn ghost" onClick={() => go('/ler')}>Ler um livro sem internet</button></Splash>;
  if (intro || user === undefined) return <Splash />;
  if (!user) return <Auth />;
  if (!ready) return <Splash />;
  if (minor) return (
    <div class="page">
      <Empty title="O Lendo é para 13 anos ou mais">A Play Store informou que este aparelho é de uma criança.</Empty>
      <button class="btn ghost" onClick={async () => { await stopPush(); await sb.auth.signOut({ scope: 'local' }); }}>Sair</button>
    </div>
  );
  if (status.suspended && !url.startsWith('/support')) return <Suspended />;
  const [Page, params] = match(routes, url) || [NotFound, {}];
  const path = url.split('?')[0];
  return (
    <>
      {!/^\/(ler|obra|welcome)(\/|$)/.test(path) && <DarkTip />}
      <main class={(path === '/' ? status.social : FAB.includes(path)) ? 'has-fab' : ''}><Page key={url + ':' + rev} {...params} /></main>
      {path === '/' && status.social && <button type="button" class="fab" onClick={() => go('/compose')}><Icon name="edit" />Postar</button>}
      {FAB.includes(path) && path !== '/goals' && path !== '/' && <ReadFab />} {/* na aba Leitura o "Li hoje" fica no próprio livro */}
      {TABS.some(([p]) => p === path) && (
        <nav class="bottom">{TABS.map(([p, icon, label]) => <button key={p} class={p === path ? 'on' : ''} aria-current={p === path ? 'page' : undefined} onClick={() => go(p)}><span class="pill"><Icon name={icon} size={24} /></span>{label}</button>)}</nav>
      )}
    </>
  );
}
render(<App />, document.getElementById('app'));
