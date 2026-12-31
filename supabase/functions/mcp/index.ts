// Servidor MCP do Lendo: a IA da própria pessoa escreve livros na conta dela.
// Tudo o que passa por aqui fica marcado como feito com IA. Os livros são privados.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const MAX_BOOKS = 30, MAX_CHAPTERS = 80;

const str = (description: string, maxLength: number) => ({ type: 'string', description, maxLength });
const num = (description: string) => ({ type: 'integer', description });
const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) =>
  ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } });

const TOOLS = [
  tool('listar_livros', 'Lista os livros que a pessoa está escrevendo no Lendo, com a ficha (estilo, ideia, personagem, final) e os capítulos. Use a ficha para escrever do jeito que a pessoa quer.', {}),
  tool('criar_livro', 'Cria um livro privado. Ele fica marcado como feito com IA.', { titulo: str('Título', 120), sinopse: str('Sinopse', 600) }, ['titulo']),
  tool('adicionar_capitulo', 'Acrescenta um capítulo ao fim do livro.', { livro_id: num('Id do livro'), titulo: str('Título do capítulo', 120), texto: str('Texto do capítulo', 60000) }, ['livro_id', 'texto']),
  tool('ler_capitulo', 'Lê o texto de um capítulo.', { capitulo_id: num('Id do capítulo') }, ['capitulo_id']),
  tool('reescrever_capitulo', 'Substitui o texto de um capítulo. Leia antes para não perder o que a pessoa escreveu.', { capitulo_id: num('Id do capítulo'), titulo: str('Novo título', 120), texto: str('Novo texto completo', 60000) }, ['capitulo_id', 'texto']),
];

class Refused extends Error {}
const must = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};
const text = (value: unknown, max: number, name: string, required = false) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (required && !v) throw new Refused(`Informe ${name}.`);
  if (v.length > max) throw new Refused(`${name}: no máximo ${max} caracteres.`);
  return v;
};
const id = (value: unknown) => {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new Refused('Id inválido.');
  return n;
};
const touch = async (book: number, user: string) =>
  must(await db.from('writings').update({ ai: true, updated_at: new Date().toISOString() }).eq('id', book).eq('user_id', user));

async function call(user: string, name: string, a: Record<string, unknown>) {
  if (name === 'listar_livros') {
    const books = must(await db.from('writings').select('id,title,synopsis,plan,ai,writing_chapters(id,title)').eq('user_id', user).order('updated_at', { ascending: false }).limit(MAX_BOOKS * 2));
    return JSON.stringify(books);
  }
  if (name === 'criar_livro') {
    const title = text(a.titulo, 120, 'o título', true), synopsis = text(a.sinopse, 600, 'A sinopse');
    const { count } = await db.from('writings').select('id', { count: 'exact', head: true }).eq('user_id', user);
    if ((count ?? 0) >= MAX_BOOKS) throw new Refused(`Limite de ${MAX_BOOKS} livros.`);
    const row = must(await db.from('writings').insert({ user_id: user, title, synopsis, ai: true }).select('id').single());
    return `Livro criado com id ${row!.id}. Ele é privado e está marcado como feito com IA.`;
  }
  if (name === 'adicionar_capitulo') {
    const book = id(a.livro_id), content = text(a.texto, 60000, 'o texto', true), title = text(a.titulo, 120, 'O título');
    const found = must(await db.from('writings').select('id').eq('id', book).eq('user_id', user).maybeSingle());
    if (!found) throw new Refused('Livro não encontrado.');
    const { count } = await db.from('writing_chapters').select('id', { count: 'exact', head: true }).eq('writing_id', book);
    if ((count ?? 0) >= MAX_CHAPTERS) throw new Refused(`Limite de ${MAX_CHAPTERS} capítulos por livro.`);
    const row = must(await db.from('writing_chapters').insert({ writing_id: book, user_id: user, title, content }).select('id').single());
    await touch(book, user);
    return `Capítulo criado com id ${row!.id}.`;
  }
  if (name === 'ler_capitulo' || name === 'reescrever_capitulo') {
    const chapter = id(a.capitulo_id);
    const row = must(await db.from('writing_chapters').select('writing_id,title,content').eq('id', chapter).eq('user_id', user).maybeSingle());
    if (!row) throw new Refused('Capítulo não encontrado.');
    if (name === 'ler_capitulo') return JSON.stringify({ titulo: row.title, texto: row.content });
    const content = text(a.texto, 60000, 'o texto', true), title = text(a.titulo, 120, 'O título') || row.title;
    must(await db.from('writing_chapters').update({ title, content, updated_at: new Date().toISOString() }).eq('id', chapter).eq('user_id', user));
    await touch(row.writing_id, user);
    return 'Capítulo reescrito.';
  }
  throw new Refused('Ferramenta desconhecida.');
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const sha256 = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  const key = new URL(req.url).searchParams.get('key') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  if (!/^lnd_[0-9a-f]{64}$/.test(key)) return json({ error: 'Chave inválida.' }, 403);
  const owner = await db.rpc('mcp_user', { key_hash: await sha256(key) });
  if (owner.error) return json({ error: 'Falha ao conferir a chave.' }, 500);
  if (!owner.data) return json({ error: 'Chave inválida ou desligada.' }, 403);

  let msg;
  try {
    const body = await req.text();
    if (body.length > 200_000) return json({ error: 'Pedido grande demais.' }, 413);
    msg = JSON.parse(body);
  } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }, 400); }
  if (msg?.id === undefined) return new Response(null, { status: 202 }); // aviso, sem resposta
  const ok = (result: unknown) => json({ jsonrpc: '2.0', id: msg.id, result });

  if (msg.method === 'initialize') {
    return ok({ protocolVersion: msg.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'lendo', version: '1.0.0' },
      instructions: 'Ajude a pessoa a escrever o livro dela no Lendo. Escreva só obras originais, nunca copie textos de outros autores, e mantenha o conteúdo adequado a adolescentes. Os livros são privados.' });
  }
  if (msg.method === 'ping') return ok({});
  if (msg.method === 'tools/list') return ok({ tools: TOOLS });
  if (msg.method === 'tools/call') {
    try {
      return ok({ content: [{ type: 'text', text: await call(owner.data, msg.params?.name, msg.params?.arguments || {}) }] });
    } catch (e) {
      if (!(e instanceof Refused)) console.error(e instanceof Error ? e.message : e);
      return ok({ isError: true, content: [{ type: 'text', text: e instanceof Refused ? e.message : 'Não foi possível concluir. Tente de novo.' }] });
    }
  }
  return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Método não encontrado' } });
});
