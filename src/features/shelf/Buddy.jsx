// A companheira de leitura: a capivara do topo da aba Leitura e a conversa com ela.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Sheet, Loading, useAsync, toast } from '../../ui/index.jsx';
import { day } from './data.js';
import { capivara } from './buddy-art.js';
import { context, mood, phrases, reply, answer, TOPICS } from './buddy-brain.js';
import { startTimer } from './ReadLog.jsx';
import { level } from './Journey.jsx';
import './buddy.css';

const NAME = 'lendo.bicho.nome', HIDDEN = 'lendo.bicho.oculto';
const get = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* sem armazenamento */ } };

const load = () => Promise.all([
  q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(1000)),
  q(sb.from('quotes').select('content,book:books(title)').eq('user_id', me.id).limit(200)).catch(() => []),
]);

const Art = ({ m, size }) => <span class="bd-art" style={{ width: size + 'px' }} dangerouslySetInnerHTML={{ __html: capivara(m) }} />;

/** `data` vem da própria aba Leitura; os livros todos são buscados aqui. */
export function Buddy({ goals, log, now, finished, xp, onLog, onGoals }) {
  const [name, setName] = useState(() => get(NAME) || 'Paçoca');
  const [hidden, setHidden] = useState(() => !!get(HIDDEN));
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [all, , error] = useAsync(load, [log.size, log.get(day())?.pages]);
  // Enquanto a estante inteira não chega, usa o que a tela já tem.
  const basic = [...now, ...finished.map((u) => ({ ...u, status: 'read' }))];
  const c = context({ goals, log, ub: all?.[0] || basic, quotes: all?.[1] || [], xp, lv: xp === null ? null : level(xp) });
  const lines = phrases(c, name);
  const m = mood(c);
  const show = (v) => { set(HIDDEN, v ? '' : '1'); setHidden(!v); };
  if (hidden) return <button type="button" class="btn link bd-back" onClick={() => show(true)}>Chamar {name} de volta</button>;
  return (
    <section class="bd">
      <button type="button" class={'bd-pet m' + m} onClick={() => setI(i + 1)} aria-label={`${name}. Tocar para ouvir outra coisa`}><Art m={m} size={88} /></button>
      <div class="bd-bubble">
        <p aria-live="polite" dangerouslySetInnerHTML={{ __html: lines[i % lines.length] }} />
        <div class="bd-foot"><b>{name}</b><button type="button" class="bd-talk" onClick={() => setOpen(true)}>Conversar</button></div>
      </div>
      {open && (
        <Chat c={c} m={m} name={name} loading={!all && !error} onClose={() => setOpen(false)} onLog={onLog} onGoals={onGoals}
          onName={(v) => { set(NAME, v); setName(v || 'Paçoca'); }} onHide={() => { setOpen(false); show(false); toast('Pronto. Dá para chamar de volta no topo da aba Leitura.'); }} />
      )}
    </section>
  );
}

const GROUPS = ['Minha leitura', 'Meus livros', 'Um empurrão', 'Como faz'];

function Chat({ c, m, name, loading, onClose, onLog, onGoals, onName, onHide }) {
  const [talk, setTalk] = useState([{ text: m ? 'Oi! O que você quer saber?' : 'Que bom que você veio. O que você quer saber?' }]);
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
      {loading ? <Loading /> : (
        <div class="bd-ask">
          <div class="bd-groups" role="group" aria-label="Assuntos">{GROUPS.map((g) => <button type="button" key={g} class={g === group ? 'on' : ''} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
          <div class="bd-chips">{Object.entries(TOPICS).filter(([, t]) => t.group === group).map(([id, t]) => <button type="button" key={id} class="chip" onClick={() => ask(id)}>{t.q}</button>)}</div>
          <form class="bd-input" onSubmit={send}>
            <input value={text} maxLength={120} placeholder="Ou escreva sua pergunta" aria-label="Sua pergunta" onInput={(e) => setText(e.target.value)} />
            <button class="btn" disabled={!text.trim()}>Enviar</button>
          </form>
        </div>
      )}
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
