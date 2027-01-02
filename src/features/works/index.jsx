// Página de um livro publicado, leitura dos capítulos e avaliações.
import { useEffect, useState } from 'preact/hooks';
import { sb, q, me } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Avatar, Loading, Empty, useAsync, run, toast, confirmar } from '../../ui/index.jsx';
import { ReportSheet } from '../../ui/report.jsx';
import { status } from '../../lib/status.js';
import { PERSON } from '../feed/data.js';
import { ago } from '../feed/PostCard.jsx';
import { AiTag } from '../write/Ai.jsx';
import { READ_ONLY } from '../family/index.jsx';
import { WorkCover } from './List.jsx';
import { FIELDS, average } from './data.js';
import { sendToKindle } from '../../lib/epub.js';
import { Reading, ReadingLoading, useResume, paragraphs } from '../reader/reading.jsx';

const markKey = (id) => `lendo-obra-${me.id}-${id}`;
const readMark = (id) => { try { return Number(localStorage.getItem(markKey(id))) || 0; } catch { return 0; } };
const gone = <><Header title="Livro" /><Empty title="Livro indisponível">Ele saiu do ar ou não existe mais.</Empty></>;

const Stars = ({ value }) => <span class="wk-stars" role="img" aria-label={`${value} de 5 estrelas`}>{'★'.repeat(value)}<i>{'★'.repeat(5 - value)}</i></span>;

export function Work({ id }) {
  const [data, reload, error] = useAsync(async () => {
    const [work, chapters, reviews] = await Promise.all([
      q(sb.from('publications').select(FIELDS).eq('id', id).maybeSingle()),
      q(sb.from('publication_chapters').select('n,title').eq('publication_id', id).order('n')),
      q(sb.from('publication_reviews').select(`*, author:profiles!publication_reviews_user_id_fkey(${PERSON})`).eq('publication_id', id).order('updated_at', { ascending: false }).limit(100)),
    ]);
    return { work, chapters, reviews };
  }, [id]);
  const [reporting, setReporting] = useState(null);
  if (!data) return <><Header title="Livro" /><div class="page"><Loading error={error} onRetry={reload} /></div></>;
  const { work, chapters, reviews } = data;
  if (!work) return gone;
  const own = work.user_id === me.id;
  const mine = reviews.find((r) => r.user_id === me.id);
  const others = reviews.filter((r) => r.user_id !== me.id);
  const mark = Math.min(readMark(id), chapters.length);
  return (
    <>
      <Header title="Livro" />
      <div class="page">
        <div class="wk-head">
          <WorkCover work={work} big />
          <h2>{work.title} {work.ai && <AiTag />}</h2>
          <button type="button" class="btn link" onClick={() => go('/user/' + work.user_id)}>{work.author?.display_name}</button>
          <span class="muted">{work.ratings ? <><b class="wk-avg">★ {average(work)}</b> em {work.ratings} {work.ratings === 1 ? 'avaliação' : 'avaliações'}</> : 'Ainda sem avaliações'}{work.genre && ` · ${work.genre}`}</span>
        </div>
        {work.is_hidden && <p class="notice">Este livro está oculto para análise da administração.</p>}
        <p class="wk-synopsis">{work.synopsis}</p>
        {chapters.length > 0 && <button type="button" class="btn big" onClick={() => go(`/obra/${id}/${mark || 1}`)}>{mark ? `Continuar no capítulo ${mark}` : 'Começar a ler'}</button>}
        <h3>Capítulos</h3>
        {chapters.map((c) => (
          <button type="button" key={c.n} class="card row wk-chapter" onClick={() => go(`/obra/${id}/${c.n}`)}><span class="muted">{c.n}</span><span class="grow">{c.title || `Capítulo ${c.n}`}</span></button>
        ))}
        <h3>Avaliações</h3>
        {own ? <>
          {!reviews.length && <p class="muted">Quando alguém avaliar, aparece aqui e você recebe um aviso.</p>}
          <button type="button" class="btn ghost" onClick={() => go('/escrever/' + work.writing_id)}>Editar meu livro</button>
          <button type="button" class="btn ghost" onClick={() => run(async () => {
            const all = await q(sb.from('publication_chapters').select('n,title,content').eq('publication_id', id).order('n'));
            await sendToKindle({ title: work.title, author: work.author?.display_name, chapters: all.map((c) => ({ title: c.title, paras: paragraphs(c.content) })) });
          })}>Enviar para o Kindle</button>
        </> : status.social ? <ReviewForm work={work} review={mine} onDone={reload} /> : <p class="notice">{READ_ONLY}</p>}
        {(own ? reviews : others).map((r) => (
          <article key={r.id} class="card wk-review">
            <div class="row"><Avatar user={r.author} size={32} /><b class="grow">{r.author?.display_name}</b><span class="muted">{ago(r.updated_at)}</span></div>
            <Stars value={r.stars} />
            {r.comment && <p>{r.comment}</p>}
            <button type="button" class="btn link" onClick={() => setReporting({ review_id: r.id })}>Denunciar avaliação</button>
          </article>
        ))}
        {!own && <button type="button" class="btn link" onClick={() => setReporting({ publication_id: work.id })}>Denunciar livro</button>}
        {reporting && <ReportSheet title={reporting.review_id ? 'Denunciar avaliação' : 'Denunciar livro'} target={reporting} onClose={() => setReporting(null)} />}
      </div>
    </>
  );
}

function ReviewForm({ work, review, onDone }) {
  const [stars, setStars] = useState(review?.stars || 0);
  const [comment, setComment] = useState(review?.comment || '');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!stars) return toast('Toque nas estrelas para dar sua nota.', 'error');
    setBusy(true);
    await run(async () => {
      const values = { stars, comment: comment.trim() };
      await q(review ? sb.from('publication_reviews').update(values).eq('id', review.id)
        : sb.from('publication_reviews').insert({ publication_id: work.id, ...values }));
      toast(review ? 'Avaliação atualizada' : 'Obrigado por avaliar!');
      onDone();
    });
    setBusy(false);
  };
  const remove = async () => {
    if (!(await confirmar('Apagar sua avaliação?', 'Apagar'))) return;
    run(async () => { await q(sb.from('publication_reviews').delete().eq('id', review.id)); setStars(0); setComment(''); onDone(); });
  };
  return (
    <form class="card wk-form" onSubmit={send}>
      <b>{review ? 'Sua avaliação' : 'O que você achou?'}</b>
      <div class="wk-pick" role="radiogroup" aria-label="Nota">
        {[1, 2, 3, 4, 5].map((n) => <button type="button" role="radio" aria-checked={stars === n} aria-label={`${n} de 5`} key={n} class={n <= stars ? 'on' : ''} onClick={() => setStars(n)}>★</button>)}
      </div>
      <textarea maxLength={1000} value={comment} placeholder="Conte ao autor (opcional)" aria-label="Comentário" onInput={(e) => setComment(e.target.value)} />
      <button class="btn" disabled={busy}>{review ? 'Salvar' : 'Enviar avaliação'}</button>
      {review && <button type="button" class="btn link" onClick={remove}>Apagar avaliação</button>}
    </form>
  );
}

export function ReadWork({ id, n }) {
  const number = Number(n);
  const [data, reload, error] = useAsync(async () => {
    const [chapter, work, list] = await Promise.all([
      q(sb.from('publication_chapters').select('title,content').eq('publication_id', id).eq('n', number).maybeSingle()),
      q(sb.from('publications').select('title,chapters').eq('id', id).maybeSingle()),
      q(sb.from('publication_chapters').select('n,title').eq('publication_id', id).order('n')),
    ]);
    return { chapter, work, list, number };
  }, [id, n]);
  const current = data?.number === number ? data : null;
  useEffect(() => { if (current?.chapter) { try { localStorage.setItem(markKey(id), number); } catch { /* sem armazenamento */ } } }, [current]);
  useResume(`lendo-obra-pos-${me.id}-${id}`, number, !!current?.chapter);
  if (!current) return <ReadingLoading title="Lendo" error={error} onRetry={reload} />;
  const { chapter, work, list } = current;
  if (!chapter || !work) return gone;
  const turn = (i) => location.replace(`#/obra/${id}/${i + 1}`);
  return (
    <Reading book={work.title} titles={Array.from({ length: work.chapters }, (_, i) => list.find((c) => c.n === i + 1)?.title || '')}
      index={number - 1} paras={paragraphs(chapter.content)} onGo={turn}
      end={<button type="button" class="btn big" onClick={() => history.back()}>Terminei, quero avaliar</button>} />
  );
}

export const routes = [['/obra/:id', Work], ['/obra/:id/:n', ReadWork]];
