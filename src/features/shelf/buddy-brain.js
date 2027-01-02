// O que a Paçoca sabe dizer. Sem IA: só contas e frases prontas em cima dos dados da própria pessoa.
import { day, percent } from './data.js';
import { streaks } from './goals-data.js';
import { pace, duration, summarize } from './insights.js';
import { words, score } from '../../lib/fuzzy.js';

const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
const pages = (v) => n(v, 'página', 'páginas');
const books = (v) => n(v, 'livro', 'livros');
const days = (v) => n(v, 'dia', 'dias');
const noon = (back = 0) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return d; };
const sum = (list, f) => list.reduce((s, x) => s + (f(x) || 0), 0);
/** Linhas do registro entre `from` e `to` dias atrás (inclusive). */
const span = (c, from, to) => Array.from({ length: to - from + 1 }, (_, i) => c.log.get(day(noon(from + i)))).filter(Boolean);

/** Tudo que as respostas usam, calculado uma vez. `ub` = linhas de user_books com o livro. */
export function context({ goals, log, ub, quotes = [], xp = null, lv = null }) {
  const rows = [...log.values()];
  const run = streaks([...log.keys()]);
  const today = log.get(day());
  const last = rows.map((r) => r.day).filter((d) => d <= day()).sort().pop();
  const idle = last ? Math.round((noon() - new Date(last + 'T12:00:00')) / 864e5) : null;
  const y = String(new Date().getFullYear());
  const by = (s) => ub.filter((u) => u.status === s && u.book);
  const read = by('read');
  const readYear = read.filter((u) => u.finished_at?.startsWith(y));
  return { goals, log, rows, run, today, idle, reading: by('reading'), want: by('want_to_read'), read, readYear, quotes, xp, lv };
}

/** 0 triste, 1 tranquila, 2 muito feliz. */
export const mood = (c) => (!c.today && c.idle !== null && !c.run.current ? 0 : c.today || c.run.current >= 5 ? 2 : 1);

const dailyDone = (c) => !!c.today && ((c.goals.daily_pages && c.today.pages >= c.goals.daily_pages) || (c.goals.daily_minutes && c.today.minutes >= c.goals.daily_minutes));
const left = (u) => (u.book.total_pages ? Math.max(0, u.book.total_pages - u.current_page) : null);

function finishIn(c, u) {
  const rest = left(u);
  if (rest === null) return `Não sei quantas páginas tem <b>${esc(u.book.title)}</b>. Se você completar na página do livro, eu faço a conta.`;
  if (!rest) return `Você chegou ao fim de <b>${esc(u.book.title)}</b>. Falta só marcar como lido.`;
  const avg = sum(span(c, 0, 13), (r) => r.pages) / 14;
  const speed = pace(c.rows);
  const when = avg ? ` No ritmo das últimas duas semanas, acaba em ${days(Math.ceil(rest / avg))}.` : ` Com 10 páginas por dia, acaba em ${days(Math.ceil(rest / 10))}.`;
  const time = speed ? ` São cerca de ${duration((rest * 60) / speed)} de leitura.` : '';
  return `Faltam ${pages(rest)} de <b>${esc(u.book.title)}</b> (${percent(u)}% lido).${when}${time}`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const pick = (list, seed) => list[Math.abs(seed) % list.length];
const doy = () => Math.floor(Date.now() / 86400000);

const LOG = { label: 'Anotar leitura', act: 'log' };
const TIMER = { label: 'Ler 10 minutos agora', act: 'timer' };
const GOALS = { label: 'Editar metas', act: 'goals' };
const to = (label, go) => ({ label, go });

/** Cada assunto: pergunta pronta, palavras que levam até ele e a resposta. */
export const TOPICS = {
  resumo: { q: 'Como estou indo?', group: 'Minha leitura', keys: ['indo', 'resumo', 'dashboard', 'estatistica', 'estatisticas', 'geral', 'desempenho'], a: (c) => {
    if (!c.rows.length) return { text: 'Ainda não tenho leitura sua anotada. Anote a primeira e eu começo a acompanhar.', actions: [LOG] };
    const m = span(c, 0, 29);
    return { text: `Nos últimos 30 dias você leu em ${days(m.length)} e somou ${pages(sum(m, (r) => r.pages))}. Sequência atual: ${days(c.run.current)}. Livros terminados no ano: ${c.readYear.length} de ${c.goals.yearly_books}.`, actions: [to('Minha retrospectiva', '/retrospectiva')] };
  } },
  hoje: { q: 'Quanto falta hoje?', group: 'Minha leitura', keys: ['hoje', 'diaria', 'falta hoje'], a: (c) => {
    const { daily_pages: dp, daily_minutes: dm } = c.goals;
    if (!dp && !dm) return { text: 'Você não tem meta diária. Quer criar uma?', actions: [GOALS] };
    if (dailyDone(c)) return { text: `A meta de hoje já está batida: ${pages(c.today.pages)} e ${c.today.minutes} min. O que vier agora é lucro.` };
    const parts = [dp && pages(Math.max(0, dp - (c.today?.pages || 0))), dm && `${Math.max(0, dm - (c.today?.minutes || 0))} minutos`].filter(Boolean);
    return { text: `Para bater a meta de hoje faltam ${parts.join(' ou ')}.`, actions: [TIMER, LOG] };
  } },
  semana: { q: 'Como foi minha semana?', group: 'Minha leitura', keys: ['semana', 'semanal'], a: (c) => {
    const now = span(c, 0, 6), before = span(c, 7, 13);
    const a = sum(now, (r) => r.pages), b = sum(before, (r) => r.pages);
    const cmp = !b ? '' : a >= b ? ` São ${pages(a - b)} a mais que nos 7 dias anteriores.` : ` Nos 7 dias anteriores foram ${pages(b)}.`;
    return { text: `Nos últimos 7 dias: ${days(now.length)} de leitura, ${pages(a)} e ${sum(now, (r) => r.minutes)} minutos.${cmp}` };
  } },
  mes: { q: 'E este mês?', group: 'Minha leitura', keys: ['mes', 'mensal'], a: (c) => {
    const m = day().slice(0, 7), rows = c.rows.filter((r) => r.day.startsWith(m)), done = c.read.filter((u) => u.finished_at?.startsWith(m));
    return { text: `Este mês: ${days(rows.length)} de leitura, ${pages(sum(rows, (r) => r.pages))} e ${books(done.length)} ${done.length === 1 ? 'terminado' : 'terminados'}${c.goals.monthly_books ? ` (meta: ${c.goals.monthly_books})` : ''}.` };
  } },
  ano: { q: 'Quanto li este ano?', group: 'Minha leitura', keys: ['ano', 'anual', 'quantos livros', 'terminei'], a: (c) => {
    const s = summarize(c.readYear, c.rows.filter((r) => r.day.startsWith(day().slice(0, 4))), 0);
    const time = s.minutes ? `, ${duration(s.minutes)} lendo` : '';
    return { text: `Este ano: ${books(s.books.length)} ${s.books.length === 1 ? 'terminado' : 'terminados'}, ${pages(s.pages)} em ${days(s.days)}${time}. Na estante toda são ${books(c.read.length)} lidos.`, actions: [to('Minha retrospectiva', '/retrospectiva')] };
  } },
  sequencia: { q: 'Qual minha sequência?', group: 'Minha leitura', keys: ['sequencia', 'recorde', 'seguidos', 'streak', 'ofensiva'], a: (c) => {
    const { current, best } = c.run;
    const next = !current ? 'Lendo hoje, começa uma nova.' : current >= best ? 'Você está no seu melhor momento.' : `Faltam ${days(best - current + 1)} para passar o recorde.`;
    return { text: `Sequência atual: ${days(current)}. Recorde: ${days(best)}. ${next} Um dia de folga por semana não zera.`, actions: c.today ? [] : [LOG] };
  } },
  ritmo: { q: 'Qual meu ritmo?', group: 'Minha leitura', keys: ['ritmo', 'velocidade', 'rapido', 'lento', 'melhor dia', 'costumo'], a: (c) => {
    const speed = pace(c.rows);
    const by = Array(7).fill(0);
    for (const r of c.rows) by[new Date(r.day + 'T12:00:00').getDay()] += r.pages;
    const top = Math.max(...by);
    const text = [speed ? `Você lê cerca de ${speed} páginas por hora.` : 'Anote páginas e minutos juntos algumas vezes que eu descubro sua velocidade.', top > 0 && `O dia em que você mais lê é ${WEEK[by.indexOf(top)]}.`].filter(Boolean).join(' ');
    return { text };
  } },
  termino: { q: 'Quando termino meu livro?', group: 'Meus livros', keys: ['termino', 'terminar', 'acabo', 'acabar', 'falta', 'faltam', 'livro atual', 'lendo'], a: (c) => {
    if (!c.reading.length) return { text: 'Você não está lendo nada agora. Quer que eu escolha um?', actions: [{ label: 'Escolher para mim', ask: 'proximo' }] };
    return { text: c.reading.slice(0, 3).map((u) => finishIn(c, u)).join('<br><br>'), actions: [to('Abrir o livro', '/book/' + c.reading[0].book_id)] };
  } },
  meta: { q: 'Vou bater a meta do ano?', group: 'Meus livros', keys: ['meta', 'metas', 'bater', 'objetivo', 'consigo'], a: (c) => {
    const target = c.goals.yearly_books, done = c.readYear.length, rest = target - done;
    if (rest <= 0) return { text: `Já bateu: ${done} de ${target}. Quer aumentar a meta?`, actions: [GOALS] };
    const y = new Date().getFullYear(), left_ = Math.max(1, Math.ceil((new Date(y + 1, 0, 1) - Date.now()) / 864e5));
    const sizes = c.read.map((u) => u.book.total_pages).filter(Boolean), size = sizes.length ? sum(sizes, (x) => x) / sizes.length : 250;
    return { text: `Faltam ${books(rest)} para ${target}, e ${days(left_)} no ano. Com livros de umas ${Math.round(size)} páginas, dá cerca de ${pages(Math.ceil((rest * size) / left_))} por dia.`, actions: [GOALS] };
  } },
  proximo: { q: 'O que leio agora?', group: 'Meus livros', keys: ['leio agora', 'proximo', 'indica', 'indicacao', 'sugere', 'sugestao', 'escolhe', 'recomenda', 'qual livro'], a: (c, seed) => {
    if (!c.want.length) return { text: 'Sua lista Quero Ler está vazia. Tem livros de graça para começar hoje mesmo.', actions: [to('Ler de graça', '/ler'), to('Explorar livros', '/discover')] };
    const u = pick(c.want, seed);
    return { text: `Eu iria de <b>${esc(u.book.title)}</b>${u.book.author ? `, de ${esc(u.book.author)}` : ''}. Está na sua lista Quero Ler.`, actions: [to('Ver o livro', '/book/' + u.book_id), { label: 'Outro', ask: 'proximo' }] };
  } },
  favoritos: { q: 'O que eu mais gostei?', group: 'Meus livros', keys: ['gostei', 'favorito', 'favoritos', 'melhor livro', 'autor', 'nota'], a: (c) => {
    const rated = c.read.filter((u) => Number(u.rating) > 0).sort((a, b) => b.rating - a.rating);
    if (!rated.length) return { text: 'Dê nota aos livros que terminar que eu guardo seus favoritos.' };
    const s = summarize(c.read.filter((u) => u.finished_at), [], 0);
    return { text: `Suas melhores notas: ${rated.slice(0, 3).map((u) => `<b>${esc(u.book.title)}</b> (${String(Number(u.rating)).replace('.', ',')})`).join(', ')}.${s.author ? ` Quem você mais leu: ${esc(s.author.name)}.` : ''}`, actions: [to('Minha estante', '/shelf')] };
  } },
  tempo: { q: 'Tenho 10 minutos', group: 'Um empurrão', keys: ['minutos', 'pouco tempo', 'tempo'], a: (c, seed, m = 10) => {
    const speed = pace(c.rows) || 30;
    return { text: `Em ${m} minutos você lê mais ou menos ${pages(Math.max(1, Math.round((speed * m) / 60)))}. Vale a pena.`, actions: [TIMER] };
  } },
  desafio: { q: 'Me dá um desafio', group: 'Um empurrão', keys: ['desafio', 'missao', 'tarefa'], a: (c, seed) => ({ text: pick([
    'Desafio de hoje: 5 páginas antes de abrir outra rede social.',
    'Desafio de hoje: leia um capítulo inteiro sem pegar o celular.',
    'Desafio de hoje: guarde uma frase que você gostou nas suas citações.',
    'Desafio de hoje: leia 10 minutos antes de dormir.',
    'Desafio de hoje: conte para alguém o que está acontecendo no seu livro.',
    'Desafio de hoje: leia 3 páginas a mais do que ontem.',
    'Desafio de hoje: publique o que achou da sua leitura.',
  ], doy() + seed), actions: [TIMER] }) },
  travei: { q: 'Não estou conseguindo ler', group: 'Um empurrão', keys: ['conseguindo', 'preguica', 'desanimei', 'desanimo', 'travei', 'ressaca', 'cansado', 'sem vontade', 'ajuda ler'], a: () => ({ text: 'Acontece com todo leitor. Experimente uma página só, em voz baixa, sem meta. Se o livro não estiver descendo, tudo bem trocar: abandonar também é uma escolha.', actions: [TIMER, { label: 'Sugere outro', ask: 'proximo' }] }) },
  frase: { q: 'Me lembra uma frase', group: 'Um empurrão', keys: ['frase', 'citacao', 'citacoes', 'trecho'], a: (c, seed) => {
    if (!c.quotes.length) return { text: 'Você ainda não guardou nenhuma citação.', actions: [to('Guardar uma', '/quotes')] };
    const x = pick(c.quotes, doy() + seed);
    return { text: `“${esc(x.content)}”${x.book?.title ? `<br><small>${esc(x.book.title)}</small>` : ''}`, actions: [to('Minhas citações', '/quotes'), { label: 'Outra', ask: 'frase' }] };
  } },
  nivel: { q: 'Qual meu nível?', group: 'Um empurrão', keys: ['nivel', 'pontos', 'xp', 'conquista', 'conquistas', 'titulo'], a: (c) => (c.lv
    ? { text: `Nível ${c.lv.n}: <b>${c.lv.name}</b>. Faltam ${c.lv.need - c.lv.into} pontos para o nível ${c.lv.n + 1}.` }
    : { text: 'Seu nível aparece em “Conquistas e nível”, aqui na aba Leitura.' }) },
  registrar: { q: 'Como anoto uma leitura?', group: 'Como faz', keys: ['anoto', 'anotar', 'registro', 'registrar', 'li hoje', 'marcar'], a: () => ({ text: 'Toque em <b>Li hoje</b> no livro, diga em que página parou e salve. Os minutos e o cronômetro ficam logo abaixo.', actions: [LOG] }) },
  importar: { q: 'Como importo um PDF?', group: 'Como faz', keys: ['pdf', 'importar', 'importo', 'arquivo', 'subir livro'], a: () => ({ text: 'Em <b>Escrever</b>, escolha importar e selecione o PDF. Confira o resultado antes de salvar.', actions: [to('Importar PDF', '/escrever/importar')] }) },
  kindle: { q: 'Como mando pro Kindle?', group: 'Como faz', keys: ['kindle', 'amazon'], a: () => ({ text: 'Nos livros que dá para ler aqui no app, toque em enviar para o Kindle. Dá para ir pelo app Kindle ou por e-mail. A Amazon pode demorar alguns minutos.', actions: [to('Livros de graça', '/ler')] }) },
  escrever: { q: 'Quero escrever um livro', group: 'Como faz', keys: ['escrever', 'escrevo', 'publicar meu', 'meu livro proprio', 'autor de'], a: () => ({ text: 'Dá para planejar, escrever por capítulos e publicar para outras pessoas lerem.', actions: [to('Abrir a área de escrita', '/escrever')] }) },
  lembrete: { q: 'Quero um lembrete', group: 'Como faz', keys: ['lembrete', 'lembra de ler', 'avisa', 'notificacao', 'alarme'], a: () => ({ text: 'Em <b>Editar metas</b> você escolhe o horário do lembrete.', actions: [GOALS] }) },
  oi: { keys: ['oi', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'e ai'], a: () => ({ text: 'Oi! Quer saber como está sua leitura ou precisa de um empurrão?' }) },
  obrigado: { keys: ['obrigado', 'obrigada', 'valeu', 'brigado', 'vlw'], a: () => ({ text: 'Por nada. Estou aqui quando quiser.' }) },
  quem: { keys: ['quem e voce', 'seu nome', 'voce e', 'inteligencia', 'robo'], a: () => ({ text: 'Sou sua companheira de leitura. Não sou uma inteligência artificial: sei fazer contas com o que você anota e ajudar no app.' }) },
};

export const reply = (id, c, seed = 0, extra) => TOPICS[id].a(c, seed, extra);

const has = (typed, key) => {
  const k = words(key);
  return k.every((w) => typed.some((t) => t === w || (w.length >= 5 && t.length >= 4 && score(t, w) !== null && t[0] === w[0])));
};

/** Entende o que foi digitado por palavras-chave (aceita erro de digitação). */
export function answer(text, c, seed = 0) {
  const typed = words(text);
  if (!typed.length) return null;
  // Perguntou de um livro da estante pelo nome.
  const mine = [...c.reading, ...c.want, ...c.read].find((u) => {
    const title = words(u.book.title).filter((w) => w.length > 3);
    return title.length && title.every((w) => has(typed, w));
  });
  if (mine) {
    if (mine.status === 'reading') return { text: finishIn(c, mine), actions: [to('Abrir o livro', '/book/' + mine.book_id)] };
    const where = mine.status === 'read' ? `Você já leu <b>${esc(mine.book.title)}</b>${mine.rating ? ` e deu nota ${String(Number(mine.rating)).replace('.', ',')}` : ''}.` : `<b>${esc(mine.book.title)}</b> está na sua lista Quero Ler.`;
    return { text: where, actions: [to('Abrir o livro', '/book/' + mine.book_id)] };
  }
  let best = null, points = 0;
  for (const [id, t] of Object.entries(TOPICS)) {
    const p = sum(t.keys, (k) => (has(typed, k) ? words(k).length * 2 + k.length / 100 : 0));
    if (p > points) { best = id; points = p; }
  }
  const num = Number(typed.find((w) => /^\d{1,3}$/.test(w)));
  if (num && typed.some((w) => w.startsWith('min'))) return reply('tempo', c, seed, num);
  if (best) return reply(best, c, seed);
  return { text: 'Essa eu ainda não sei responder. Tente uma das perguntas prontas, ou fale com o suporte.', actions: [to('Falar com o suporte', '/support')] };
}

/** Falas do balão, da mais importante para a menos. Tocar na capivara passa para a próxima. */
export function phrases(c, name) {
  const out = [];
  const book = c.reading[0];
  if (!c.rows.length) out.push(`Oi, eu sou ${name}. Anote sua primeira leitura que eu acompanho com você.`);
  else if (c.today) out.push(dailyDone(c) ? 'Meta de hoje batida! Que orgulho.' : c.run.current > 1 ? `Anotado! ${days(c.run.current)} seguidos.` : 'Você leu hoje. Gostei de ver.');
  else if (!c.run.current) out.push(c.idle > 14 ? 'Que bom te ver de novo. Uma página só já conta.' : 'Senti sua falta… Uma página só já conta.');
  else out.push(`${days(c.run.current)} seguidos! Lê hoje comigo para fazer ${c.run.current + 1}?`);
  if (book && left(book) !== null) {
    const pc = percent(book);
    out.push(pc >= 90 ? `Reta final de <b>${esc(book.book.title)}</b>: faltam ${pages(left(book))}!` : pc >= 50 ? `Você já passou da metade de <b>${esc(book.book.title)}</b>. Faltam ${pages(left(book))}.` : `<b>${esc(book.book.title)}</b> está te esperando na página ${book.current_page}.`);
  }
  const week = span(c, 0, 6);
  if (week.length) out.push(`Nos últimos 7 dias você leu ${pages(sum(week, (r) => r.pages))} em ${days(week.length)}.`);
  const rest = c.goals.yearly_books - c.readYear.length;
  if (c.readYear.length) out.push(rest > 0 ? `${books(c.readYear.length)} este ano. Faltam ${rest} para a sua meta.` : 'Meta do ano batida! Você é demais.');
  if (c.run.best > c.run.current && c.run.current > 2) out.push(`Seu recorde é de ${days(c.run.best)}. Está chegando.`);
  out.push('Quer perguntar alguma coisa? Toque em “Conversar”.');
  return out;
}
