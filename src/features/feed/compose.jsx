import { status } from '../../lib/status.js';
import { READ_ONLY } from '../family/index.jsx';
import { fail } from '../../ui/validate.js';
import { useEffect, useState } from 'preact/hooks';
import { sb, q, me, uploadImage } from '../../lib/sb.js';
import { go, back } from '../../lib/router.js';
import { Header, Icon, Cover, Loading, Empty, Sheet, toast, run, useAsync } from '../../ui/index.jsx';
import { BookPicker } from '../shelf/index.jsx';
import { removeMedia, friendly, forget } from './data.js';
import { draftKey, readDraft, saveDraft } from './draft.js';
import { syncPage } from '../shelf/data.js';

const TYPES = ['reaction', 'quote', 'review', 'milestone', 'poll', 'author'];
const HINT = { reaction: 'O que está achando da leitura agora, NOME?', quote: 'Copie o trecho que marcou você', review: 'Escreva sua resenha', author: 'Apresente seu livro: o título, sobre o que é e o que você quer que o leitor saiba', milestone: 'Qual marco você alcançou?', poll: 'Faça sua pergunta' };
const PollIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M11 6h10M11 18h10" /></svg>
);

export function Compose(props) {
  if (!status.social) return <><Header title="Publicar" /><div class="page"><p class="notice">{READ_ONLY}</p><button class="btn" onClick={() => go('/family')}>Ativar monitoramento</button></div></>;
  return <Editor {...props} />;
}

function Editor({ group: groupParam, book: bookParam, type: typeParam }) {
  const groupId = Number(groupParam) || null;
  const key = draftKey(groupId);
  const [draft] = useState(() => readDraft(key));
  // Um livro vindo na rota vale mais que o do rascunho.
  const draftBook = draft && (!bookParam || String(draft.book?.id) === String(bookParam));
  const startType = TYPES.includes(typeParam) ? typeParam : draft?.type || 'reaction';
  const startDest = groupId ? 'g:' + groupId : 'feed';
  const [type, setType] = useState(startType);
  const [text, setText] = useState(draft?.text || '');
  const [book, setBook] = useState(draftBook ? draft.book : null);
  const [pageNo, setPage] = useState(draftBook ? draft.pageNo : '');
  const [spoiler, setSpoiler] = useState(!!draft?.spoiler);
  const fromAi = !!draft?.aiLock; // veio de um livro escrito por IA
  const [ai, setAi] = useState(fromAi);
  const [file, setFile] = useState(draft?.file || null);
  const [preview, setPreview] = useState('');
  const [dest, setDest] = useState(draft?.dest || startDest);
  const [official, setOfficial] = useState(!!draft?.official);
  const [options, setOptions] = useState(draft?.options || [{ label: '' }, { label: '' }]);
  const [picker, setPicker] = useState(null); // 'post' ou índice da opção
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [groups, reloadGroups, groupsError] = useAsync(async () => (await q(sb.from('group_members')
    .select('group:groups(id,name,is_closed,allow_cross_post)').eq('user_id', me.id).eq('is_muted', false)))
    .map((m) => m.group).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)), []);
  const dirty = !!(text || file || spoiler || options.some((o) => o.label));

  useEffect(() => { saveDraft(key, dirty ? { type, text, book, pageNo, spoiler, file, dest, options, ai, aiLock: fromAi, official } : null); },
    [type, text, book, pageNo, spoiler, file, dest, options, ai, official]);
  useEffect(() => {
    if (draftBook) return;
    run(async () => {
      let found = null;
      if (bookParam) found = await q(sb.from('books').select('*').eq('id', bookParam).maybeSingle());
      else if (!groupId && startType !== 'author') found = (await q(sb.from('user_books').select('book:books(*)').eq('user_id', me.id).eq('status', 'reading').order('updated_at', { ascending: false }).limit(1)))[0]?.book;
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

  const routeGroup = groups?.find((g) => g.id === groupId);
  if (groupId && !routeGroup) {
    return <><Header title="Novo Check-in" />{groups
      ? <Empty title="Você não pode publicar neste grupo">Entre no grupo ou peça à moderação para liberar.</Empty>
      : <Loading error={groupsError} onRetry={reloadGroups} />}</>;
  }
  // Aberto a partir de um grupo fechado: o texto só pode ficar nele.
  const locked = !!routeGroup?.is_closed;
  const places = locked ? [] : [['feed', 'Feed Global']];
  for (const g of locked ? [routeGroup] : groups || []) {
    places.push(['g:' + g.id, 'Grupo ' + g.name]);
    if (!g.is_closed && g.allow_cross_post) places.push(['b:' + g.id, `Feed Global & Grupo ${g.name}`]);
  }
  const target = places.some(([v]) => v === dest) ? dest : places.some(([v]) => v === startDest) ? startDest : places[0][0];
  const [kind, targetId] = target.split(':');
  const toGroup = kind === 'feed' ? null : Number(targetId);
  const clear = () => {
    setText(''); setSpoiler(false); setFile(null); setDest(startDest); setOfficial(false); setOptions([{ label: '' }, { label: '' }]);
  };
  const filled = options.filter((o) => o.label.trim());
  const ready = !busy && (text.trim() || (file && type !== 'poll')) && (type !== 'poll' || filled.length >= 2);
  const pageInput = book && (
    <input data-f="pagina" type="number" inputMode="numeric" min="0" max={book.total_pages || undefined} value={pageNo} onInput={(e) => setPage(e.target.value)} />
  );

  async function publish() {
    if (!busy && !ready) {
      if (type === 'poll' && filled.length < 2) return fail(`[data-f=opcao${options[0].label.trim() ? 1 : 0}]`, 'A enquete precisa de pelo menos 2 opções preenchidas.');
      return fail('.fd-write', type === 'poll' ? 'Escreva a pergunta da enquete.' : 'Escreva algo ou adicione uma foto antes de postar.');
    }
    // Grupos ainda carregando: não publica no lugar errado.
    if (dest !== 'feed' && !groups) return toast(groupsError || 'Carregando seus grupos…');
    if (spoiler && book && pageNo === '') return fail('[data-f=pagina]', 'Informe até qual página vai o spoiler. Assim quem não chegou lá não vê.');
    if (book && pageNo !== '' && (!Number.isInteger(+pageNo) || +pageNo < 0 || (book.total_pages && +pageNo > book.total_pages))) return fail('[data-f=pagina]', `Digite uma página de 0 a ${book.total_pages || 20000}.`);
    setBusy(true);
    let media = null;
    let post = null;
    await run(async () => {
      try {
        if (file) media = await uploadImage(file);
        post = await q(sb.from('posts').insert({
          type, content: text.trim(), media_url: media, book_id: book?.id || null,
          page_number: book && pageNo !== '' ? +pageNo : null, has_spoiler: spoiler, ai: fromAi || (type === 'author' && ai),
          group_id: toGroup, share_globally: kind === 'b',
          // Só a administração envia a coluna, e só no Feed Global (o banco também confere).
          ...(status.admin && official && !toGroup && { official: true }),
        }).select('id').single());
        if (type === 'poll') await q(sb.from('poll_options').insert(filled.map((o) => ({ post_id: post.id, label: o.label.trim(), book_id: o.book_id || null }))));
        saveDraft(key, null);
        forget();
        toast('Publicado');
        // O check-in avança minha página na estante; se falhar, a publicação continua.
        if (book && pageNo !== '') await syncPage(book.id, +pageNo).catch(() => toast('Publicado, mas sua página não foi atualizada.'));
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
      <Header title="Novo Check-in" right={<button class="btn small" disabled={busy} onClick={publish}>{busy ? 'Enviando…' : 'Postar'}</button>} />
      <textarea class="fd-write" autofocus placeholder={HINT[type].replace('NOME', me.display_name.split(' ')[0])} maxLength={2000} value={text} onInput={(e) => setText(e.target.value)} aria-label="Texto" />
      <div class="page">
        <div class="row">
          <span class="grow">{dirty && <button class="fd-link" onClick={clear}>Limpar rascunho</button>}</span>
          <span class="muted">{text.length}/2000</span>
        </div>

        {type === 'poll' && (
          <div class="card fd-form">
            <b>Opções da enquete</b>
            {options.map((o, i) => (
              <div class="row" key={i}>
                {o.book && <Cover book={o.book} width={28} />}
                <input data-f={'opcao' + i} placeholder={'Opção ' + (i + 1)} maxLength={80} value={o.label} onInput={(e) => setOption(i, { ...o, label: e.target.value })} />
                {toGroup && <button class="icon" onClick={() => setPicker(i)} aria-label="Escolher livro"><Icon name="book" /></button>}
                {options.length > 2 && <button class="icon" onClick={() => setOptions(options.filter((_, j) => j !== i))} aria-label="Remover opção"><Icon name="close" /></button>}
              </div>
            ))}
            {options.length < 4 && <button class="btn ghost small" onClick={() => setOptions([...options, { label: '' }])}><Icon name="plus" size={16} />Adicionar opção</button>}
          </div>
        )}

        <div class="card row fd-item">
          {book ? <Cover book={book} width={34} /> : <Icon name="book" />}
          <div class="grow">
            <b>{type === 'author' ? 'Seu livro' : book ? 'Lendo:' : 'Livro'}</b>
            <p class="muted">{book ? `${book.title}${book.author ? ` (${book.author})` : ''}${pageNo !== '' ? ` • Pág. ${pageNo}${book.total_pages ? ' / ' + book.total_pages : ''}` : ''}` : 'Nenhum livro escolhido'}</p>
          </div>
          <button class="fd-link" onClick={() => (book ? setEditing(true) : setPicker('post'))}>{book ? 'Editar' : '+ Escolher'}</button>
        </div>

        {(type === 'author' || fromAi) && (
          <label class="card check fd-item"><input type="checkbox" checked={ai} disabled={fromAi} onChange={(e) => setAi(e.target.checked)} />Este livro teve ajuda de IA</label>
        )}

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
          <select class="fd-select grow" value={target} onChange={(e) => setDest(e.target.value)}>
            {places.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
        {status.admin && !toGroup && (
          <label class="card check fd-item"><input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} />Publicar com Lendo · Moderadores</label>
        )}
        {groupsError && !groups && <Loading error={groupsError} onRetry={reloadGroups} />}
      </div>

      <div class="fd-toolbar">
        <label class="icon" aria-label="Tirar foto"><Icon name="camera" /><input type="file" accept="image/*" capture="environment" hidden onChange={chooseFile} /></label>
        <button class={'icon fd-quote' + (type === 'quote' ? ' on' : '')} onClick={() => toggle('quote')} aria-label="Citação" aria-pressed={type === 'quote'}>99</button>
        <button class={'icon' + (type === 'poll' ? ' on' : '')} onClick={() => toggle('poll')} aria-label="Enquete" aria-pressed={type === 'poll'}><PollIcon /></button>
        <button class={'chip' + (spoiler ? ' on' : '')} onClick={() => setSpoiler(!spoiler)} aria-pressed={spoiler}>Spoiler</button>
        <button class={'chip' + (type === 'review' ? ' on' : '')} onClick={() => toggle('review')} aria-pressed={type === 'review'}>Resenha</button>
        <button class={'chip' + (type === 'milestone' ? ' on' : '')} onClick={() => toggle('milestone')} aria-pressed={type === 'milestone'}>Marco</button>
        <button class={'chip' + (type === 'author' ? ' on' : '')} onClick={() => toggle('author')} aria-pressed={type === 'author'}>Sou autor</button>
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
