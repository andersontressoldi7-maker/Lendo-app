// "O que ler agora?": sorteia um livro da lista Quero Ler.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Sheet, Loading, Cover, useAsync, run, toast } from '../../ui/index.jsx';
import { changeStatus } from './data.js';

const SIZES = [
  ['', 'Qualquer', () => true],
  ['short', 'Até 200 pág.', (p) => p && p <= 200],
  ['medium', '201 a 400', (p) => p > 200 && p <= 400],
  ['long', 'Mais de 400', (p) => p > 400],
];
const any = (list, not) => {
  const pool = list.length > 1 ? list.filter((u) => u.book_id !== not) : list;
  return pool[Math.floor(Math.random() * pool.length)];
};

export function DrawSheet({ onClose }) {
  const [list, reload, error] = useAsync(() => q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).eq('status', 'want_to_read').order('updated_at', { ascending: false }).limit(500)), []);
  const [size, setSize] = useState('');
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const match = (key) => (list || []).filter((u) => SIZES.find(([k]) => k === key)[2](u.book.total_pages));
  const pool = match(size);
  const draw = (key, not) => setPicked(any(match(key), not) || null);

  async function begin() {
    setBusy(true);
    const ok = await run(async () => { await changeStatus('reading', picked, picked.book); return true; });
    setBusy(false);
    if (!ok) return;
    onClose(); toast('Boa leitura!'); go('/book/' + picked.book_id);
  }
  return (
    <Sheet title="O que ler agora?" onClose={onClose}>
      {!list ? <Loading error={error} onRetry={reload} /> : (
        <>
          <p class="muted">Sorteio entre os livros da sua lista Quero Ler. De que tamanho?</p>
          <div class="wrap">{SIZES.map(([k, label]) => <button type="button" key={k} class={'chip' + (k === size ? ' on' : '')} aria-pressed={k === size} onClick={() => { setSize(k); setPicked(null); }}>{label}</button>)}</div>
          {picked && (
            <div class="card row rv-pick" key={picked.book_id}>
              <Cover book={picked.book} width={72} />
              <span class="grow"><strong class="st-title">{picked.book.title}</strong><span class="muted st-block">{[picked.book.author, picked.book.total_pages && `${picked.book.total_pages} pág.`].filter(Boolean).join(' · ')}</span></span>
            </div>
          )}
          {!pool.length && <p class="muted">Nenhum livro da sua lista tem esse tamanho.</p>}
          {picked && <button type="button" class="btn big" disabled={busy} onClick={begin}>Começar a ler este</button>}
          <button type="button" class={'btn' + (picked ? ' ghost' : ' big')} disabled={!pool.length || busy} onClick={() => draw(size, picked?.book_id)}>{picked ? 'Sortear outro' : 'Sortear'}</button>
        </>
      )}
    </Sheet>
  );
}
