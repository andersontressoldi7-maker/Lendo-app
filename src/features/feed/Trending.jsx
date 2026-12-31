// "Em alta": livros com mais publicações nos últimos 7 dias; curtidas e comentários desempatam.
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Cover, useAsync } from '../../ui/index.jsx';
import { onlyPublic } from './data.js';

export function Trending() {
  const [top] = useAsync(async () => {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const rows = await q(onlyPublic(sb.from('posts').select('book_id,likes_count,replies_count,book:books!posts_book_id_fkey(id,title,author,cover_url)')
      .not('book_id', 'is', null).is('parent_post_id', null).gte('created_at', since)).order('likes_count', { ascending: false }).limit(200));
    const sum = new Map();
    for (const r of rows) {
      if (!r.book) continue;
      const item = sum.get(r.book_id) || { book: r.book, score: 0, posts: 0 };
      item.score += 3 + r.likes_count + 2 * r.replies_count;
      item.posts++;
      sum.set(r.book_id, item);
    }
    return [...sum.values()].sort((a, b) => b.posts - a.posts || b.score - a.score).slice(0, 8);
  }, []);
  if (!top?.length) return null; // sem nada na semana (ou sem conexão): o feed fala por si
  return (
    <section class="trend">
      <h2>🔥 Em alta esta semana</h2>
      <div class="trend-row">
        {top.map(({ book, posts }, i) => (
          <button type="button" class="trend-item" key={book.id} onClick={() => go('/book/' + book.id)}>
            <span class="trend-cover"><Cover book={book} width={80} /><b class="trend-rank">{i + 1}</b></span>
            <span class="trend-title">{book.title}</span>
            <span class="muted">{posts} {posts === 1 ? 'publicação' : 'publicações'}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
