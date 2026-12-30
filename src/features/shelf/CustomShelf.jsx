import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, Loading, Empty, useAsync, confirmar, run } from '../../ui/index.jsx';
import { SIZE, usePages } from './data.js';
import { BookRow, More } from './parts.jsx';
import { BookPicker } from './search.jsx';

export function CustomShelf({ id }) {
  const [shelf, reload, error] = useAsync(() => q(sb.from('shelves').select('*').eq('id', id).maybeSingle()), [id]);
  const [picking, setPicking] = useState(false);
  const list = usePages((last) => {
    let query = sb.from('shelf_books').select('book_id, book:books(*)').eq('shelf_id', id).order('book_id', { ascending: false }).limit(SIZE);
    if (last) query = query.lt('book_id', last.book_id);
    return q(query);
  }, [id]);
  const mine = shelf?.user_id === me.id;

  async function add(book) {
    await q(sb.from('shelf_books').upsert({ shelf_id: shelf.id, book_id: book.id }, { onConflict: 'shelf_id,book_id', ignoreDuplicates: true }));
    setPicking(false);
    list.reload();
  }
  async function remove(book) {
    if (!await confirmar(`Tirar "${book.title}" desta estante?`, 'Tirar')) return;
    await run(async () => { await q(sb.from('shelf_books').delete().eq('shelf_id', id).eq('book_id', book.id)); list.reload(); });
  }
  async function destroy() {
    if (!await confirmar('Excluir esta estante? Os livros continuam salvos.', 'Excluir estante')) return;
    await run(async () => { await q(sb.from('shelves').delete().eq('id', id)); go('/shelf'); });
  }

  return (
    <>
      <Header title={shelf?.name || 'Estante'} />
      <div class="page">
        {!shelf ? (shelf === null ? <Empty title="Estante não encontrada" /> : <Loading error={error} onRetry={reload} />) : (
          <>
            {mine && <button type="button" class="btn" onClick={() => setPicking(true)}><Icon name="plus" size={18} />Adicionar livro</button>}
            {!list.items ? <Loading error={list.error} onRetry={list.reload} /> : !list.items.length ? <Empty title="Estante vazia">Nenhum livro aqui ainda.</Empty>
              : list.items.map(({ book }) => (
                <BookRow key={book.id} book={book} onClick={() => go('/book/' + book.id)}>
                  {mine && <button type="button" class="icon" aria-label="Tirar da estante" onClick={() => remove(book)}><Icon name="close" size={18} /></button>}
                </BookRow>
              ))}
            <More list={list} />
            {mine && <button type="button" class="btn ghost" onClick={destroy}>Excluir estante</button>}
            {picking && <BookPicker onPick={add} onClose={() => setPicking(false)} />}
          </>
        )}
      </div>
    </>
  );
}
