// A companheira de leitura: a capivara no topo das abas, o cartão da aba Leitura e a conversa com ela.
import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { go } from '../../lib/router.js';
import { Sheet, Loading, useAsync, toast } from '../../ui/index.jsx';
import { capivara } from './buddy-art.js';
import { mood, phrases, reply, answer, hello, TOPICS } from './buddy-brain.js';
import { buddyData, forgetBuddy } from './buddy-data.js';
import { ReadSheet, startTimer, useOnRead } from './ReadLog.jsx';
import './buddy.css';

const NAME = 'lendo.bicho.nome', HIDDEN = 'lendo.bicho.oculto', SEEN = 'lendo.bicho.visto';
const get = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* sem armazenamento */ } };

/** Nome e "escondida" valem nas duas formas: avisa a outra quando mudam. */
function usePrefs() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((v) => v + 1); addEventListener('bicho', f); return () => removeEventListener('bicho', f); }, []);
  const save = (k, v) => { set(k, v); dispatchEvent(new Event('bicho')); };
  return { name: get(NAME) || 'Lia', hidden: !!get(HIDDEN), rename: (v) => save(NAME, v), show: (v) => save(HIDDEN, v ? '' : '1') };
}

function useBuddy() {
  const [c, reload, error] = useAsync(buddyData, []);
  useOnRead(() => { forgetBuddy(); reload(); });
  return [c, reload, error];
}

const Art = ({ m, size }) => <span class="bd-art" style={{ width: size + 'px' }} dangerouslySetInnerHTML={{ __html: capivara(m) }} />;

/** A conversa. Sem `onLog`/`onGoals` (fora da aba Leitura), resolve por aqui mesmo. */
function Talk({ c, error, reload, prefs, onClose, onLog, onGoals }) {
  const [logging, setLogging] = useState(false);
  if (logging) return <ReadSheet onClose={onClose} />;
  if (!c) return <Sheet title={prefs.name} onClose={onClose}><Loading error={error} onRetry={reload} /></Sheet>;
  return (
    <Chat c={c} m={mood(c)} name={prefs.name} onClose={onClose}
      onLog={onLog || (() => setLogging(true))} onGoals={onGoals || (() => go('/goals'))} keepOpen={!onLog}
      onName={prefs.rename} onHide={() => { onClose(); prefs.show(false); toast('Pronto. Dá para chamar de volta na aba Leitura.'); }} />
  );
}

/** Cabeça pequena no topo das abas. Com `peek`, dá um oi uma vez por dia. */
export function BuddyButton({ peek }) {
  const prefs = usePrefs();
  const [c, reload, error] = useBuddy();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(false);
  const today = new Date().toDateString();
  const news = get(SEEN) !== today;
  useEffect(() => {
    if (!peek || !c || !news || prefs.hidden) return;
    const a = setTimeout(() => setHi(true), 1200), b = setTimeout(() => { setHi(false); set(SEEN, today); }, 9000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [!!c]);
  if (prefs.hidden) return null;
  const m = c ? mood(c) : 1;
  const start = () => { set(SEEN, today); setHi(false); setOpen(true); };
  return (
    <span class="bd-head">
      <button type="button" class={'bd-mini' + (news ? ' news' : '')} onClick={start} aria-label={`Conversar com ${prefs.name}`}><Art m={m} size={36} /></button>
      {hi && <button type="button" class="bd-peek" onClick={start}><b>{hello(c)}</b> <span dangerouslySetInnerHTML={{ __html: phrases(c, prefs.name)[0] }} /></button>}
      {open && createPortal(<Talk c={c} error={error} reload={reload} prefs={prefs} onClose={() => setOpen(false)} />, document.body)}
    </span>
  );
}

/** Cartão da aba Leitura. */
export function Buddy({ onLog, onGoals }) {
  const prefs = usePrefs();
  const [c, reload, error] = useBuddy();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const { name } = prefs;
  if (prefs.hidden) return <button type="button" class="btn link bd-back" onClick={() => prefs.show(true)}>Chamar {name} de volta</button>;
  if (!c) return null;
  const lines = phrases(c, name);
  const m = mood(c);
  return (
    <section class="bd">
      <button type="button" class={'bd-pet m' + m} onClick={() => setI(i + 1)} aria-label={`${name}. Tocar para ouvir outra coisa`}><Art m={m} size={84} /></button>
      <div class="bd-bubble">
        <p aria-live="polite" dangerouslySetInnerHTML={{ __html: lines[i % lines.length] }} />
        <div class="bd-foot"><b>{name}</b><button type="button" class="bd-talk" onClick={() => setOpen(true)}>Conversar</button></div>
      </div>
      {open && <Talk c={c} error={error} reload={reload} prefs={prefs} onClose={() => setOpen(false)} onLog={onLog} onGoals={onGoals} />}
    </section>
  );
}

const GROUPS = ['Conversar', 'Minha leitura', 'Meus livros', 'Comunidade', 'Um empurrão', 'Como faz'];

function Chat({ c, m, name, onClose, onLog, onGoals, onName, onHide, keepOpen }) {
  const [talk, setTalk] = useState(() => [{ text: `${hello(c)} ${m ? 'Vamos conversar? Pode perguntar.' : 'Que bom que você veio. Pode perguntar.'}` }]);
  const [group, setGroup] = useState(GROUPS[0]);
  const [text, setText] = useState('');
  const [renaming, setRenaming] = useState(false);
  const seed = useRef(0);
  const end = useRef();
  // Mostra a última pergunta no alto, com a resposta logo abaixo.
  useEffect(() => {
    const box = end.current, asked = box && [...box.querySelectorAll('.bd-me')].pop();
    if (asked) box.scrollTop = asked.offsetTop - box.offsetTop;
  }, [talk]);

  const say = (question, out) => setTalk((t) => [...t, { me: true, text: question }, out]);
  const ask = (id, label) => say(label || TOPICS[id].q, reply(id, c, ++seed.current));
  function send(e) {
    e.preventDefault();
    const asked = text.trim();
    const out = answer(asked, c, ++seed.current);
    if (!out) return;
    say(asked, out);
    setText('');
  }
  function act(a) {
    if (a.ask) return ask(a.ask, a.label);
    // Fora da aba Leitura o painel de registro abre no lugar da conversa.
    if (keepOpen && (a.act === 'log' || (a.act === 'timer' && !c.reading[0]))) return onLog();
    onClose();
    if (a.go) go(a.go);
    else if (a.act === 'log') onLog();
    else if (a.act === 'goals') onGoals();
    else if (a.act === 'timer') c.reading[0] ? startTimer(c.reading[0].book_id) : onLog();
  }
  return (
    <Sheet title={name} onClose={onClose}>
      <div class="bd-talklog" aria-live="polite" ref={end}>
        {talk.map((x, k) => (x.me
          ? <div key={k} class="bd-me">{x.text}</div>
          : <div key={k} class="bd-it"><Art m={k ? Math.max(1, m) : m} size={34} /><div>
              <p dangerouslySetInnerHTML={{ __html: x.text }} />
              {x.actions?.length > 0 && <div class="bd-actions">{x.actions.map((a) => <button type="button" key={a.label} onClick={() => act(a)}>{a.label}</button>)}</div>}
            </div></div>))}
      </div>
        <div class="bd-ask">
          <div class="bd-groups" role="group" aria-label="Assuntos">{GROUPS.map((g) => <button type="button" key={g} class={g === group ? 'on' : ''} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
          <div class="bd-chips">{Object.entries(TOPICS).filter(([, t]) => t.group === group).map(([id, t]) => <button type="button" key={id} class="chip" onClick={() => ask(id)}>{t.q}</button>)}</div>
          <form class="bd-input" onSubmit={send}>
            <input value={text} maxLength={120} placeholder={`Fale com ${name}`} aria-label="Sua mensagem" onInput={(e) => setText(e.target.value)} />
            <button class="btn" disabled={!text.trim()}>Enviar</button>
          </form>
        </div>
      {renaming ? (
        <form class="bd-input" onSubmit={(e) => { e.preventDefault(); onName(e.target.nome.value.trim()); setRenaming(false); }}>
          <input name="nome" maxLength={20} defaultValue={name} aria-label="Nome da sua companheira" />
          <button class="btn">Salvar</button>
        </form>
      ) : (
        <div class="bd-prefs">
          <button type="button" class="btn link" onClick={() => setRenaming(true)}>Mudar o nome</button>
          <button type="button" class="btn link" onClick={onHide}>Esconder da tela</button>
        </div>
      )}
    </Sheet>
  );
}
