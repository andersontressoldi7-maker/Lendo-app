// Escrever o próprio livro: capítulos privados que salvam sozinhos.
import { sendToKindle } from '../../lib/epub.js';
import { paragraphs } from '../reader/reading.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Sheet, Icon, Loading, Empty, useAsync, run, toast, confirmar } from '../../ui/index.jsx';
import { draftKey, saveDraft } from '../feed/draft.js';
import { removeMedia } from '../feed/data.js';
import { Inspire } from './Inspire.jsx';
import { AiTag } from './Ai.jsx';
import { NewPlan, EditPlan } from './Plan.jsx';
import { STEPS, filled } from './fields.js';
import { PublishSheet } from './Publish.jsx';
import { ImportBook } from './Import.jsx';
import './write.css';

const count = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);
const words = (n) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'palavra' : 'palavras'}`;
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const keep = (key, value) => { try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch { /* sem armazenamento */ } };

export function MyWritings() {
  const [list, reload, error] = useAsync(() => q(sb.from('writings').select('id,title,ai,updated_at,writing_chapters(content)').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(50)), []);
  return (
    <>
      <Header title="Escrever meu livro" />
      <div class="page">
        <div class="wr-intro"><b>Sua história começa aqui</b><span>Escreva por capítulos, salve sem pensar nisso e peça uma ideia quando travar.</span></div>
        <button type="button" class="btn big" onClick={() => go('/escrever/novo')}><Icon name="plus" size={18} />Criar meu livro</button>
        <button type="button" class="btn ghost" onClick={() => go('/escrever/importar')}>Importar meu livro em PDF</button>
        <p class="muted center">Algumas perguntas ajudam você a entender a sua história antes de escrever.</p>
        {!list ? <Loading error={error} onRetry={reload} /> : list.map((w) => (
          <button type="button" key={w.id} class="card row wr-book" onClick={() => go('/escrever/' + w.id)}>
            <span class="wr-spine" aria-hidden="true"><Icon name="edit" size={20} /></span>
            <span class="grow"><b>{w.title} {w.ai && <AiTag />}</b><span class="muted">{w.writing_chapters.length} {w.writing_chapters.length === 1 ? 'capítulo' : 'capítulos'} · {words(w.writing_chapters.reduce((s, c) => s + count(c.content), 0))}</span></span>
          </button>
        ))}
      </div>
    </>
  );
}

export function Writing({ id }) {
  const [data, reload, error] = useAsync(async () => {
    const [book, chapters, pub] = await Promise.all([
      q(sb.from('writings').select('*').eq('id', id).maybeSingle()),
      q(sb.from('writing_chapters').select('id,title,content').eq('writing_id', id).order('id')),
      q(sb.from('publications').select('id,cover_url,updated_at').eq('writing_id', id).maybeSingle()),
    ]);
    return { book, chapters, pub };
  }, [id]);
  if (!data) return <><Header title="Meu livro" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  if (!data.book) return <><Header title="Meu livro" /><Empty title="Livro não encontrado">Ele pode ter sido apagado.</Empty></>;
  return <Book book={data.book} chapters={data.chapters} pub={data.pub} reload={reload} />;
}

function Book({ book, chapters, pub, reload }) {
  const [publishing, setPublishing] = useState(false);
  const [title, setTitle] = useState(book.title);
  const [synopsis, setSynopsis] = useState(book.synopsis);
  const [busy, setBusy] = useState(false);
  const [muse, setMuse] = useState(false);
  const ai = book.ai;
  const total = chapters.reduce((s, c) => s + count(c.content), 0);
  const saveInfo = () => {
    if (!title.trim()) return setTitle(book.title);
    run(() => q(sb.from('writings').update({ title: title.trim(), synopsis: synopsis.trim(), updated_at: new Date().toISOString() }).eq('id', book.id)));
  };
  const add = async () => {
    setBusy(true);
    await run(async () => {
      const row = await q(sb.from('writing_chapters').insert({ writing_id: book.id }).select('id').single());
      go(`/escrever/${book.id}/${row.id}`);
    });
    setBusy(false);
  };
  const present = () => {
    saveDraft(draftKey(null), { type: 'author', ai, aiLock: ai, text: `Estou escrevendo "${title.trim()}".\n\n${synopsis.trim()}`.trim(), book: null, pageNo: '', spoiler: false, dest: 'feed', options: [{ label: '' }, { label: '' }] });
    go('/compose?type=author');
  };
  const remove = async () => {
    if (!(await confirmar(`Apagar "${book.title}" e todos os capítulos${pub ? ', inclusive a publicação e as avaliações' : ''}? Não dá para desfazer.`, 'Apagar livro'))) return;
    run(async () => {
      await q(sb.from('writings').delete().eq('id', book.id));
      if (pub?.cover_url) await removeMedia(pub.cover_url);
      history.back();
    });
  };
  return (
    <>
      <Header title="Meu livro" />
      <div class="page">
        {ai && <p class="muted"><AiTag /> Este livro tem ajuda de inteligência artificial.</p>}
        <button type="button" class="card wr-plan" onClick={() => go(`/escrever/${book.id}/ficha`)}>
          <span class="wr-plan-head"><b>Ficha do livro</b><small>{filled(book.plan).length} de {STEPS.length} respondidas · Editar</small></span>
          {filled(book.plan).slice(0, 3).map((s) => <span key={s.key} class="wr-plan-line"><i>{s.short}</i>{book.plan[s.key]}</span>)}
          {!filled(book.plan).length && <span class="muted">Responda algumas perguntas para clarear a sua história.</span>}
        </button>
        <label class="field">Nome do livro<input value={title} maxLength={120} onInput={(e) => setTitle(e.target.value)} onBlur={saveInfo} /></label>
        <label class="field">Sinopse<textarea value={synopsis} maxLength={600} placeholder="Sobre o que é a sua história?" onInput={(e) => setSynopsis(e.target.value)} onBlur={saveInfo} /></label>
        <div class="row"><h2 class="grow">Capítulos</h2><span class="muted">{words(total)}</span></div>
        {!chapters.length && <p class="muted">Comece pelo primeiro. Não precisa sair perfeito: depois você arruma.</p>}
        {chapters.map((c, i) => (
          <button type="button" key={c.id} class="card row wr-book" onClick={() => go(`/escrever/${book.id}/${c.id}`)}>
            <span class="wr-num">{i + 1}</span>
            <span class="grow"><b>{c.title || `Capítulo ${i + 1}`}</b><span class="muted">{words(count(c.content))}</span></span>
            <Icon name="edit" size={18} />
          </button>
        ))}
        <button type="button" class="btn" disabled={busy} onClick={add}><Icon name="plus" size={18} />Novo capítulo</button>
        <button type="button" class="btn ghost" onClick={() => setMuse(true)}>Me dê uma inspiração</button>
        {muse && <Inspire onClose={() => setMuse(false)} plan={book.plan} />}
        <button type="button" class="btn" onClick={() => setPublishing(true)}>{pub ? 'Atualizar publicação' : 'Publicar livro'}</button>
        {pub && <button type="button" class="btn ghost" onClick={() => go('/obra/' + pub.id)}>Ver como os leitores veem</button>}
        <p class="muted">{pub ? 'O que você mudar aqui só aparece para os leitores depois de atualizar a publicação.' : 'Seus capítulos são privados até você publicar.'}</p>
        <button type="button" class="btn ghost" onClick={present}>Apresentar no feed</button>
        {total > 0 && <button type="button" class="btn ghost" onClick={() => run(() => sendToKindle({ title: title.trim() || book.title, author: me.display_name, chapters: chapters.map((c) => ({ title: c.title, paras: paragraphs(c.content) })) }))}>Enviar para o Kindle</button>}
        {publishing && <PublishSheet book={book} title={title.trim() || book.title} synopsis={synopsis} chapters={chapters} pub={pub} onClose={() => setPublishing(false)} onDone={reload} />}
        <button type="button" class="btn link" onClick={remove}>Apagar livro</button>
      </div>
    </>
  );
}

export function Chapter({ id, chapter }) {
  const [data, reload, error] = useAsync(() => Promise.all([
    q(sb.from('writing_chapters').select('*').eq('id', chapter).eq('writing_id', id).maybeSingle()),
    q(sb.from('writings').select('id,title,synopsis,plan,ai').eq('id', id).maybeSingle()),
  ]).then(([row, book]) => ({ row, book })), [chapter]);
  if (!data) return <><Header title="Capítulo" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  if (!data.row) return <><Header title="Capítulo" /><Empty title="Capítulo não encontrado">Ele pode ter sido apagado.</Empty></>;
  return <Editor key={data.row.id} row={data.row} book={data.book} />;
}

function Editor({ row, book }) {
  const [sheet, setSheet] = useState(false);
  const key = `lendo-escrita-${me.id}-${row.id}`;
  // Se o app fechou antes de salvar, a cópia do aparelho é a mais nova.
  const [start] = useState(() => { const local = load(key); return local && local.base === row.updated_at ? local : row; });
  const [title, setTitle] = useState(start.title);
  const [content, setContent] = useState(start.content);
  const [state, setState] = useState(start === row ? 'Salvo' : 'Salvando…');
  const latest = useRef();
  latest.current = { title, content };
  const saved = useRef({ title: row.title, content: row.content });
  const base = useRef(row.updated_at);
  const queue = useRef(Promise.resolve());
  const removed = useRef(false);
  const [muse, setMuse] = useState(false);
  const use = (idea) => setContent((c) => (c.trim() ? c.replace(/\s+$/, '') + '\n\n' : '') + idea + ' ');

  const flush = () => {
    queue.current = queue.current.then(async () => {
      const now = latest.current;
      if (removed.current || (now.title === saved.current.title && now.content === saved.current.content)) return setState('Salvo');
      try {
        const out = await q(sb.from('writing_chapters').update({ ...now, updated_at: new Date().toISOString() }).eq('id', row.id).select('updated_at').single());
        saved.current = now; base.current = out.updated_at;
        if (latest.current.title === now.title && latest.current.content === now.content) { keep(key, null); setState('Salvo'); }
        q(sb.from('writings').update({ updated_at: out.updated_at }).eq('id', row.writing_id)).catch(() => {});
      } catch { setState('Sem conexão: guardado no aparelho'); }
    });
    return queue.current;
  };
  useEffect(() => {
    if (title === saved.current.title && content === saved.current.content) return;
    keep(key, { title, content, base: base.current });
    setState('Salvando…');
    const t = setTimeout(flush, 1200);
    return () => clearTimeout(t);
  }, [title, content]);
  useEffect(() => {
    const hidden = () => { if (document.hidden) flush(); };
    document.addEventListener('visibilitychange', hidden);
    addEventListener('online', flush);
    return () => { document.removeEventListener('visibilitychange', hidden); removeEventListener('online', flush); flush(); };
  }, []);
  const remove = async () => {
    if (!(await confirmar('Apagar este capítulo? Não dá para desfazer.', 'Apagar capítulo'))) return;
    run(async () => {
      await queue.current;
      await q(sb.from('writing_chapters').delete().eq('id', row.id));
      removed.current = true; keep(key, null); history.back();
    });
  };
  return (
    <>
      <Header title="Escrevendo" right={<span class="wr-state" aria-live="polite">{state}</span>} />
      <div class="wr-editor">
        <input class="wr-title" value={title} maxLength={120} placeholder="Nome do capítulo" aria-label="Nome do capítulo" onInput={(e) => setTitle(e.target.value)} />
        <textarea class="wr-text" value={content} maxLength={60000} placeholder="Era uma vez…" aria-label="Texto do capítulo" onInput={(e) => setContent(e.target.value)} />
        <button type="button" class="btn ghost" onClick={() => setMuse(true)}>Me inspire</button>
        {filled(book?.plan).length > 0 && <button type="button" class="btn ghost" onClick={() => setSheet(true)}>Ver a ficha do livro</button>}
        {sheet && <Sheet title="Ficha do livro" onClose={() => setSheet(false)}><dl class="wr-sheet">{filled(book.plan).map((s) => <div key={s.key}><dt>{s.short}</dt><dd>{book.plan[s.key]}</dd></div>)}</dl></Sheet>}
        {muse && <Inspire onClose={() => setMuse(false)} onUse={use} plan={book?.plan} />}
        <div class="row"><span class="grow muted">{words(count(content))}</span><button type="button" class="btn link" onClick={remove}>Apagar capítulo</button></div>
      </div>
    </>
  );
}

export const routes = [['/escrever', MyWritings], ['/escrever/novo', NewPlan], ['/escrever/importar', ImportBook], ['/escrever/:id/ficha', EditPlan], ['/escrever/:id', Writing], ['/escrever/:id/:chapter', Chapter]];
