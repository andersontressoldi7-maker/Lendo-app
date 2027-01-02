import { useState } from 'preact/hooks';
import { sb, friendly, SITE, CONTATO } from './lib/sb.js';
import { Icon, logo, ThemeButton, confirmar, toast } from './ui/index.jsx';
import { fail, clearError } from './ui/validate.js';
import { ageFrom, markUnderage, markedUnderage } from './lib/age.js';

export function Auth() {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const signup = mode === 'signup';
  const [email, setEmail] = useState('');

  const change = (m) => {
    document.querySelectorAll('.auth [aria-invalid]').forEach(clearError);
    setError(''); setInfo(''); setMode(m);
  };
  function serverError(m) {
    if (/invalid login/i.test(m)) return fail('.auth [name=password]', 'E-mail ou senha incorretos. Confira as letras maiúsculas e tente de novo.');
    if (/already registered/i.test(m)) return fail('.auth [name=email]', 'Esse e-mail já tem conta. Toque em “Entrar”.');
    if (/not confirmed/i.test(m)) return setError('Falta confirmar o e-mail. Abra a mensagem que enviamos e toque no link.');
    if (/rate limit/i.test(m)) return setError('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
    if (/weak|password should/i.test(m)) return fail('.auth [name=password]', 'Senha fraca. Misture letras e números.');
    if (/email.*invalid|invalid.*email/i.test(m)) return fail('.auth [name=email]', 'Esse e-mail não foi aceito. Confira se está escrito certo.');
    setError(friendly(m));
  }
  async function submit(e) {
    e.preventDefault(); setInfo(''); setError('');
    const form = e.target;
    const f = Object.fromEntries(new FormData(form));
    if (signup && !f.name.trim()) return fail('.auth [name=name]', 'Escreva seu nome.');
    if (signup) {
      if (markedUnderage()) return setError('Há menos de 24 horas foi informada neste aparelho uma idade abaixo de 13 anos. Por segurança, o cadastro fica bloqueado até completar esse prazo.');
      if (!f.birth || f.birth < '1900-01-01') return fail('.auth [name=birth]', 'Informe sua data de nascimento.');
      // Pergunta para todo mundo, sem dizer qual é o mínimo: quem digitou errado corrige antes.
      if (!(await confirmar(`Nascimento em ${f.birth.split('-').reverse().join('/')}: ${ageFrom(f.birth)} anos. Está certo?`, 'Sim, está certo'))) return fail('.auth [name=birth]', 'Corrija a data de nascimento.');
      if (ageFrom(f.birth) < 13) { markUnderage(); return setError('O Lendo é para pessoas com 13 anos ou mais.'); }
    }
    setBusy(true);
    try {
      if (signup) {
        const { data: free } = await sb.rpc('username_free', { u: f.username.trim() });
        if (free === false) return fail('.auth [name=username]', 'Esse nome de usuário já existe. Tente outro, com um número ou _.');
      }
      const { data, error } = signup
        ? await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { username: f.username.trim().toLowerCase(), display_name: f.name.trim(), birth_date: f.birth } } })
        : await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (error) return serverError(error.message);
      if (signup && !data.session) { setMode('login'); setInfo('Enviamos um e-mail de confirmação. Toque no link e depois entre aqui.'); }
    } catch (err) {
      setError(friendly(err.message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div class="auth">
      <div class="auth-theme"><ThemeButton /></div>
      <div class="auth-hero">
        <div class="logo-disc"><img src={logo} alt="" /></div>
        <h1>Lendo</h1><p class="tagline">A rede social de quem lê</p>
      </div>
      {mode === 'forgot' ? <Forgot initial={email} onBack={() => change('login')} /> : <form class="auth-card" onSubmit={submit}>
        <div class="segment">
          <button type="button" class={signup ? '' : 'on'} onClick={() => change('login')}>Entrar</button>
          <button type="button" class={signup ? 'on' : ''} onClick={() => change('signup')}>Criar conta</button>
        </div>
        <h2>{signup ? 'Comece sua estante' : 'Que bom ver você'}</h2>
        {info && <p class="notice">{info}</p>}
        {error && <p class="alert" role="alert">{error}</p>}
        {signup && <>
          <div class="input" key="name"><Icon name="user" size={19} /><input name="name" data-required="Escreva seu nome." placeholder="Seu nome" required maxLength={80} autocomplete="name" /></div>
          <div class="input" key="username"><span class="at">@</span><input name="username" data-required="Escolha um nome de usuário." data-hint="Use de 3 a 30 caracteres: letras sem acento, números, ponto ou _. Sem espaços." placeholder="Usuário (ex.: mari_leituras)" required pattern="[A-Za-z0-9_.]{3,30}" autocapitalize="off" /></div>
        </>}
        {signup && <label class="field" key="birth">Data de nascimento<input class="birth" name="birth" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} data-required="Informe sua data de nascimento." required /></label>}
        {signup && <p class="notice" key="age-note">Até 16 anos, algumas funções (publicar e conversar) só com o monitoramento dos pais.</p>}
        <div class="input" key="email"><Icon name="mail" size={19} /><input name="email" type="email" data-required="Digite seu e-mail." placeholder="E-mail" required autocomplete="email" /></div>
        <div class="input" key="password">
          <Icon name="lock" size={19} />
          <input name="password" type={show ? 'text' : 'password'} data-required="Digite sua senha." placeholder={signup ? 'Crie uma senha (8 ou mais)' : 'Senha'} required minLength={signup ? 8 : undefined} autocomplete={signup ? 'new-password' : 'current-password'} />
          <button type="button" class="peek" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Mostrar'}</button>
        </div>
        {signup && <label class="check muted" key="terms"><input type="checkbox" required data-required="Para criar a conta, aceite os termos marcando esta caixa." />
          <span>Tenho 13 anos ou mais e aceito os <a href={SITE + '/termos'} target="_blank" rel="noopener">Termos de uso</a> e a <a href={SITE + '/privacidade'} target="_blank" rel="noopener">Política de privacidade</a>.</span></label>}
        <button class="btn big" disabled={busy}>{busy ? <span class="spinner light" /> : signup ? 'Criar minha conta' : 'Entrar'}</button>
        {!signup && <button type="button" class="btn link" key="forgot" onClick={(e) => { setEmail(e.target.form.email.value.trim()); change('forgot'); }}>Esqueci minha senha</button>}
      </form>}
    </div>
  );
}

/** Senha nova com o código que chega por e-mail (funciona no app e no navegador, sem link). */
function Forgot({ initial, onBack }) {
  const [email, setEmail] = useState(initial);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);

  function problem(m) {
    if (/not authorized|error sending|smtp/i.test(m)) return setError(`Não conseguimos enviar o e-mail agora. Escreva para ${CONTATO}.`);
    if (/rate limit|security purposes/i.test(m)) return setError('Você pediu há pouco. Espere um minuto e tente de novo.');
    if (/expired|invalid|token/i.test(m)) return fail('.auth [name=code]', 'Código errado ou vencido. Confira o e-mail ou peça outro.');
    setError(friendly(m));
  }
  async function submit(e) {
    e.preventDefault(); setError('');
    const f = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    try {
      if (!sent) {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim());
        if (error) return problem(error.message);
        return setSent(true);
      }
      // Conferir o código já entra na conta, e a tela de login sai: o aviso final é um toast.
      const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: f.code.replace(/\D/g, ''), type: 'recovery' });
      if (error) return problem(error.message);
      const { error: failed } = await sb.auth.updateUser({ password: f.password });
      if (failed && !/different from the old/i.test(failed.message)) return toast('Você entrou, mas a senha não mudou. Saia e peça um novo código.', 'error');
      toast('Senha nova salva');
    } catch (err) {
      setError(friendly(err.message));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form class="auth-card" onSubmit={submit}>
      <h2>Criar uma senha nova</h2>
      <p class="notice">{sent ? `Se ${email.trim()} tiver conta, o código chega em alguns minutos. Olhe também no spam.` : 'Digite o e-mail da sua conta. Vamos mandar um código.'}</p>
      {error && <p class="alert" role="alert">{error}</p>}
      {!sent ? (
        <div class="input" key="email"><Icon name="mail" size={19} /><input name="email" type="email" value={email} onInput={(e) => setEmail(e.target.value)} data-required="Digite seu e-mail." placeholder="E-mail" required autocomplete="email" /></div>
      ) : <>
        <div class="input" key="code"><Icon name="mail" size={19} /><input name="code" inputMode="numeric" autocomplete="one-time-code" data-required="Digite o código do e-mail." placeholder="Código do e-mail" required maxLength={10} /></div>
        <div class="input" key="password">
          <Icon name="lock" size={19} />
          <input name="password" type={show ? 'text' : 'password'} data-required="Digite a senha nova." placeholder="Senha nova (8 ou mais)" required minLength={8} autocomplete="new-password" />
          <button type="button" class="peek" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Mostrar'}</button>
        </div>
      </>}
      <button class="btn big" disabled={busy}>{busy ? <span class="spinner light" /> : sent ? 'Salvar senha e entrar' : 'Mandar código'}</button>
      {sent && <button type="button" class="btn link" onClick={() => { setSent(false); setError(''); }}>Pedir outro código</button>}
      <button type="button" class="btn link" onClick={onBack}>Voltar</button>
    </form>
  );
}
