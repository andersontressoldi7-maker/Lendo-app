import { render } from 'preact';
import { useState } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { Sheet } from './index.jsx';
import { sendToKindle } from '../lib/epub.js';
import './kindle.css';

// O e-mail do Kindle fica só neste aparelho.
const KEY = 'lendo.kindle';
const ler = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const gravar = (v) => { try { localStorage.setItem(KEY, v); } catch { /* sem armazenamento: pede de novo na próxima */ } };
const VALIDO = /^[^\s@]+@(free\.)?kindle\.com$/i;

function Kindle({ book, onClose }) {
  const [email, setEmail] = useState(ler);
  const [tela, setTela] = useState('opcoes');
  const [typed, setTyped] = useState(email);
  const [erro, setErro] = useState('');
  const nativo = Capacitor.isNativePlatform();

  const enviar = async (para) => {
    setErro('');
    try { await sendToKindle(book, para); onClose(); } catch (e) { setErro(e.message); }
  };
  const salvar = (e) => {
    e.preventDefault();
    const v = typed.trim().toLowerCase();
    if (!VALIDO.test(v)) return setErro('O e-mail do Kindle termina em @kindle.com.');
    gravar(v); setEmail(v); enviar(v);
  };

  return (
    <Sheet title="Enviar para o Kindle" onClose={onClose}>
      {!nativo ? <>
        <p>Baixe o arquivo e envie em <b>amazon.com.br/sendtokindle</b>, ou anexe em um e-mail para o endereço do seu Kindle.</p>
        <button type="button" class="btn" onClick={() => enviar()}>Baixar o arquivo</button>
      </> : tela === 'opcoes' ? <>
        <button type="button" class="btn" onClick={() => enviar()}>Pelo app Kindle</button>
        <p class="muted">Mais fácil: com o app Kindle instalado e logado, escolha “Kindle” na lista.</p>
        <button type="button" class="btn ghost" onClick={() => (email ? enviar(email) : setTela('email'))}>Por e-mail</button>
        {email && <p class="muted">Vai para {email}. <button type="button" class="btn link" onClick={() => { setErro(''); setTela('email'); }}>Trocar</button></p>}
      </> : (
        <form onSubmit={salvar} noValidate>
          <label class="kd-label" for="kd-email">E-mail do seu Kindle</label>
          <input id="kd-email" type="email" inputMode="email" autocomplete="off" placeholder="nome@kindle.com" value={typed} onInput={(e) => setTyped(e.currentTarget.value)} />
          <p class="kd-title">Como achar esse e-mail</p>
          <ol class="kd-steps">
            <li>Abra <b>amazon.com.br</b> e entre na sua conta.</li>
            <li>Vá em <b>Conta</b> e depois em <b>Gerencie seu conteúdo e dispositivos</b>.</li>
            <li>Na aba <b>Dispositivos</b>, toque no seu Kindle. O e-mail que termina em <b>@kindle.com</b> aparece ali.</li>
          </ol>
          <p class="kd-title">Libere o seu e-mail (só uma vez)</p>
          <ol class="kd-steps">
            <li>Na mesma página, abra <b>Preferências</b> e depois <b>Configurações de documentos pessoais</b>.</li>
            <li>Em <b>e-mails aprovados</b>, adicione o e-mail que você usa no celular. Sem isso, a Amazon recusa o livro.</li>
          </ol>
          <button type="submit" class="btn">Salvar e enviar</button>
        </form>
      )}
      <p class="muted">O livro pode demorar alguns minutos para aparecer no Kindle. Deixe o aparelho ligado no Wi-Fi.</p>
      {erro && <p class="notice" role="alert">{erro}</p>}
    </Sheet>
  );
}

/** Abre o painel de envio para o Kindle. */
export function askKindle(book) {
  const host = document.createElement('div'); document.body.append(host);
  const close = () => { removeEventListener('hashchange', close); render(null, host); host.remove(); };
  addEventListener('hashchange', close);
  render(<Kindle book={book} onClose={close} />, host);
}
