import { useEffect, useState } from 'preact/hooks';
import { sb, q, me, uploadImage } from '../../lib/sb.js';
import { back } from '../../lib/router.js';
import { Header, Icon, Cover, Loading, Sheet, toast, run, useAsync } from '../../ui/index.jsx';
import { BookPicker } from '../shelf/index.jsx';
import { removeMedia, friendly } from './data.js';

const TYPES = ['reaction', 'quote', 'review', 'milestone', 'poll'];
const HINT = { reaction: 'O que está achando da leitura agora, NOME?', quote: 'Copie o trecho que marcou você', review: 'Escreva sua resenha', milestone: 'Qual marco você alcançou?', poll: 'Faça sua pergunta' };
const PollIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M11 6h10M11 18h10" /></svg>
);

export function Compose({ group: groupParam, book: bookParam, type: typeParam }) {
  const groupId = Number(groupParam) || null;
  const [type, setType] = useState(TYPES.includes(typeParam) ? typeParam : 'reaction');
  const [text, setText] = useState('');
  const [book, setBook] = useState(null);
  const [pageNo, setPage] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dest, setDest] = useState('group');
  const [options, setOptions] = useState([{ label: '' }, { label: '' }]);
  const [picker, setPicker] = useState(null); // 'post' ou índice da opção
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [group, , groupError] = useAsync(async () => groupId ? q(sb.from('groups').select('id,name,is_closed,allow_cross_post').eq('id', groupId).single()) : null, [groupId]);

  useEffect(() => {
    run(async () => {
      let found = null;
      if (bookParam) found = await q(sb.from('books').select('*').eq('id', bookParam).maybeSingle());
      else if (!groupId) found = (await q(sb.from('user_books').select('book:books(*)').eq('user_id', me.id).eq('status', 'reading').order('updated_at', { ascending: false }).limit(1)))[0]?.book;
      if (found) pick(found);
    });
  }, []);
  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function pick(b) {
    setBook(b);
    const ub = await run(() => q(sb.from('user_books').select('current_page').eq('user_id', me.id).eq('book_id', b.id).maybeSingle()));
    setPage(ub?.current_page ? String(ub.current_page) : '');
  }
  const setOption = (i, v) => setOptions((o) => o.map((x, j) => (j === i ? v : x)));
  const toggle = (t) => setType(type === t ? 'reaction' : t);
  const chooseFile = (e) => { setFile(e.target.files[0] || null); e.target.value = ''; };

  if (groupId && !group) return <><Header title="Novo Check-in" /><Loading error={groupError} /></>;
  const canCross = group && !group.is_closed && group.allow_cross_post;
  const filled = options.filter((o) => o.label.trim());
  const ready = !busy && (text.trim() || (file && type !== 'poll')) && (type !== 'poll' || filled.length >= 2);
  const pageInput = book && (
    <input type="number" inputMode="numeric" min="0" max={book.total_pages || undefined} value={pageNo} onInput={(e) => setPage(e.target.value)} />
  );

  async function publish() {
    if (spoiler && book && pageNo === '') return toast('Informe até qual página vai o spoiler.');
    if (book && pageNo !== '' && (!Number.isInteger(+pageNo) || +pageNo < 0 || (book.total_pages && +pageNo > book.total_pages))) return toast('Página inválida.');
    setBusy(true);
    let media = null;
    let post = null;
    await run(async () => {
      try {
        if (file) media = await uploadImage(file);
        const toGroup = groupId && dest !== 'feed';
        post = await q(sb.from('posts').insert({
          type, content: text.trim(), media_url: media, book_id: book?.id || null,
          page_number: book && pageNo !== '' ? +pageNo : null, has_spoiler: spoiler,
          group_id: toGroup ? groupId : null, share_globally: !!toGroup && dest === 'both' && canCross,
        }).select('id').single());
        if (type === 'poll') await q(sb.from('poll_options').insert(filled.map((o) => ({ post_id: post.id, label: o.label.trim(), book_id: o.book_id || null }))));
        toast('Publicado');
        // No feed, abre a publicação (a aba Seguindo não mostra os próprios posts); no grupo, volta para ele.
        if (groupId) back(); else location.replace('#/post/' + post.id);
      } catch (e) {
        if (post) await sb.from('posts').delete().eq('id', post.id);
        await removeMedia(media);
        throw new Error(friendly(e.message));
      }
    });
    setBusy(false);
  }

  return (
    <div class="fd-compose">
      <Header title="Novo Check-in" right={<button class="btn small" disabled={!ready} onClick={publish}>{busy ? 'Enviando…' : 'Postar'}</button>} />
      <textarea class="fd-write" autofocus placeholder={HINT[type].replace('NOME', me.display_name.split(' ')[0])} maxLength={400} value={text} onInput={(e) => setText(e.target.value)} aria-label="Texto" />
      <div class="page">
        <p class="muted fd-right">{text.length}/400</p>

        {type === 'poll' && (
          <div class="card fd-form">
            <b>Opções da enquete</b>
            {options.map((o, i) => (
              <div class="row" key={i}>
                {o.book && <Cover book={o.book} width={28} />}
                <input placeholder={'Opção ' + (i + 1)} maxLength={80} value={o.label} onInput={(e) => setOption(i, { ...o, label: e.target.value })} />
                {groupId && <button class="icon" onClick={() => setPicker(i)} aria-label="Escolher livro"><Icon name="book" /></button>}
                {options.length > 2 && <button class="icon" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label="Remover opção"><Icon name="close" /></button>}
              </div>
            ))}
            {options.length < 4 && <button class="btn ghost small" onClick={() => setOptions([...options, { label: '' }])}><Icon name="plus" size={16} />Adicionar opção</button>}
          </div>
        )}

        <div class="card row fd-item">
          {book ? <Cover book={book} width={34} /> : <Icon name="book" />}
          <div class="grow">
            <b>{book ? 'Lendo:' : 'Livro'}</b>
            <p class="muted">{book ? `${book.title}${book.author ? ` (${book.author})` : ''}${pageNo !== '' ? ` • Pág. ${pageNo}${book.total_pages ? ' / ' + book.total_pages : ''}` : ''}` : 'Nenhum livro escolhido'}</p>
          </div>
          <button class="fd-link" onClick={() => (book ? setEditing(true) : setPicker('post'))}>{book ? 'Editar' : '+ Escolher'}</button>
        </div>

        <div class="card fd-form fd-item">
          <label class="row">
            <span class="fd-warn"><Icon name="warn" /></span>
            <span class="grow"><b>Contém spoiler?</b><br /><span class="muted">{book ? '(Permite marcar até qual página)' : '(Borra o texto e a foto)'}</span></span>
            <input type="checkbox" class="fd-switch" role="switch" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
          </label>
          {spoiler && book && <label class="field">Spoiler até a página{pageInput}</label>}
        </div>

        <div class="card fd-form fd-item">
          <div class="row">
            <Icon name="camera" /><b class="grow">Foto do livro/trecho</b>
            {file ? <button class="fd-link" onClick={() => setFile(null)}>Remover</button>
              : <label class="fd-link">+ Adicionar<input type="file" accept="image/*" hidden onChange={chooseFile} /></label>}
          </div>
          {preview && <img class="fd-photo" src={preview} alt="Prévia da foto" />}
        </div>

        <label class="card row fd-item">
          <span>Postar em:</span>
          <select class="fd-select grow" value={dest} disabled={!group} onChange={(e) => setDest(e.target.value)}>
            {!group ? <option value="group">Feed Global</option> : <>
              <option value="group">Grupo {group.name}</option>
              {canCross && <option value="both">Feed Global & Grupo {group.name}</option>}
              {!group.is_closed && <option value="feed">Feed Global</option>}
            </>}
          </select>
        </label>
      </div>

      <div class="fd-toolbar">
        <label class="icon" aria-label="Foto"><Icon name="camera" /><input type="file" accept="image/*" hidden onChange={chooseFile} /></label>
        <button class={'icon fd-quote' + (type === 'quote' ? ' on' : '')} onClick={() => toggle('quote')} aria-label="Citação" aria-pressed={type === 'quote'}>99</button>
        <button class={'icon' + (type === 'poll' ? ' on' : '')} onClick={() => toggle('poll')} aria-label="Enquete" aria-pressed={type === 'poll'}><PollIcon /></button>
        <button class={'chip' + (spoiler ? ' on' : '')} onClick={() => setSpoiler(!spoiler)} aria-pressed={spoiler}>Spoiler</button>
        <button class={'chip' + (type === 'review' ? ' on' : '')} onClick={() => toggle('review')} aria-pressed={type === 'review'}>Resenha</button>
        <button class={'chip' + (type === 'milestone' ? ' on' : '')} onClick={() => toggle('milestone')} aria-pressed={type === 'milestone'}>Marco</button>
      </div>

      {editing && book && (
        <Sheet title={book.title} onClose={() => setEditing(false)}>
          <label class="field">Página atual{book.total_pages ? ` (de ${book.total_pages})` : ''}{pageInput}</label>
          <button class="btn" onClick={() => setEditing(false)}>Pronto</button>
          <button class="btn ghost" onClick={() => { setEditing(false); setPicker('post'); }}>Trocar livro</button>
          <button class="btn ghost" onClick={() => { setEditing(false); setBook(null); setPage(''); }}>Tirar livro</button>
        </Sheet>
      )}
      {picker !== null && <BookPicker onClose={() => setPicker(null)} onPick={(b) => {
        if (picker === 'post') pick(b); else setOption(picker, { label: b.title.slice(0, 80), book_id: b.id, book: b });
        setPicker(null);
      }} />}
    </div>
  );
}
