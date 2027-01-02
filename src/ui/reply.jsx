// Responder uma fala específica (salas e conversas) e menções com @ (salas).
import { useEffect, useState } from 'preact/hooks';
import { q } from '../lib/sb.js';
import { go } from '../lib/router.js';
import { Icon } from './index.jsx';
import './reply.css';

const short = (t) => (t.length > 90 ? t.slice(0, 90) + '…' : t);

/** Falas citadas: usa a que já está na tela ou busca pelo id (o banco decide o que dá para ver). */
export function useQuoted(list, key, fetch) {
  const [extra, setExtra] = useState({});
  const local = (id) => (key === 'reply_to' ? (list || []).find((m) => m.id === id) : undefined);
  const missing = [...new Set((list || []).map((m) => m[key]).filter((id) => id && !(id in extra) && !local(id)))];
  useEffect(() => {
    if (!missing.length) return;
    q(fetch(missing)).then((rows) => setExtra((old) => ({ ...old, ...Object.fromEntries(missing.map((id) => [id, rows.find((r) => r.id === id) || null])) })), () => {});
  }, [missing.join()]);
  return (id) => local(id) || extra[id];
}

const reveal = (id) => {
  const el = document.getElementById('msg-' + id);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1200);
};

export function Quote({ of, who, onClick }) {
  if (of === undefined) return null;
  if (!of) return <p class="quote muted">Mensagem indisponível</p>;
  return <button type="button" class="quote" onClick={onClick || (() => reveal(of.id))}><b>{who(of)}</b><span>{short(of.content)}</span></button>;
}

export const ReplyBar = ({ of, who, onCancel }) => (
  <div class="reply-bar">
    <div class="grow"><b>Respondendo {who(of)}</b><span>{short(of.content)}</span></div>
    <button type="button" class="icon" aria-label="Cancelar resposta" onClick={onCancel}>✕</button>
  </div>
);

const LINK = /((?:https?:\/\/|www\.)[^\s<>"]+)/gi;

/** Transforma os endereços do texto em links; o resto passa por `other`. Pontuação no fim fica fora do link. */
export function Links({ text, other = (t) => t }) {
  return text.split(LINK).map((part, i) => {
    if (i % 2 === 0) return other(part);
    const url = part.replace(/[.,;:!?'’”)\]]+$/, '');
    return <><a class="msg-link" href={/^www\./i.test(url) ? 'https://' + url : url} target="_blank" rel="noopener noreferrer">{url}</a>{other(part.slice(url.length))}</>;
  });
}

/** Texto da mensagem com links e com as menções de quem é do grupo destacadas. */
export function Mentions({ text, people }) {
  return <Links text={text} other={(t) => mentions(t, people)} />;
}

function mentions(text, people) {
  return text.split(/(@[a-z0-9_.]{3,30})/gi).map((part, i) => {
    if (i % 2 === 0) return part;
    const name = part.slice(1).toLowerCase();
    const p = people.find((x) => x.username === name) || people.find((x) => x.username === name.replace(/\.+$/, ''));
    if (!p) return part;
    return <><button type="button" class="mention" onClick={() => go('/user/' + p.id)}>@{p.username}</button>{part.slice(p.username.length + 1)}</>;
  });
}

const TYPING = /(^|\s)@([a-z0-9_.]*)$/i;
const plain = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Lista que aparece enquanto se digita "@"; tocar completa o nome. */
export function Suggest({ text, people, onPick }) {
  const typed = text.match(TYPING);
  if (!typed) return null;
  const term = plain(typed[2]);
  const found = people.filter((p) => plain(p.username).startsWith(term) || plain(p.display_name).includes(term)).slice(0, 4);
  if (!found.length) return null;
  return (
    <div class="suggest">
      {found.map((p) => (
        <button type="button" key={p.id} onClick={() => onPick(text.replace(TYPING, (m, before) => before + '@' + p.username + ' '))}>
          <b>{p.display_name}</b> <span class="muted">@{p.username}</span>
        </button>
      ))}
    </div>
  );
}
