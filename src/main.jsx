import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { App as Native } from '@capacitor/app';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import './styles.css';
import './ui/theme.js';
import { pullToRefresh } from './ui/pull.js';
import { forget } from './features/feed/data.js';
import { sb, q, setMe, friendly, OFFLINE } from './lib/sb.js';
import { useHash, match, go, back } from './lib/router.js';
import { Icon, Splash, Empty, Header, closeSheet } from './ui/index.jsx';
import { Auth } from './auth.jsx';
import { routes as feed } from './features/feed/index.jsx';
import { routes as shelf } from './features/shelf/index.jsx';
import { routes as groups } from './features/groups/index.jsx';
import { routes as chat } from './features/chat/index.jsx';

const routes = [...feed, ...shelf, ...groups, ...chat];
const TABS = [['/', 'home', 'Início'], ['/groups', 'users', 'Grupos'], ['/shelf', 'shelf', 'Estante'], ['/goals', 'target', 'Metas'], ['/me', 'user', 'Perfil']];
const NotFound = () => <><Header title="Ops" /><Empty title="Página não encontrada" /></>;

if (Capacitor.isNativePlatform()) {
  Native.addListener('backButton', () => {
    if (closeSheet()) return;
    if ((location.hash.slice(1) || '/') === '/') Native.exitApp(); else back();
  });
}

function App() {
  const [user, setUser] = useState(undefined);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const url = useHash();
  const [rev, setRev] = useState(0);
  const [intro, setIntro] = useState(true);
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
    q(sb.from('profiles').select('*').eq('id', user.id).maybeSingle()).then((p) => {
      if (!p) return sb.auth.signOut({ scope: 'local' }); // conta não existe mais
      setMe(p); setReady(true);
    }, (e) => setError(e.message));
  }, [user?.id, attempt]);
  const again = () => { setError(''); setAttempt(attempt + 1); };
  if (error && !ready) return <Splash error={error} onRetry={again} />;
  if (intro || user === undefined) return <Splash />;
  if (!user) return <Auth />;
  if (!ready) return <Splash />;
  const [Page, params] = match(routes, url) || [NotFound, {}];
  const path = url.split('?')[0];
  return (
    <>
      <main><Page key={url + ':' + rev} {...params} /></main>
      {TABS.some(([p]) => p === path) && (
        <nav class="bottom">{TABS.map(([p, icon, label]) => <button key={p} class={p === path ? 'on' : ''} onClick={() => go(p)}><Icon name={icon} />{label}</button>)}</nav>
      )}
    </>
  );
}
render(<App />, document.getElementById('app'));
