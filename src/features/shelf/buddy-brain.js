// O que a Paçoca sabe dizer. Sem IA: só contas e frases prontas em cima dos dados da própria pessoa.
import { day, percent } from './data.js';
import { streaks } from './goals-data.js';
import { pace, duration, summarize } from './insights.js';
import { words, score } from '../../lib/fuzzy.js';
import { GENRES } from './genres.js';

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
export function context({ goals, log, ub, quotes = [], xp = null, lv = null, chosen = [], social = null, you = '' }) {
  const rows = [...log.values()];
  const run = streaks([...log.keys()]);
  const today = log.get(day());
  const last = rows.map((r) => r.day).filter((d) => d <= day()).sort().pop();
  const idle = last ? Math.round((noon() - new Date(last + 'T12:00:00')) / 864e5) : null;
  const y = String(new Date().getFullYear());
  const by = (s) => ub.filter((u) => u.status === s && u.book);
  const read = by('read');
  const readYear = read.filter((u) => u.finished_at?.startsWith(y));
  return { goals, log, rows, run, today, idle, reading: by('reading'), want: by('want_to_read'), read, readYear, quotes, xp, lv, social, you, genres: tastes(chosen, by('read').concat(by('reading'), by('want_to_read'))) };
}

/** Gêneros da pessoa: os que ela marcou e os que aparecem nos livros da estante. */
function tastes(chosen, mine) {
  const titles = new Set(mine.map((u) => words(u.book.title).join(' ')));
  const count = new Map(chosen.map((id) => [id, 1]));
  for (const g of GENRES) for (const b of g.books) if (titles.has(words(b.title).join(' '))) count.set(g.id, (count.get(g.id) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([id]) => GENRES.find((g) => g.id === id)).filter(Boolean);
}

const TIPS = {
  romance: 'Em romance, vale anotar as frases que mexeram com você. Rendem ótimas publicações.',
  fantasia: 'Em fantasia, uma listinha de personagens e lugares ajuda muito no começo.',
  suspense: 'Em suspense, escreva seu palpite de culpado antes de chegar ao fim e depois confira.',
  terror: 'Terror rende mais em sessões curtas, num lugar calmo. Só cuidado com o horário.',
  ficcao: 'Em ficção científica, não precisa entender tudo de cara: o mundo vai se explicando.',
  brasil: 'Nos clássicos brasileiros, leia um trecho em voz alta quando a linguagem travar.',
  mundo: 'Nos clássicos, um capítulo por dia funciona melhor do que tentar maratonar.',
  jovem: 'Esses pedem maratona! Um grupo de leitura deixa ainda mais divertido.',
  pessoal: 'Depois de cada capítulo, escolha uma ideia só para testar na semana.',
  historia: 'Em história e biografia, procurar fotos da época deixa tudo mais vivo.',
};

/** Livros do gênero que a pessoa ainda não tem na estante. */
function fresh(c, g, seed) {
  const have = new Set([...c.reading, ...c.want, ...c.read].map((u) => words(u.book.title).join(' ')));
  const list = g.books.filter((b) => !have.has(words(b.title).join(' ')));
  const start = list.length ? Math.abs(doy() + seed) % list.length : 0;
  return list.length ? [...list.slice(start), ...list.slice(0, start)].slice(0, 2) : [];
}

const hour = () => { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
export const hello = (c) => `${hour()}${c.you ? ', ' + esc(c.you) : ''}!`;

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
  combina: { q: 'O que combina comigo?', group: 'Meus livros', keys: ['combina', 'genero', 'generos', 'gosto', 'parecido', 'meu estilo'], a: (c, seed) => {
    const g = c.genres[Math.abs(seed) % Math.min(2, c.genres.length || 1)];
    if (!g) return { text: 'Ainda não sei do que você gosta. Marque seus gêneros que eu passo a indicar.', actions: [to('Escolher gêneros', '/discover')] };
    const list = fresh(c, g, seed);
    return { text: list.length ? `Como você curte <b>${g.name.toLowerCase()}</b>, olha estes: ${list.map((b) => `<b>${b.title}</b> (${b.author})`).join(' e ')}.` : `Você já conhece os meus títulos de <b>${g.name.toLowerCase()}</b>. Veja o que a turma está lendo.`, actions: [to('Ver sugestões', '/discover'), { label: 'Outras', ask: 'combina' }] };
  } },
  dica: { q: 'Uma dica para o que eu leio', group: 'Meus livros', keys: ['dica', 'dicas', 'orientacao', 'orienta', 'conselho'], a: (c, seed) => {
    const g = c.genres[Math.abs(seed) % Math.min(3, c.genres.length || 1)];
    return g ? { text: TIPS[g.id] } : { text: 'Dica que serve para qualquer livro: deixe ele à vista e leia sempre no mesmo momento do dia.', actions: [to('Escolher gêneros', '/discover')] };
  } },
  comunidade: { q: 'Como estou no Lendo?', group: 'Comunidade', keys: ['comunidade', 'curtida', 'curtidas', 'seguidor', 'seguidores', 'publicacao', 'publicacoes', 'interacao', 'no lendo'], a: (c) => {
    const s = c.social;
    if (!s) return { text: 'Não consegui ver sua participação agora. Tente de novo daqui a pouco.' };
    const next = !s.posts ? 'Que tal contar o que está achando da sua leitura?' : !s.groups ? 'Um grupo de leitura ajuda a não parar.' : !s.following ? 'Siga alguns leitores para ver o que eles andam lendo.' : 'Você está participando bem!';
    return { text: `Você fez ${n(s.posts, 'publicação', 'publicações')}, recebeu ${n(s.likes, 'curtida', 'curtidas')} e ${n(s.comments, 'comentário', 'comentários')}. Segue ${s.following} e tem ${n(s.followers, 'seguidor', 'seguidores')}. ${next}`, actions: [to('Ver o início', '/'), to('Grupos', '/groups')] };
  } },
  grupo: { q: 'Um grupo para mim', group: 'Comunidade', keys: ['grupo', 'grupos', 'clube', 'maratona'], a: (c) => ({ text: `${c.social?.groups ? `Você está em ${n(c.social.groups, 'grupo', 'grupos')}. ` : ''}${c.genres[0] ? `Procure um de <b>${c.genres[0].name.toLowerCase()}</b>: é o que mais aparece na sua estante.` : 'Ler junto ajuda muito a não parar.'}`, actions: [to('Ver grupos', '/groups')] }) },
  publicar: { q: 'O que eu posso publicar?', group: 'Comunidade', keys: ['publicar', 'publico', 'postar', 'posto'], a: (c, seed) => {
    const t = c.reading[0] ? `<b>${esc(c.reading[0].book.title)}</b>` : 'o último livro que você leu';
    return { text: pick([`Conte o que está achando de ${t}, sem spoiler.`, `Escolha uma frase de ${t} e diga por que ela ficou com você.`, `Pergunte: quem já leu ${t}? O que achou?`, 'Faça uma enquete com três livros para decidir o próximo.'], doy() + seed), actions: [to('Ir para o início', '/'), { label: 'Outra ideia', ask: 'publicar' }] };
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
  oi: { q: 'Oi!', group: 'Conversar', keys: ['oi', 'oie', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'e ai', 'opa'], a: (c) => ({ text: `${hello(c)} Que bom te ver. Tudo bem com você?`, actions: [{ label: 'Tudo bem', ask: 'bem' }, { label: 'Mais ou menos', ask: 'mal' }] }) },
  tudobem: { q: 'Tudo bem com você?', group: 'Conversar', keys: ['tudo bem', 'tudo bom', 'como vai', 'como voce esta', 'voce ta bem', 'como ta'], a: (c) => ({ text: mood(c) ? 'Tudo ótimo! Fico feliz quando você aparece. E você, como está?' : 'Agora melhor, com você aqui. E você, como está?', actions: [{ label: 'Tudo bem', ask: 'bem' }, { label: 'Mais ou menos', ask: 'mal' }] }) },
  bem: { keys: ['estou bem', 'to bem', 'tudo otimo', 'estou otimo', 'estou otima', 'estou feliz', 'animado', 'animada'], a: () => ({ text: 'Que bom! Aproveite o embalo: algumas páginas hoje?', actions: [TIMER, LOG] }) },
  mal: { calm: true, keys: ['triste', 'mais ou menos', 'estou mal', 'to mal', 'ansioso', 'ansiosa', 'sozinho', 'sozinha', 'dia ruim', 'chateado', 'chateada', 'cansado', 'cansada', 'estressado', 'estressada'], a: () => ({ text: 'Sinto muito. Vale conversar com alguém de confiança. Se quiser uma pausa, um livro leve pode fazer companhia, sem meta nenhuma. E se ficar pesado demais, o CVV atende pelo 188, de graça, a qualquer hora.' }) },
  cuidado: { calm: true, keys: [], a: () => ({ text: 'Sinto muito que esteja tão difícil. Você não precisa passar por isso sem ajuda. Ligue agora para o <b>CVV no 188</b>, de graça, a qualquer hora. Se houver perigo imediato, ligue <b>192</b> (SAMU) ou vá ao pronto-socorro. Chame também alguém de confiança para ficar com você.' }) },
  piada: { q: 'Conta uma piada', group: 'Conversar', keys: ['piada', 'me faz rir', 'engracado'], a: (c, seed) => ({ text: pick(['Por que o livro de matemática ficou preocupado? Porque tinha problemas demais.', 'Emprestei um livro e ele não voltou. Virou ficção: a história de que iam devolver.', 'Eu não durmo em cima do livro. Eu descanso os olhos no marcador.'], doy() + seed), actions: [{ label: 'Outra', ask: 'piada' }] }) },
  curiosidade: { q: 'Me conta uma curiosidade', group: 'Conversar', keys: ['curiosidade', 'voce sabia', 'algo interessante'], a: (c, seed) => ({ text: pick(['Machado de Assis foi o primeiro presidente da Academia Brasileira de Letras.', 'Mary Shelley publicou Frankenstein em 1818, quando tinha 20 anos.', 'A primeira parte de Dom Quixote saiu em 1605.', 'Carolina Maria de Jesus escreveu Quarto de Despejo a partir dos diários dela.', 'A capivara é o maior roedor do mundo. Modéstia à parte.'], doy() + seed), actions: [{ label: 'Outra', ask: 'curiosidade' }] }) },
  gosta: { q: 'Você gosta de ler?', group: 'Conversar', keys: ['gosta de ler', 'seu livro', 'voce le', 'livro favorito seu'], a: (c) => ({ text: c.reading[0] ? `Gosto! Agora quero saber de <b>${esc(c.reading[0].book.title)}</b>. O que está achando?` : 'Adoro. Principalmente quando você me conta o que está lendo.' }) },
  carinho: { keys: ['te amo', 'gosto de voce', 'fofa', 'linda', 'legal voce'], a: () => ({ text: 'Que carinho! Também gosto de ler com você.' }) },
  tchau: { keys: ['tchau', 'ate mais', 'ate logo', 'falou'], a: (c) => ({ text: `Até mais${c.you ? ', ' + esc(c.you) : ''}. Boa leitura!` }) },
  obrigado: { keys: ['obrigado', 'obrigada', 'valeu', 'brigado', 'vlw'], a: () => ({ text: 'Por nada. Estou aqui quando quiser.' }) },
  quem: { keys: ['quem e voce', 'seu nome', 'voce e', 'inteligencia', 'robo'], a: () => ({ text: 'Sou seu bichinho de leitura. Não sou uma inteligência artificial: sei fazer contas com o que você anota e ajudar no app.' }) },
};

export const reply = (id, c, seed = 0, extra) => ({ ...TOPICS[id].a(c, seed, extra), calm: !!TOPICS[id].calm });

const has = (typed, key) => {
  const k = words(key);
  return k.every((w) => typed.some((t) => t === w || (w.length >= 5 && t.length >= 4 && score(t, w) !== null && t[0] === w[0])));
};

/** Entende o que foi digitado por palavras-chave (aceita erro de digitação). */
export function answer(text, c, seed = 0) {
  const typed = words(text);
  if (!typed.length) return null;
  // Sinal de risco vem antes de qualquer outra resposta.
  if (/\b(me matar|suicid\w*|quero morrer|vontade de morrer|nao quero (mais )?viver|tirar minha vida|me cortar|me cortando|me machucar|sumir do mundo|acabar com tudo)\b/.test(typed.join(' '))) return reply('cuidado', c, seed);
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
  const g = c.genres[0];
  if (g) { const b = fresh(c, g, 0)[0]; if (b) out.push(`Você curte ${g.name.toLowerCase()}. Já pensou em <b>${b.title}</b>?`); }
  if (c.social && !c.social.posts) out.push('Conte o que está achando da sua leitura. A comunidade responde.');
  else if (c.social && !c.social.groups) out.push('Um grupo de leitura ajuda a não parar. Quer ver?');
  out.push('Quer conversar? É só tocar em “Conversar”.');
  return out;
}
