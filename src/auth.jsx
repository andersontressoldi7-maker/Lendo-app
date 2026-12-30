import { useState } from 'preact/hooks';
import { sb, friendly, SITE } from './lib/sb.js';
import { logo, toast } from './ui/index.jsx';

const msg = (m) => /invalid login/i.test(m) ? 'E-mail ou senha incorretos.'
  : /not confirmed/i.test(m) ? 'Falta confirmar o e-mail. Toque no link que enviamos.'
  : /already registered/i.test(m) ? 'Esse e-mail já tem conta.'
  : /rate limit/i.test(m) ? 'Muitas tentativas. Espere alguns minutos.' : friendly(m);

export function Auth() {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setInfo('');
    const f = Object.fromEntries(new FormData(e.target));
    if (mode === 'signup') {
      const { data: free } = await sb.rpc('username_free', { u: f.username.trim() });
      if (free === false) { setBusy(false); return toast('Esse nome de usuário já existe. Escolha outro.'); }
    }
    const { data, error } = mode === 'login'
      ? await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
      : await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { username: f.username.trim().toLowerCase(), display_name: f.name.trim() } } });
    setBusy(false);
    if (error) return toast(msg(error.message));
    if (mode === 'signup' && !data.session) { setMode('login'); setInfo('Enviamos um e-mail de confirmação. Toque no link e depois entre aqui.'); }
  }
  return (
    <form class="auth" onSubmit={submit}>
      <img src={logo} alt="" /><h1>Lendo</h1><p class="center muted">A rede social de quem lê</p>
      {info && <p class="card">{info}</p>}
      {mode === 'signup' && <>
        <input name="name" placeholder="Seu nome" required maxLength={80} />
        <input name="username" placeholder="Nome de usuário (ex.: mari_leituras)" required pattern="[A-Za-z0-9_.]{3,30}" autocapitalize="off" />
      </>}
      <input name="email" type="email" placeholder="E-mail" required autocomplete="email" />
      <input name="password" type="password" placeholder="Senha (mínimo 8)" required minLength={8} />
      {mode === 'signup' && <label class="check muted"><input type="checkbox" required />
        <span>Tenho 13 anos ou mais e aceito os <a href={SITE + '/termos'} target="_blank" rel="noopener">Termos de uso</a> e a <a href={SITE + '/privacidade'} target="_blank" rel="noopener">Política de privacidade</a>.</span></label>}
      <button class="btn" disabled={busy}>{mode === 'login' ? 'Entrar' : 'Criar conta'}</button>
      <button type="button" class="btn ghost" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Criar uma conta' : 'Já tenho conta'}</button>
    </form>
  );
}
