import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { App as Native } from '@capacitor/app';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import './styles.css';
import { sb, q, setMe, friendly, OFFLINE } from './lib/sb.js';
import { useHash, match, go, back } from './lib/router.js';
import { Icon, Loading, Empty, Header, closeSheet } from './ui/index.jsx';
import { Auth } from './auth.jsx';
import { routes as feed } from './features/feed/index.jsx';
import { routes as shelf } from './features/shelf/index.jsx';
import { routes as groups } from './features/groups/index.jsx';

const routes = [...feed, ...shelf, ...groups];
const TABS = [['/', 'home', 'Início'], ['/groups', 'users', 'Grupos'], ['/shelf', 'shelf', 'Estante'], ['/me', 'user', 'Perfil']];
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
  if (error && !ready) return <Loading error={error} onRetry={again} />;
  if (user === undefined) return <Loading />;
  if (!user) return <Auth />;
  if (!ready) return <Loading />;
  const [Page, params] = match(routes, url) || [NotFound, {}];
  const path = url.split('?')[0];
  return (
    <>
      <main><Page key={url} {...params} /></main>
      {TABS.some(([p]) => p === path) && (
        <nav class="bottom">{TABS.map(([p, icon, label]) => <button key={p} class={p === path ? 'on' : ''} onClick={() => go(p)}><Icon name={icon} />{label}</button>)}</nav>
      )}
    </>
  );
}
render(<App />, document.getElementById('app'));
