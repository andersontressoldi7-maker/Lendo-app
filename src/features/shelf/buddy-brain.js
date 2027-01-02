// O que a capivara sabe dizer. Sem IA: só contas e frases prontas em cima dos dados da própria pessoa.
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
  proximo: { q: 'O que leio agora?', group: 'Meus livros', keys: ['leio agora', 'proximo', 'indica', 'indicacao', 'sugere', 'sugestao', 'escolhe', 'recomenda', 'qual livro', 'outro livro'], a: (c, seed) => {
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
  travei: { q: 'Não estou conseguindo ler', group: 'Um empurrão', keys: ['conseguindo', 'preguica', 'desanimei', 'desanimo', 'travei', 'ressaca', 'cansado', 'sem vontade', 'ajuda ler', 'consigo ler'], a: () => ({ text: 'Acontece com todo leitor. Experimente uma página só, em voz baixa, sem meta. Se o livro não estiver descendo, tudo bem trocar: abandonar também é uma escolha.', actions: [TIMER, { label: 'Sugere outro', ask: 'proximo' }] }) },
  frase: { q: 'Me lembra uma frase', group: 'Um empurrão', keys: ['frase', 'citacao', 'citacoes', 'trecho'], a: (c, seed) => {
    if (!c.quotes.length) return { text: 'Você ainda não guardou nenhuma citação.', actions: [to('Guardar uma', '/quotes')] };
    const x = pick(c.quotes, doy() + seed);
    return { text: `“${esc(x.content)}”${x.book?.title ? `<br><small>${esc(x.book.title)}</small>` : ''}`, actions: [to('Minhas citações', '/quotes'), { label: 'Outra', ask: 'frase' }] };
  } },
  nivel: { q: 'Qual meu nível?', group: 'Um empurrão', keys: ['nivel', 'pontos', 'xp', 'conquista', 'conquistas', 'titulo'], a: (c) => (c.lv
    ? { text: `Nível ${c.lv.n}: <b>${c.lv.name}</b>. Faltam ${c.lv.need - c.lv.into} pontos para o nível ${c.lv.n + 1}.` }
    : { text: 'Seu nível aparece em “Conquistas e nível”, aqui na aba Leitura.' }) },
  registrar: { howto: true, q: 'Como anoto uma leitura?', group: 'Como faz', keys: ['anoto', 'anotar', 'registro', 'registrar', 'li hoje', 'marcar'], a: () => ({ text: 'Toque em <b>Li hoje</b> no livro, diga em que página parou e salve. Os minutos e o cronômetro ficam logo abaixo.', actions: [LOG] }) },
  importar: { howto: true, q: 'Como importo um PDF?', group: 'Como faz', keys: ['pdf', 'importar', 'importo', 'arquivo', 'subir livro'], a: () => ({ text: 'Em <b>Escrever</b>, escolha importar e selecione o PDF. Confira o resultado antes de salvar.', actions: [to('Importar PDF', '/escrever/importar')] }) },
  kindle: { howto: true, q: 'Como mando pro Kindle?', group: 'Como faz', keys: ['kindle', 'amazon'], a: () => ({ text: 'Nos livros que dá para ler aqui no app, toque em enviar para o Kindle. Dá para ir pelo app Kindle ou por e-mail. A Amazon pode demorar alguns minutos.', actions: [to('Livros de graça', '/ler')] }) },
  escrever: { howto: true, q: 'Quero escrever um livro', group: 'Como faz', keys: ['escrever', 'escrevo', 'publicar meu', 'meu livro proprio', 'autor de'], a: () => ({ text: 'Dá para planejar, escrever por capítulos e publicar para outras pessoas lerem.', actions: [to('Abrir a área de escrita', '/escrever')] }) },
  lembrete: { howto: true, q: 'Quero um lembrete', group: 'Como faz', keys: ['lembrete', 'lembra de ler', 'avisa', 'notificacao', 'alarme'], a: () => ({ text: 'Em <b>Editar metas</b> você escolhe o horário do lembrete.', actions: [GOALS] }) },
  oi: { q: 'Oi!', group: 'Conversar', keys: ['oi', 'oie', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'e ai', 'opa'], a: (c) => ({ text: `${hello(c)} Que bom te ver. Tudo bem com você?`, actions: [{ label: 'Tudo bem', ask: 'bem' }, { label: 'Mais ou menos', ask: 'mal' }] }) },
  tudobem: { q: 'Tudo bem com você?', group: 'Conversar', keys: ['tudo bem', 'tudo bom', 'como vai', 'como voce esta', 'voce ta bem', 'como ta'], a: (c) => ({ text: mood(c) ? 'Tudo ótimo! Fico feliz quando você aparece. E você, como está?' : 'Agora melhor, com você aqui. E você, como está?', actions: [{ label: 'Tudo bem', ask: 'bem' }, { label: 'Mais ou menos', ask: 'mal' }] }) },
  bem: { keys: ['estou bem', 'to bem', 'tudo otimo', 'estou otimo', 'estou otima', 'estou feliz', 'animado', 'animada'], a: () => ({ text: 'Que bom! Aproveite o embalo: algumas páginas hoje?', actions: [TIMER, LOG] }) },
  mal: { calm: true, keys: ['triste', 'mais ou menos', 'estou mal', 'to mal', 'ansioso', 'ansiosa', 'sozinho', 'sozinha', 'dia ruim', 'chateado', 'chateada', 'cansado', 'cansada', 'estressado', 'estressada'], a: () => ({ text: 'Sinto muito. Vale conversar com alguém de confiança. Se quiser uma pausa, um livro leve pode fazer companhia, sem meta nenhuma. E se ficar pesado demais, o CVV atende pelo 188, de graça, a qualquer hora.' }) },
  cuidado: { calm: true, keys: [], a: () => ({ text: 'Sinto muito que esteja tão difícil. Você não precisa passar por isso sem ajuda. Ligue agora para o <b>CVV no 188</b>, de graça, a qualquer hora. Se houver perigo imediato, ligue <b>192</b> (SAMU) ou vá ao pronto-socorro. Chame também alguém de confiança para ficar com você.' }) },
  piada: { q: 'Conta uma piada', group: 'Conversar', keys: ['piada', 'me faz rir', 'engracado'], a: (c, seed) => ({ text: pick(['Por que o livro de matemática ficou preocupado? Porque tinha problemas demais.', 'Emprestei um livro e ele não voltou. Virou ficção: a história de que iam devolver.', 'Eu não durmo em cima do livro. Eu descanso os olhos no marcador.'], doy() + seed), actions: [{ label: 'Outra', ask: 'piada' }] }) },
  curiosidade: { q: 'Me conta uma curiosidade', group: 'Conversar', keys: ['curiosidade', 'voce sabia', 'algo interessante', 'algo curioso'], a: (c, seed) => ({ text: pick(['Machado de Assis foi o primeiro presidente da Academia Brasileira de Letras.', 'Mary Shelley publicou Frankenstein em 1818, quando tinha 20 anos.', 'A primeira parte de Dom Quixote saiu em 1605.', 'Carolina Maria de Jesus escreveu Quarto de Despejo a partir dos diários dela.', 'A capivara é o maior roedor do mundo. Modéstia à parte.'], doy() + seed), actions: [{ label: 'Outra', ask: 'curiosidade' }] }) },
  gosta: { q: 'Você gosta de ler?', group: 'Conversar', keys: ['gosta de ler', 'seu livro', 'voce le', 'livro favorito seu'], a: (c) => ({ text: c.reading[0] ? `Gosto! Agora quero saber de <b>${esc(c.reading[0].book.title)}</b>. O que está achando?` : 'Adoro. Principalmente quando você me conta o que está lendo.' }) },
  carinho: { keys: ['te amo', 'gosto de voce', 'fofa', 'linda', 'legal voce'], a: () => ({ text: 'Que carinho! Também gosto de ler com você.' }) },
  tchau: { keys: ['tchau', 'ate mais', 'ate logo', 'falou'], a: (c) => ({ text: `Até mais${c.you ? ', ' + esc(c.you) : ''}. Boa leitura!` }) },
  obrigado: { keys: ['obrigado', 'obrigada', 'valeu', 'brigado', 'vlw'], a: () => ({ text: 'Por nada. Estou aqui quando quiser.' }) },
  quem: { keys: ['quem e voce', 'seu nome', 'voce e uma ia', 'voce e um robo', 'voce e real', 'inteligencia', 'robo'], a: () => ({ text: 'Sou seu bichinho de leitura. Não sou uma inteligência artificial: sei fazer contas com o que você anota e ajudar no app.' }) },
};

// Assuntos que só aparecem quando a pessoa digita (sem botão pronto).
const say = (text, ...actions) => () => ({ text, actions });
const any = (list, ...actions) => (c, seed) => ({ text: pick(list, doy() + seed), actions });
const STEPS = (keys, text, ...actions) => ({ howto: true, keys, a: say(text, ...actions) });
const CHAT = (keys, ...list) => ({ keys, a: any(list) });

Object.assign(TOPICS, {
  ajuda: { q: 'O que você sabe fazer?', keys: ['sabe fazer', 'pode fazer', 'o que voce faz', 'me ajuda', 'ajuda', 'como funciona voce', 'o que posso perguntar'], a: say('Sei contar da sua leitura (hoje, semana, mês, sequência, meta), indicar livro por gênero, explicar como fazer as coisas no app e bater um papo. Escreva do seu jeito.', { label: 'Como estou indo?', ask: 'resumo' }, { label: 'O que leio agora?', ask: 'proximo' }) },
  li_hoje: { keys: ['li hoje', 'paginas li hoje', 'quanto li hoje'], a: (c) => (c.today ? { text: `Hoje você anotou ${pages(c.today.pages)} e ${c.today.minutes} minutos.` } : { text: 'Hoje você ainda não anotou leitura.', actions: [LOG] }) },
  li_ontem: { keys: ['ontem'], a: (c) => { const r = c.log.get(day(noon(1))); return { text: r ? `Ontem: ${pages(r.pages)} e ${r.minutes} minutos.` : 'Não tem leitura anotada ontem.' }; } },
  curto: { keys: ['livro curto', 'livro pequeno', 'livro fino', 'livro rapido', 'curtinho'], a: (c) => {
    const u = c.want.filter((x) => x.book.total_pages).sort((a, b) => a.book.total_pages - b.book.total_pages)[0];
    return u ? { text: `O mais curto da sua lista Quero Ler é <b>${esc(u.book.title)}</b>, com ${pages(u.book.total_pages)}.`, actions: [to('Ver o livro', '/book/' + u.book_id)] }
      : { text: 'Bons e curtinhos: <b>O Pequeno Príncipe</b> e <b>A Metamorfose</b>.', actions: [to('Procurar livros', '/discover')] };
  } },
  ranking: STEPS(['ranking', 'placar', 'disputa'], 'O ranking da semana fica na aba Leitura. Ele conta pontos de leitura entre quem você segue e também participa. Entra quem quiser, e dá para sair.'),
  adicionar: STEPS(['adiciono um livro', 'adicionar livro', 'adicionar na estante', 'colocar livro', 'cadastrar livro', 'add livro'], 'Na <b>Estante</b>, toque no <b>+</b> lá em cima e busque pelo nome, autor ou código de barras.', to('Adicionar livro', '/add-book')),
  abandonar: STEPS(['abandono', 'abandonar', 'desistir do livro', 'parar de ler esse', 'nao quero mais ler'], 'Abra o livro e mude a situação para <b>Abandonado</b>. Sem culpa: trocar de livro faz parte.', to('Minha estante', '/shelf')),
  avaliar: STEPS(['dou nota', 'dar nota', 'avaliar', 'avalio', 'estrelas', 'resenha'], 'Abra o livro na sua estante e toque nas estrelas. Para contar mais, publique uma resenha.', to('Minha estante', '/shelf')),
  seguir: STEPS(['sigo alguem', 'seguir', 'acho meus amigos', 'procurar pessoas', 'achar pessoas', 'encontrar amigo'], 'Toque na lupa no alto do Início, procure pelo nome e toque em <b>Seguir</b> no perfil.', to('Procurar', '/search')),
  entrar_grupo: STEPS(['entro num grupo', 'entrar grupo', 'entrar em um grupo', 'participar grupo', 'convite'], 'Em <b>Grupos</b>, abra <b>Descobrir</b>, escolha um e toque em <b>Entrar no grupo</b>. Com convite, use “Tenho um convite”.', to('Ver grupos', '/groups')),
  criar_grupo: STEPS(['crio um grupo', 'criar grupo', 'criar um grupo', 'fazer um grupo', 'criar maratona'], 'Em <b>Grupos</b>, toque em <b>Criar grupo</b> e escolha o nome, o livro e se ele é aberto ou fechado.', to('Criar grupo', '/group-new')),
  mensagem: STEPS(['mensagem', 'privado', 'inbox', 'direct', 'chamar alguem'], 'Vocês precisam se seguir. Depois, abra o perfil da pessoa e toque em <b>Mensagem</b>.', to('Mensagens', '/messages')),
  comentar: STEPS(['comento', 'comentar', 'responder post', 'responder publicacao'], 'Toque no balãozinho embaixo da publicação, escreva e envie.', to('Ir para o início', '/')),
  postar_foto: STEPS(['posto uma foto', 'postar foto', 'publicar foto', 'foto do trecho'], 'Toque em <b>Postar</b> e em <b>Foto do livro/trecho</b>.', to('Publicar', '/compose')),
  perfil: STEPS(['minha foto', 'trocar foto', 'mudo minha foto', 'nome de usuario', 'minha bio', 'editar perfil', 'meu nome de usuario', 'avatar'], 'Em <b>Configurações</b> você troca foto ou avatar, nome, usuário e bio.', to('Abrir configurações', '/settings')),
  escuro: STEPS(['modo escuro', 'tema escuro', 'modo claro', 'tema claro', 'tela clara', 'tela escura'], 'Toque na lua no alto, ou escolha em <b>Configurações → Aparência</b>.', to('Abrir configurações', '/settings')),
  denunciar: STEPS(['denuncio', 'denunciar', 'denuncia', 'me incomodando', 'me ofendeu', 'me xingou', 'assedio'], 'Toque na bandeirinha da publicação (ou segure a mensagem no chat) e escolha <b>Denunciar</b>. Você também pode bloquear a pessoa no perfil dela. Se for com criança ou houver perigo, ligue também para o <b>Disque 100</b>.'),
  bloquear: STEPS(['bloqueio', 'bloquear', 'desbloquear'], 'No perfil da pessoa, abra o menu e toque em <b>Bloquear</b>. Para desfazer, vá em Configurações.', to('Abrir configurações', '/settings')),
  spoiler: STEPS(['spoiler'], 'Ao publicar, ligue <b>Contém spoiler</b> e diga até que página. Quem não chegou lá vê o texto coberto.'),
  salvos: STEPS(['salvos', 'favoritar post', 'post salvo', 'posts salvos', 'guardei', 'salvei'], 'Os salvos ficam no seu <b>Perfil</b>, na aba <b>Salvos</b>.', to('Meu perfil', '/me')),
  senha: STEPS(['senha', 'esqueci a senha', 'trocar senha', 'mudar senha'], 'Saia da conta (em <b>Configurações</b>) e, na tela de entrar, toque em <b>Esqueci minha senha</b>. O código chega no seu e-mail.', to('Abrir configurações', '/settings')),
  enquete: STEPS(['enquete', 'votacao'], 'Toque em <b>Postar</b> e no ícone de enquete, escreva as opções e publique.', to('Publicar', '/compose')),
  pro: STEPS(['anuncio', 'anuncios', 'propaganda', 'assinatura', 'lendo pro', 'premium', 'custa o pro'], 'O <b>Lendo Pro</b> tira os anúncios. O valor aparece na tela dele.', to('Ver o Lendo Pro', '/pro')),
  familia: STEPS(['meus pais', 'responsavel', 'monitoramento', 'meu filho', 'controle dos pais', 'modo leitura'], 'Em <b>Família e monitoramento</b> o menor gera um código e o responsável vincula. O responsável vê conexões, nunca as mensagens.', to('Abrir', '/family')),
  excluir: STEPS(['excluir conta', 'excluo minha conta', 'apagar conta', 'deletar conta', 'encerrar conta'], 'Fica em <b>Configurações</b>, no final: <b>Excluir conta</b>. Apaga tudo e não dá para desfazer.', to('Abrir configurações', '/settings')),
  privacidade: STEPS(['meus dados', 'privacidade', 'vendem', 'vende meus dados', 'seguranca'], 'O Lendo não vende seus dados. Os detalhes estão na Política de privacidade, em Configurações.', to('Abrir configurações', '/settings')),
  suporte: STEPS(['suporte', 'com erro', 'deu erro', 'bug', 'travou', 'nao funciona', 'nao abre', 'reclamacao', 'falar com alguem'], 'Conte o que aconteceu para o suporte. Se puder, diga em que tela foi.', to('Falar com o suporte', '/support')),
  novidades: STEPS(['novidade', 'novidades', 'atualizacao', 'o que mudou'], 'Os avisos do app aparecem no <b>Início</b> e no perfil Lendo · Moderadores.', to('Ver o perfil oficial', '/oficial')),
  capivara: STEPS(['mudo seu nome', 'mudar seu nome', 'trocar seu nome', 'um chapeu', 'seu chapeu', 'oculos', 'sua personalidade', 'fala como pirata', 'personalizar'], 'Aqui embaixo tem <b>Mudar o nome</b> e <b>Personalizar</b>: óculos, chapéus e o jeito de falar.'),

  // Papo solto.
  risada: CHAT(['kkk', 'haha', 'rsrs', 'hehe'], 'Gostei de ver você rindo!', 'Hehe. Agora conta o motivo.', 'Risada boa. Livro engraçado?'),
  vago: CHAT(['sim', 'nao', 'talvez', 'ok', 'beleza', 'legal', 'show', 'entendi', 'hum', 'top', 'massa'], 'Combinado! Quer falar de livro?', 'Certo. Se quiser, me pergunte o que ler agora.', 'Beleza. Estou por aqui.'),
  idade: CHAT(['quantos anos voce', 'sua idade', 'quando voce nasceu'], 'Cheguei ao Lendo há pouco tempo. Em anos de capivara, já li bastante.'),
  onde: CHAT(['onde voce mora', 'de onde voce', 'sua casa'], 'Moro aqui no seu Lendo, bem entre a estante e a meta do ano.'),
  comida: CHAT(['comida', 'voce come', 'fome', 'com fome', 'o que comer'], 'Eu vivo de capim e boas histórias. Se a fome for sua, coma alguma coisa e depois volte para o capítulo.'),
  time: CHAT(['time', 'futebol', 'torce'], 'Torço para quem termina o capítulo. Nesse campeonato, estou com você.'),
  cor: CHAT(['cor favorita', 'sua cor', 'cor preferida'], 'Verde, igual à capa do Lendo e a um bom capim.'),
  dormir: CHAT(['sono', 'dormir', 'voce dorme', 'vou deitar', 'boa noite vou'], 'Descansar é importante. Umas páginas antes de dormir, se der vontade, e boa noite.'),
  tedio: CHAT(['tedio', 'entediado', 'entediada', 'nada pra fazer', 'sem nada para fazer'], 'Tédio é ótima hora para começar um livro curto.', 'Que tal um desafio: 5 páginas agora?'),
  criador: CHAT(['quem te criou', 'quem fez voce', 'quem criou', 'quem fez o app', 'dono do app'], 'Nasci dentro do Lendo, o app de quem gosta de ler. O perfil de quem criou tem o selo de criador do app.'),
  amor: CHAT(['namorado', 'namorada', 'casa comigo', 'namora comigo', 'voce e solteira'], 'Meu coração é dos livros. Mas companhia de leitura eu sou de sobra.'),
  cantar: CHAT(['canta', 'musica', 'cantar'], 'Minha voz de capivara não ajuda. Que tal uma música calma, sem letra, para ler junto?'),
  festas: CHAT(['feliz ano novo', 'feliz natal', 'ano novo', 'natal', 'feliz aniversario', 'meu aniversario'], 'Que alegria! Que venha com saúde e muitos livros bons.'),
  fds: CHAT(['fim de semana', 'final de semana', 'sextou', 'feriado'], 'Bom descanso! Dia livre combina com capítulo sem pressa.'),
  escola: CHAT(['prova', 'estudar', 'escola', 'faculdade', 'trabalho chato'], 'Força! Faça uma parte de cada vez, e use a leitura como recompensa.'),
  fora: CHAT(['politica', 'eleicao', 'presidente', 'religiao'], 'Desse assunto eu prefiro não dar palpite. De livros eu falo à vontade.'),
  clima: CHAT(['vai chover', 'previsao', 'que calor', 'que frio', 'chovendo', 'chuva'], 'Não sei ver o tempo lá fora. Mas chuva, calor ou frio, um livro acompanha.'),
  moeda: CHAT(['cara ou coroa'], 'Deu cara!', 'Deu coroa!'),
  escolha: CHAT(['sim ou nao', 'devo'], 'Se for sobre ler mais um capítulo: sim. No resto, confie em você e, se for sério, converse com alguém de confiança.'),
  agora: { keys: ['que horas', 'que dia e hoje', 'data de hoje', 'que dia'], a: () => { const d = new Date(); return { text: `Hoje é ${WEEK[d.getDay()]}, ${d.toLocaleDateString('pt-BR')}, e são ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` }; } },
});

/** Jeito de escrever do celular para a palavra inteira. */
const SLANG = { vc: 'voce', vcs: 'voces', q: 'que', oq: 'o que', qto: 'quanto', qnt: 'quanto', qnto: 'quanto', qnts: 'quantos', qntos: 'quantos', qtos: 'quantos', qts: 'quantos', qdo: 'quando', qnd: 'quando', qd: 'quando', ta: 'esta', to: 'estou', tou: 'estou', n: 'nao', nn: 'nao', hj: 'hoje', pq: 'porque', tbm: 'tambem', tb: 'tambem', obg: 'obrigado', blz: 'beleza', pag: 'paginas', pags: 'paginas', pg: 'paginas', lvr: 'livro', add: 'adicionar', adc: 'adicionar', mto: 'muito', mt: 'muito', eh: 'e' };
export const normalize = (text) => words(text).map((w) => {
  if (/^(k{2,}|(ha){2,}h?|(rs){2,}|(he){2,}h?)$/.test(w)) return 'kkk';
  const short = w.replace(/(\D)\1{2,}/g, '$1').replace(/([aeiouw])\1+$/, '$1').replace(/^(oi)i+$/, '$1');
  return SLANG[short] || short;
}).join(' ').split(' ').filter(Boolean);

export const reply = (id, c, seed = 0, extra) => ({ ...TOPICS[id].a(c, seed, extra), calm: !!TOPICS[id].calm, id });

const COMMON = new Set(['estou', 'esta', 'quero', 'como', 'voce', 'conta', 'livro', 'muito', 'favor', 'contar', 'minha', 'outro']);
const has = (typed, key) => {
  const k = normalize(key);
  // Erro de digitação: só em palavra de tamanho parecido, com a mesma inicial e que não seja palavra comum.
  return k.every((w) => typed.some((t) => t === w || (w.length >= 5 && t.length >= 4 && !COMMON.has(t) && t[0] === w[0] && Math.abs(t.length - w.length) <= 1 && (score(t, w) ?? 9) <= 1)));
};

const GENRE_WORDS = { romance: ['romance', 'amor'], fantasia: ['fantasia', 'magia', 'dragao'], suspense: ['suspense', 'misterio', 'policial'], terror: ['terror', 'horror', 'medo'], ficcao: ['ficcao', 'cientifica', 'espaco'], brasil: ['brasileiro', 'brasileiros', 'nacional'], mundo: ['classico', 'classicos'], jovem: ['jovem', 'adolescente'], pessoal: ['autoajuda', 'desenvolvimento'], historia: ['biografia', 'historia'] };
const RISK = /\b(me matar|suicid\w*|quero morrer|vontade de morrer|nao quero (mais )?viver|nao aguento mais (viver|a vida|a minha vida)|quero sumir|quero desaparecer|tirar (a )?minha vida|me cortar|me cortando|me machucar|sumir do mundo|acabar com tudo)\b/;
const NOT_WELL = /\bnao (estou |esta |ando |me sinto )?(muito |nada |tao )?(bem|legal|feliz|bom|boa)\b/;
const named = (title, typed) => { const t = words(title).filter((w) => w.length > 3); return t.length > 0 && t.every((w) => has(typed, w)); };

/** Conta simples, só para brincar: "quanto é 12 x 3". */
function sumUp(text) {
  const m = String(text).toLowerCase().match(/(-?\d{1,6})\s*([+\-*x×/]|mais|menos|vezes|dividido por)\s*(-?\d{1,6})/);
  if (!m) return null;
  const [a, b] = [Number(m[1]), Number(m[3])];
  const v = { '+': a + b, mais: a + b, '-': a - b, menos: a - b, '*': a * b, x: a * b, '×': a * b, vezes: a * b, '/': a / b, 'dividido por': a / b }[m[2]];
  return Number.isFinite(v) ? `Dá ${String(Math.round(v * 100) / 100).replace('.', ',')}. Conta eu faço, mas prefiro contar páginas.` : 'Dividir por zero não dá nem em livro de fantasia.';
}

/** Entende o que foi digitado por palavras-chave (aceita erro de digitação e abreviação). `last` = último assunto. */
export function answer(text, c, seed = 0, last = null) {
  const typed = normalize(text);
  if (!typed.length) return String(text).trim() ? reply('vago', c, seed) : null;
  const line = typed.join(' ');
  // Sinal de risco vem antes de qualquer outra resposta.
  if (RISK.test(line)) return reply('cuidado', c, seed);
  if (NOT_WELL.test(line)) return reply('mal', c, seed);
  if (last && TOPICS[last] && /^(e )?(outro|outra|mais um|mais uma|de novo|tem outro|tem outra|outra opcao)( ai)?$/.test(line)) return reply(last, c, seed);

  let best = null, points = 0;
  for (const [id, t] of Object.entries(TOPICS)) {
    const p = sum(t.keys, (k) => (has(typed, k) ? normalize(k).length * 2 + k.length / 100 : 0));
    if (p > points) { best = id; points = p; }
  }
  // Perguntas sobre quanto leu, por período.
  if (/\bquant[oa]s?\b/.test(line) && /\b(li|paginas|lido|livros)\b/.test(line)) {
    if (/\bfalta/.test(line)) { if (!/\bhoje\b/.test(line)) best = /\b(meta|ano)\b/.test(line) ? 'meta' : 'termino'; }
    else if (/\bontem\b/.test(line)) best = 'li_ontem';
    else if (/\bhoje\b/.test(line)) best = 'li_hoje';
    else if (/\bsemana\b/.test(line)) best = 'semana';
    else if (/\bmes\b/.test(line)) best = 'mes';
    else if (/\bano\b/.test(line)) best = 'ano';
  }
  const genre = Object.keys(GENRE_WORDS).find((g) => GENRE_WORDS[g].some((w) => typed.includes(w)));
  if (genre && /\b(indica|indicacao|sugere|sugestao|recomenda|livro|algo|quero ler|um)\b/.test(line) && !/\b(escrever|escrevo|publicar|grupo|clube)\b/.test(line)) {
    const g = GENRES.find((x) => x.id === genre), list = fresh(c, g, seed);
    if (list.length) return { id: 'genero:' + genre, text: `De <b>${g.name.toLowerCase()}</b>, experimente ${list.map((b) => `<b>${b.title}</b> (${b.author})`).join(' ou ')}.`, actions: [to('Procurar livros', '/discover')] };
  }
  if (last?.startsWith('genero:') && /^(e )?(outro|outra|mais um|mais uma|tem outro|tem outra)( ai)?$/.test(line)) return answer('me indica ' + GENRE_WORDS[last.slice(7)][0], c, seed, null);
  if (/\b(quem escreveu|de quem e|autor de|autora de|autor do|autora do)\b/.test(line)) {
    const b = GENRES.flatMap((g) => g.books).concat([...c.reading, ...c.want, ...c.read].map((u) => u.book)).find((x) => x.author && named(x.title, typed));
    return { id: 'autor', text: b ? `<b>${esc(b.title)}</b> é de ${esc(b.author)}.` : 'Esse eu não sei de cabeça. A busca mostra o autor.', actions: [to('Procurar livros', '/discover')] };
  }
  // Perguntou de um livro da estante pelo nome (sem ser uma pergunta de como fazer).
  const mine = [...c.reading, ...c.want, ...c.read].find((u) => named(u.book.title, typed));
  if (mine && !TOPICS[best]?.howto) {
    if (mine.status === 'reading') return { id: 'termino', text: finishIn(c, mine), actions: [to('Abrir o livro', '/book/' + mine.book_id)] };
    const where = mine.status === 'read' ? `Você já leu <b>${esc(mine.book.title)}</b>${mine.rating ? ` e deu nota ${String(Number(mine.rating)).replace('.', ',')}` : ''}.` : `<b>${esc(mine.book.title)}</b> está na sua lista Quero Ler.`;
    return { id: 'estante', text: where, actions: [to('Abrir o livro', '/book/' + mine.book_id)] };
  }
  const num = Number(typed.find((w) => /^\d{1,3}$/.test(w)));
  if (num && typed.some((w) => w.startsWith('min'))) return reply('tempo', c, seed, num);
  const math = sumUp(text);
  if (math) return { id: 'conta', text: math };
  if (best) return reply(best, c, seed);
  // Não entendeu: responde com leveza e oferece caminhos.
  return { id: null, text: pick([
    'Essa me pegou! Sou uma capivara de leitura, não sei de tudo. Posso ajudar com isto:',
    'Hum, essa eu não sei. Mas disto aqui eu entendo:',
    'Boa pergunta para um livro! Por aqui, consigo ajudar com:',
  ], doy() + seed), actions: [{ label: 'O que leio agora?', ask: 'proximo' }, { label: 'Como estou indo?', ask: 'resumo' }, { label: 'Me conta uma curiosidade', ask: 'curiosidade' }] };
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
