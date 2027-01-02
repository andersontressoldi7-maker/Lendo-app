// Junta o que a companheira precisa saber sobre a pessoa. Guarda por 2 minutos para não repetir consultas.
import { sb, me, q } from '../../lib/sb.js';
import { year } from './data.js';
import { loadGoals } from './goals-data.js';
import { context } from './buddy-brain.js';
import { level } from './Journey.jsx';
import { localName, keepName, localStyle, keepStyle } from './buddy-name.js';

const total = async (query) => { const { count } = await query; return count || 0; };
const head = (table, col) => sb.from(table).select(col, { count: 'exact', head: true });

async function social() {
  const mine = await q(sb.from('posts').select('id,parent_post_id').eq('user_id', me.id).order('id', { ascending: false }).limit(200));
  const ids = mine.map((p) => p.id);
  const [likes, comments, following, followers, groups] = await Promise.all([
    ids.length ? total(head('post_likes', 'post_id').in('post_id', ids).neq('user_id', me.id)) : 0,
    ids.length ? total(head('posts', 'id').in('parent_post_id', ids).neq('user_id', me.id)) : 0,
    total(head('follows', 'following_id').eq('follower_id', me.id)),
    total(head('follows', 'follower_id').eq('following_id', me.id)),
    total(head('group_members', 'group_id').eq('user_id', me.id)),
  ]);
  return { posts: mine.filter((p) => !p.parent_post_id).length, likes, comments, following, followers, groups };
}

async function load() {
  const soft = (p, other) => p.catch(() => other);
  const [goals, log, ub, quotes, prefs, stats, people] = await Promise.all([
    loadGoals(year()),
    q(sb.from('reading_log').select('day,pages,minutes').eq('user_id', me.id).order('day', { ascending: false }).limit(1000)),
    q(sb.from('user_books').select('*, book:books(*)').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(1000)),
    soft(q(sb.from('quotes').select('content,book:books(title)').eq('user_id', me.id).limit(200)), []),
    soft(q(sb.from('reading_prefs').select('genres,buddy_name,buddy_style').eq('user_id', me.id).maybeSingle()), null),
    soft(q(sb.rpc('reading_stats')), null),
    soft(social(), null),
  ]);
  if (prefs?.buddy_name && prefs.buddy_name !== localName()) keepName(prefs.buddy_name);
  if (prefs?.buddy_style && JSON.stringify(prefs.buddy_style) !== JSON.stringify(localStyle())) keepStyle(prefs.buddy_style);
  const xp = stats?.xp ?? null;
  return context({ goals, log: new Map(log.map((r) => [r.day, r])), ub, quotes, xp, lv: xp === null ? null : level(xp),
    chosen: prefs?.genres || [], social: people, you: (me.display_name || '').trim().split(/\s+/)[0] });
}

let cache = null;
export function buddyData() {
  if (!cache || cache.user !== me.id || Date.now() - cache.at > 120000) {
    const entry = { user: me.id, at: Date.now(), data: load() };
    entry.data.catch(() => { if (cache === entry) cache = null; });
    cache = entry;
  }
  return cache.data;
}
export const forgetBuddy = () => { cache = null; };
addEventListener('leitura', forgetBuddy);
