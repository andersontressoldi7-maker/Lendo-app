// Leitura junto: o livro da vez, a minha posição e onde cada pessoa do grupo está.
import { useState } from 'preact/hooks';
import { sb, me, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Icon, Avatar, Cover, Progress, Sheet, Loading, useAsync, toast } from '../../ui/index.jsx';
import { ReadSheet, useOnRead } from '../shelf/ReadLog.jsx';
import { changeStatus } from '../shelf/data.js';
import { useBusy, dataBR } from './util.jsx';

const percentOf = (ub, total) => (ub.status === 'read' ? 100 : total ? Math.min(100, Math.round((ub.current_page * 100) / total)) : null);
const where = (ub, total) => (ub.status === 'read' ? 'Terminou' : ub.current_page ? `Pág. ${ub.current_page}${total ? ` • ${percentOf(ub, total)}%` : ''}` : 'Começando');

const Person = ({ p, total }) => (
  <button type="button" class="g-pos" onClick={() => go('/user/' + p.user_id)}>
    <Avatar user={p.profile} size={32} />
    <span class="grow">
      <span class="g-pos-head"><b class="g-clip">{p.user_id === me.id ? 'Você' : p.profile.display_name}</b><span class="muted">{where(p, total)}</span></span>
      {total && <Progress value={percentOf(p, total)} />}
    </span>
  </button>
);

/** `member` é a minha linha em group_members (ou nada). `onChange` atualiza o progresso do grupo. */
export function Together({ g, member, progress, onChange }) {
  const book = g.books;
  const total = book.total_pages;
  const [data, reload, error] = useAsync(async () => {
    if (!member) return { people: [], mine: null, count: 0 };
    const rows = await q(sb.from('group_members').select('user_id,profile:profiles!group_members_user_id_fkey(id,username,display_name,avatar_url)')
      .eq('group_id', g.id).order('joined_at').limit(100));
    const marks = await q(sb.from('user_books').select('user_id,status,current_page').eq('book_id', book.id).in('user_id', rows.map((r) => r.user_id)));
    const people = marks.filter((m) => m.status === 'reading' || m.status === 'read')
      .flatMap((m) => rows.filter((r) => r.user_id === m.user_id && r.profile).map((r) => ({ ...m, profile: r.profile })))
      .sort((a, b) => (percentOf(b, total) ?? b.current_page) - (percentOf(a, total) ?? a.current_page));
    return { people, mine: marks.find((m) => m.user_id === me.id) || null, count: rows.length };
  }, [g.id, book.id, !!member]);
  const [sheet, setSheet] = useState(null); // 'log' | 'all'
  const [busy, act] = useBusy();
  const refresh = () => Promise.all([reload(), onChange()]);
  useOnRead(refresh);

  const join = () => act(async () => {
    await changeStatus('reading', data.mine, book);
    toast('Livro na sua estante. Boa leitura!');
    await refresh();
  });
  const mine = data?.mine;
  const started = data?.people || [];
  const waiting = data ? Math.max(0, data.count - started.length) : 0;

  return (
    <section class="card g-together">
      <button type="button" class="row g-item" onClick={() => go('/book/' + book.id)}>
        <Cover book={book} width={52} />
        <span class="grow">
          <span class="context g-block">Lendo juntos</span>
          <b class="g-block">{book.title}</b>
          {book.author && <span class="muted g-block">{book.author}</span>}
        </span>
      </button>
      <Progress value={progress} />
      <p class="muted">{g.goal_text ? `Meta: ${g.goal_text}${g.goal_due ? ` até ${dataBR(g.goal_due)}` : ''} • ` : ''}{progress}% lido pelo grupo</p>

      {member && (!data ? <Loading error={error} onRetry={reload} /> : (
        <>
          {mine?.status === 'read' ? <p class="notice">Você já terminou este livro. Que tal contar o que achou?</p>
            : mine?.status === 'reading' ? <button type="button" class="btn" onClick={() => setSheet('log')}><Icon name="book" size={18} />Registrar minha página</button>
              : <button type="button" class="btn" disabled={busy} onClick={join}><Icon name="plus" size={18} />Vou ler junto</button>}
          {started.length > 0 && (
            <div>
              <h3>Quem está onde</h3>
              {started.slice(0, 3).map((p) => <Person key={p.user_id} p={p} total={total} />)}
              {(started.length > 3 || waiting > 0) && <button type="button" class="btn ghost small g-all" onClick={() => setSheet('all')}>Ver todos</button>}
            </div>
          )}
          {!started.length && <p class="muted">Ninguém começou ainda. Seja a primeira pessoa.</p>}
        </>
      ))}

      {sheet === 'log' && <ReadSheet bookId={book.id} onClose={() => setSheet(null)} />}
      {sheet === 'all' && (
        <Sheet title="Quem está onde" onClose={() => setSheet(null)}>
          {started.map((p) => <Person key={p.user_id} p={p} total={total} />)}
          {waiting > 0 && <p class="muted">{waiting === 1 ? '1 pessoa ainda não começou.' : `${waiting} pessoas ainda não começaram.`}</p>}
        </Sheet>
      )}
    </section>
  );
}
