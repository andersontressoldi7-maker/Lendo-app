// Transforma linhas soltas (do PDF, da foto, do Word ou de texto colado) em parágrafos e capítulos.
export const LIMITE = 60000, LIM_TITULO = 120, MAX_CAPITULOS = 200;

const CAP = /^(cap[ií]tulo\b|pr[oó]logo\b|ep[ií]logo\b|parte\s+([ivx]+|\d+)\b)/i;
const FIM = /[.!?…:]["”»)\]]*$/;
const FALA = /^[—–―]/;
const NUMERAL = /^([IVXL]{1,7}|\d{1,3})\.?$/;
const SUMARIO = /^(sum[aá]rio|[ií]ndice|conte[uú]do)$/i;
export const mediana = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const percentil = (v, p) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
const soLetras = (t) => t.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');

const LIGA = { 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' };
const ACENTO = { '´': '\u0301', '`': '\u0300', 'ˆ': '\u0302', '˜': '\u0303', '¨': '\u0308' };
const compor = (letra, marca) => { const c = ((letra === 'ı' ? 'i' : letra) + marca).normalize('NFC'); return c.length === 1 ? c : null; };
// ligaduras, acentos soltos (PDF antigo de LaTeX) e acentos decompostos
export function limpar(t) {
  return t.replace(/[ﬀ-ﬆ]/g, (c) => LIGA[c] || c)
    .replace(/([´`ˆ˜¨])\s?(ı|[AEIOUNaeioun])/g, (m, a, l) => compor(l, ACENTO[a]) || m)
    .replace(/¸\s?([cC])|([cC])\s?¸/g, (m, a, b) => compor(a || b, '\u0327'))
    .replace(/(\p{L}) ([\u0300-\u036F])/gu, '$1$2')
    .replace(/\u00AD(?!$)/g, '')
    .normalize('NFC');
}

// calha vertical no meio da página que quase nenhum trecho atravessa
export function calha(items, W, de = 0.38, ate = 0.62, folga = 0.04) {
  if (items.length < 12) return null;
  let menos = Infinity, faixa = [];
  const passo = W / 200;
  for (let x = W * de; x <= W * ate; x += passo) {
    const cruza = items.filter((i) => i.x < x - 2 && i.x + i.w > x + 2).length;
    const dir = items.filter((i) => i.x >= x - 2).length, esq = items.filter((i) => i.x + i.w <= x + 2).length;
    if (cruza > items.length * folga || dir <= Math.max(5, items.length * 0.1) || esq <= items.length * 0.25) continue;
    if (cruza < menos) { menos = cruza; faixa = [x]; } else if (cruza === menos && x - faixa.at(-1) < passo * 1.5) faixa.push(x);
  }
  // o meio da faixa livre: assim nenhuma linha que só encosta na calha é tomada por título
  return faixa.length ? faixa[faixa.length >> 1] : null;
}

// colunas só numa parte da página (abaixo de um título ou autores, ou em volta de uma figura):
// procura um trecho alto em que nada atravessa o meio e há linhas largas dos dois lados
function calhaParcial(items, W) {
  let melhor = null, maior = 0, faixa = [];
  const ordem = [...items].sort((a, b) => b.y - a.y);
  const cheio = (v) => {
    const linhas = new Map();
    for (const i of v) { const k = Math.round(i.y / 3); (linhas.get(k) || linhas.set(k, []).get(k)).push(i); }
    const ls = [...linhas.values()].map((l) => l.sort((a, b) => a.x - b.x));
    // tabela tem buracos no meio das linhas; coluna de texto corrido, não
    const furadas = ls.filter((l) => l.some((i, n) => n && i.x - l[n - 1].x - l[n - 1].w > i.h * 2.5)).length;
    return ls.length >= 8 && furadas < ls.length * 0.15 && mediana(ls.map((l) => l.at(-1).x + l.at(-1).w - l[0].x)) > W * 0.25;
  };
  for (let x = W * 0.4; x <= W * 0.6; x += W / 200) {
    let trecho = [], soma = 0;
    const fechar = () => {
      if (cheio(trecho.filter((i) => i.x < x)) && cheio(trecho.filter((i) => i.x >= x - 2))) soma += trecho.length;
      trecho = [];
    };
    for (const i of ordem) if (i.x < x - 2 && i.x + i.w > x + 2) fechar(); else trecho.push(i);
    fechar();
    if (soma > maior) { maior = soma; faixa = [x]; } else if (soma && soma === maior) faixa.push(x);
  }
  if (faixa.length) melhor = faixa[faixa.length >> 1];
  return melhor;
}

// letra capitular: junta a letra grande ao começo da primeira linha ao lado
function capitulares(items, corpo, vocab) {
  let duvida = 0;
  const grandes = items.filter((i) => i.h > corpo * 1.8 && /^[“"«—–]?\s?\p{Lu}$/u.test(i.s.trim()));
  for (const d of grandes) {
    const ao = items.filter((i) => i !== d && i.x >= d.x + d.w - corpo * 0.3 && i.x < d.x + d.w + corpo * 3 && i.y >= d.y - corpo * 0.5 && i.y <= d.y + d.h);
    if (!ao.length) continue;
    const topo = Math.max(...ao.map((i) => i.y));
    const linha = ao.filter((i) => Math.abs(i.y - topo) < corpo * 0.4).sort((a, b) => a.x - b.x)[0];
    // o recuo das linhas ao lado da letra não é parágrafo novo
    for (const i of ao) if (i.x < d.x + d.w + corpo * 1.5) { i.w += i.x - d.x; i.x = d.x; }
    const letra = d.s.trim(), resto = linha.s.trimStart(), palavra = resto.match(/^\p{L}+/u)?.[0] || '';
    let espaco = false;
    if (/^[“"«—–]?\s?[AEOÉÀ]$/u.test(letra) && palavra) {
      const junto = vocab.has((letra.at(-1) + palavra).toLowerCase()), solto = vocab.has(palavra.toLowerCase());
      espaco = !junto && solto;
      if (junto === solto) duvida++;
    }
    linha.s = letra + (espaco ? ' ' : '') + resto;
    items.splice(items.indexOf(d), 1);
  }
  return duvida;
}

function linhas(items) {
  const out = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = out.at(-1);
    if (l && Math.abs(l.y - it.y) < Math.max(it.h, l.h) * 0.5) {
      l.items.push(it);
      if (it.h > l.h) { l.h = it.h; l.y = it.y; }
    } else out.push({ y: it.y, h: it.h, items: [it] });
  }
  return out.map((l) => {
    l.items.sort((a, b) => a.x - b.x);
    const h = mediana(l.items.map((i) => i.h));
    let t = '', fim = null;
    for (const i of l.items) {
      // número pequeno e levantado = chamada de nota de rodapé
      const nota = i.h < l.h * 0.8 && i.y > l.y + l.h * 0.15 && /^\s*(\d{1,3}|\*{1,3})\s*$/.test(i.s);
      if (!nota && fim !== null && i.x - fim > i.h * 0.18 && !/\s$/.test(t)) t += ' ';
      t += nota ? `[${i.s.trim()}]` : i.s; fim = i.x + i.w;
    }
    return { y: l.y, x: l.items[0].x, x2: fim, h, foto: l.items[0].foto, t: limpar(t).replace(/\s+/g, ' ').trim() };
  }).filter((l) => l.t);
}

// página -> linhas na ordem de leitura (duas colunas viram col 0 e col 1)
function ordenar(p) {
  const meio = p.itens.filter((i) => i.y > p.H * 0.07 && i.y < p.H * 0.93);
  const x = calha(meio, p.W) ?? calhaParcial(meio, p.W);
  // títulos de um lado e só números do outro é sumário ou tabela, não duas colunas
  const numeros = (v) => v.filter((i) => /^\s*(\d{1,4}|[ivxl]+)\s*$/i.test(i.s)).length > v.length * 0.6;
  if (!x || numeros(meio.filter((i) => i.x >= x))) return linhas(p.itens);
  p.colunas = true;
  const solto = (i) => i.y >= p.H * 0.93 || i.y <= p.H * 0.07 || (i.x < x - 2 && i.x + i.w > x + 2);
  const topo = Math.max(...p.itens.filter((i) => !solto(i)).map((i) => i.y));
  const todas = linhas(p.itens.filter(solto));
  const lado = (f, col) => linhas(p.itens.filter((i) => !solto(i) && f(i))).map((l) => ({ ...l, col }));
  const cols = [lado((i) => i.x < x, 0), lado((i) => i.x >= x, 1)];
  // linha que atravessa as colunas no meio da página (título de uma parte) separa o que vem antes do que vem depois
  const out = todas.filter((l) => l.y > topo);
  for (const corte of [...todas.filter((l) => l.y <= topo), { y: -Infinity }]) {
    for (const c of cols) while (c.length && c[0].y > corte.y) out.push(c.shift());
    if (corte.t) out.push(corte);
  }
  return out;
}

// cabeçalhos, rodapés e números de página
function tirarMargens(pags, corpo, entre) {
  const naMargem = (p, ls, i) => {
    const l = ls[i];
    if (l.y > p.H * 0.88 || l.y < p.H * 0.1) return true;
    // número solto antes ou depois do texto (página curta, mancha menor que a folha)
    const vizinha = i === 0 ? ls[1] : i === ls.length - 1 ? ls[i - 1] : null;
    if (vizinha && /^\d{1,4}$/.test(l.t) && Math.abs(l.y - vizinha.y) > entre * 1.6) return true;
    // primeira ou última linha bem separada do texto, perto da borda
    if (i === 0 && ls[1] && l.y > p.H * 0.8) return l.y - ls[1].y > entre * 1.6;
    if (i === ls.length - 1 && ls[i - 1] && l.y < p.H * 0.2) return ls[i - 1].y - l.y > entre * 1.6;
    return false;
  };
  const chave = (t) => soLetras(t.replace(/\b[ivxl]+\b/gi, ''));
  const numero = (t) => { const m = t.match(/^[-–—[( |·•]*(?:p[aá]g(?:ina|\.)?\s*)?(\d{1,4}|[ivxl]+)(?:\s*(?:de|\/)\s*\d+)?[-–—\]) |·•]*$/i); return m ? m[1] : null; };
  const rep = new Map(), desloc = new Map(), noMeio = new Map(), topo = new Map();
  // cabeçalho em maiúsculas "CAPÍTULO 1. NOME    1.6. SEÇÃO": o começo se repete no alto das páginas
  const corrido = (p, l, i) => i === 0 && l.y > p.H * 0.85 && l.h <= corpo * 1.05 && /^(CAP[IÍ]TULO|AP[EÊ]NDICE)\s+[\dA-Z]+\.\s+\P{Ll}+$/u.test(l.t) ? l.t.slice(0, 22) : null;
  pags.forEach((p, n) => {
    p.ls.forEach((l, i) => {
      const c = corrido(p, l, i); if (c) topo.set(c, (topo.get(c) || 0) + 1);
      if (!naMargem(p, p.ls, i)) { const m = chave(l.t); if (m) noMeio.set(m, (noMeio.get(m) || 0) + 1); return; }
      const num = numero(l.t), k = chave(l.t);
      if (num && /^\d+$/.test(num)) desloc.set(num - n, (desloc.get(num - n) || 0) + 1);
      else if (k) { const s = rep.get(k) || new Set(); rep.set(k, s.add(n)); }
    });
  });
  // cabeçalhos alternados (autor numa página, título na outra) aparecem em poucas páginas num livro curto
  const minimo = Math.min(3, Math.max(2, Math.ceil(pags.length * 0.3)));
  let removidas = 0; const textos = new Set();
  const isolada = (ls, i) => {
    const viz = ls[i].y > ls[0].y - entre ? ls[i + 1] : ls[i - 1];
    return !viz || Math.abs(ls[i].y - viz.y) > entre * 1.5;
  };
  // cabeçalho de duas linhas: as duas juntas estão separadas do texto
  const duplo = (ls, i) => {
    const [a, b, c] = i < 2 ? [ls[0], ls[1], ls[2]] : [ls.at(-1), ls.at(-2), ls.at(-3)];
    return (ls[i] === a || ls[i] === b) && !!c && Math.abs(b.y - c.y) > entre * 1.5;
  };
  // linha quase cheia é texto corrido, mesmo no começo ou no fim de um parágrafo
  const cheia = mediana(pags.flatMap((p) => p.ls.map((l) => l.t.length)));
  // linha que termina como frase é texto do livro (fala curta que se repete, fim de parágrafo)
  const FIM_DE_FRASE = /[.!?…,;:\-]["”»']?$/;
  pags.forEach((p, n) => {
    p.ls = p.ls.filter((l, i) => {
      if (topo.get(corrido(p, l, i)) >= 2 || (corrido(p, l, i) && /\s\d+\.\d+\.?\s/.test(l.t))) { removidas++; return false; }
      if (!naMargem(p, p.ls, i) || l.h > corpo * (l.foto ? 1.4 : 1.2)) return true;
      const num = numero(l.t), borda = l.y > p.H * 0.9 || l.y < p.H * 0.09;
      let fora = false;
      if (num) fora = /^\d+$/.test(num) ? desloc.get(num - n) >= 2 || borda : borda || l.y < p.H * 0.1;
      // cabeçalho com número de página, que muda a cada capítulo
      else if (i === 0 && /^(\d+\s+\P{Ll}+|\P{Ll}+\s+\d+)$/u.test(l.t) && !CAP.test(l.t)) fora = true;
      // só sai o que está em letra menor ou separado do texto e não parece frase
      else if (rep.get(chave(l.t))?.size >= minimo && !(noMeio.get(chave(l.t)) >= 2) && l.t.length < 90 && (l.h < corpo * 0.95 || (!FIM_DE_FRASE.test(l.t) && l.t.length < cheia * 0.75 && (isolada(p.ls, i) || duplo(p.ls, i))))) { fora = true; textos.add(l.t.replace(/^\d+\s*|\s*\d+$/g, '')); }
      if (fora) removidas++;
      return !fora;
    });
  });
  return { removidas, textos: [...textos] };
}

// sumário/índice não é capítulo
function tirarSumario(pags) {
  const fora = []; let dentro = false;
  const guia = (l) => /(?:\.\s?){3,}\s*(\d+|[ivxl]+)?$|…\s*\d+$/i.test(l.t);
  const entrada = (l) => guia(l) || /\s(\d{1,4}|[ivxl]+)$/i.test(l.t);
  for (const p of pags) {
    const h = p.ls.findIndex((l) => SUMARIO.test(l.t));
    const resto = p.ls.slice(h + 1), parte = resto.filter(entrada).length / (resto.length || 1);
    let corta = false, de = 0;
    if (h >= 0 && h < 4 && resto.length >= 2 && (parte >= 0.6 || resto.every((l) => l.t.length < 70 && !/[.!?]$/.test(l.t)))) { corta = true; de = h; }
    else if (dentro && p.ls.length >= 3 && p.ls.filter(entrada).length >= p.ls.length * 0.7) corta = true;
    else if (p.ls.length >= 5 && p.ls.filter(guia).length >= p.ls.length * 0.6) corta = true;
    dentro = corta;
    if (corta) { p.ls = p.ls.slice(0, de); fora.push(p.n); }
  }
  return [...new Set(fora)];
}

// notas de rodapé: letra menor no pé da página
function separarNotas(pags, corpo, entre) {
  let total = 0;
  const marca = /^(?:\[(\d{1,3}|\*{1,3})\]|(\d{1,3}|\*{1,3}|†)(?=[\s.)\]]|\p{L}))[.)\]]?\s*/u;
  for (const p of pags) {
    let s = p.ls.length;
    while (s > 0 && p.ls[s - 1].h < corpo * 0.9 && p.ls[s - 1].y < p.H * 0.5) s--;
    while (s < p.ls.length && !marca.test(p.ls[s].t)) s++;
    if (s === p.ls.length || s === 0) continue;
    // lista numerada no meio de um texto em letra menor não é nota: a nota é menor que a linha acima dela
    if (p.ls[s].h > p.ls[s - 1].h * 0.92) continue;
    const notas = [];
    for (const l of p.ls.slice(s)) {
      const m = l.t.match(marca);
      if (m) notas.push({ n: m[1] || m[2], t: l.t.slice(m[0].length) });
      else notas.at(-1).t += ' ' + l.t;
    }
    p.ls = p.ls.slice(0, s);
    for (const nota of notas) {
      const dono = p.ls.find((l) => l.t.includes(`[${nota.n}]`)) || p.ls.at(-1);
      (dono.notas ||= []).push(`[Nota ${nota.n}: ${nota.t}]`); total++;
    }
  }
  return total;
}

const romano = (s) => [...s].reduce((t, c, i) => { const v = { I: 1, V: 5, X: 10, L: 50 }; return t + (v[c] < v[s[i + 1]] ? -v[c] : v[c]); }, 0);
// capítulos só com número (1, 2, 3 ou I, II, III): vale se formarem sequência
function marcarNumerais(pags, entre) {
  const cand = [];
  for (const p of pags) p.ls.forEach((l, i) => {
    const m = l.t.match(NUMERAL) || l.t.match(/^([IVXL]{1,7})\s*[-–—.]\s+\p{Lu}.{0,60}$/u);
    const a = p.ls[i - 1];
    if (m && (!a || a.y - l.y > entre * 1.35 || l.h > a.h * 1.2)) cand.push({ l, v: /\d/.test(m[1]) ? +m[1] : romano(m[1]) });
  });
  let seq = [];
  const fechar = () => { if (seq.length >= 2) for (const c of seq) c.l.capitulo = true; seq = []; };
  for (const c of cand) {
    if (seq.length && c.v === seq.at(-1).v + 1) seq.push(c);
    else if (c.v === 1) { fechar(); seq = [c]; }
  }
  fechar();
}

// marcadores do próprio PDF (bookmarks) viram capítulos
function aplicarMarcadores(pags, marcadores) {
  const uteis = marcadores.filter((m) => m.t && !/^(p[aá]gina\s*)?\d+$|^(capa|sum[aá]rio|[ií]ndice)$/i.test(m.t));
  if (uteis.length < 2 || uteis.length > 400) return 0;
  let achados = 0;
  for (const m of uteis) {
    const p = pags.find((x) => x.n === m.n && (m.x == null || x.x1 == null || (m.x >= x.x0 && m.x < x.x1))) || pags.find((x) => x.n === m.n);
    if (!p?.ls.length) continue;
    const alvo = soLetras(m.t);
    let i = p.ls.findIndex((l) => alvo && soLetras(l.t).length > 1 && (soLetras(l.t) === alvo || (l.t.length < LIM_TITULO && alvo.endsWith(soLetras(l.t)) && soLetras(l.t).length >= alvo.length * 0.5)));
    if (i < 0) {
      i = m.y == null ? 0 : p.ls.findIndex((l) => l.y <= m.y + l.h);
      if (i < 0) i = p.ls.length;
      const ref = p.ls[i] || p.ls.at(-1);
      p.ls.splice(i, 0, { ...ref, t: limpar(m.t), capitulo: true, notas: undefined });
    } else p.ls[i].capitulo = true;
    achados++;
  }
  return achados;
}

export function montar(pags, { marcadores = [] } = {}) {
  const avisos = [];
  const vocab = new Set(pags.flatMap((p) => p.itens.flatMap((i) => i.s.toLowerCase().match(/\p{L}{2,}/gu) || [])));
  const corpoItens = mediana(pags.flatMap((p) => p.itens.map((i) => i.h)));
  let capDuvida = 0;
  for (const p of pags) { capDuvida += capitulares(p.itens, corpoItens, vocab); p.ls = ordenar(p); }
  const colunas = [...new Set(pags.filter((p) => p.colunas).map((p) => p.n))];
  if (colunas.length) avisos.push(`Há páginas em duas colunas (${faixas(colunas)}). Confira a ordem do texto.`);
  if (capDuvida) avisos.push('Há letra grande no começo de capítulo. Confira a primeira palavra de cada um.');

  for (const p of pags) for (const l of p.ls) l.t = juntarEspacadas(l.t, vocab);
  let todas = pags.flatMap((p) => p.ls);
  const corpo = mediana(todas.map((l) => l.h));
  const gaps = [];
  for (const p of pags) p.ls.forEach((l, i) => { const a = p.ls[i - 1]; if (a && a.y > l.y) gaps.push(a.y - l.y); });
  const entre = mediana(gaps);

  const { removidas, textos } = tirarMargens(pags, corpo, entre);
  if (textos.length) avisos.push(`Tirei cabeçalhos ou rodapés repetidos: ${textos.slice(0, 4).map((t) => `“${t}”`).join(', ')}${textos.length > 4 ? '…' : ''}.`);
  const antes = pags.flatMap((p) => p.ls);
  const sumario = tirarSumario(pags);
  const ficaram = new Set(pags.flatMap((p) => p.ls));
  const indice = antes.filter((l) => !ficaram.has(l)).map((l) => soLetras(l.t));
  if (sumario.length) avisos.push(`O sumário (página ${faixas(sumario)}) ficou de fora.`);
  const notas = separarNotas(pags, corpo, entre);
  if (notas) avisos.push(`${notas} ${notas === 1 ? 'nota de rodapé foi colocada' : 'notas de rodapé foram colocadas'} logo depois do parágrafo, entre colchetes.`);
  const comMarcadores = aplicarMarcadores(pags, marcadores) >= 2;
  marcarNumerais(pags, entre);
  marcarDestaques(pags, corpo, entre);
  todas = pags.flatMap((p) => p.ls);

  // largura normal de uma linha cheia, medida a partir da margem esquerda da página
  const grupos = pags.flatMap((p) => {
    const g = new Map(); for (const l of p.ls) (g.get(l.col) || g.set(l.col, []).get(l.col)).push(l);
    return [...g.values()];
  });
  const larguras = [[], []];
  for (const ls of grupos) {
    const esq = mediana(ls.map((l) => l.x));
    const base = Math.min(...ls.filter((l) => l.x >= esq - corpo * 3).map((l) => l.x));
    for (const l of ls) { l.base = base; larguras[l.col === undefined ? 0 : 1].push(l.x2 - base); }
  }
  const cheia = larguras.map((v) => percentil(v, 0.95));
  // texto justificado: a própria página (ou coluna) diz a largura, mesmo sendo mais estreita que as outras
  const propria = new Map();
  for (const ls of grupos) {
    const v = ls.map((l) => l.x2 - l.base), max = percentil(v, 0.95);
    if (v.length >= 8 && v.filter((w) => Math.abs(w - max) < corpo * 0.6).length >= v.length * 0.4) for (const l of ls) propria.set(l, max);
  }
  // sobrava espaço para a palavra seguinte? então a quebra foi de propósito (verso ou fim de parágrafo)
  todas.forEach((l, i) => {
    const b = todas[i + 1];
    if (!b) return;
    const palavra = (b.t.match(/^\S+/)[0].length / b.t.length) * (b.x2 - b.x);
    l.proposital = (propria.get(l) ?? cheia[l.col === undefined ? 0 : 1]) - (l.x2 - l.base) > palavra + corpo * 2;
  });
  const recuadas = todas.filter((l) => l.x - l.base > corpo * 0.8 && l.x - l.base < corpo * 4).length;
  const marcado = gaps.filter((g) => g > entre * 1.35).length + recuadas > todas.length * 0.05;

  const baixo = todas.map((l) => l.t).join('\n').toLowerCase();
  const blocos = []; let ant = null, duvidas = 0, versos = 0;
  let idx = 0;
  for (const ls of grupos) ls.forEach((l, i) => {
    const a = ls[i - 1], k = idx++;
    const grande = !l.destaque && l.h > corpo * (l.foto ? 1.45 : 1.25) && /\p{L}|^\d+$/u.test(l.t) && !(l.foto && /^\p{Ll}/u.test(l.t));
    const cabe = l.t.length <= LIM_TITULO && !/\.{4,}|[,;]$/.test(l.t);
    // um título só continua na linha de baixo se ela tiver o mesmo tamanho de letra
    const espaco = a && a.y - l.y > entre * 1.35;
    const titulo = l.capitulo || (cabe && !l.destaque && !l.t.endsWith('.') && ((CAP.test(l.t) && !/^\p{Ll}/u.test(l.t) && !(a && /[\p{Ll},]$/u.test(a.t) && !espaco && Math.abs(a.h - l.h) < l.h * 0.05)) || (grande && !comMarcadores))) || (ant?.titulo && grande && cabe && (CAP.test(ant.t) || Math.abs(l.h - ant.h) < ant.h * 0.1));
    const solto = !titulo && grande && cabe;
    const recuo = l.x - l.base > corpo * 0.8;
    // verso: pelo menos duas quebras de propósito seguidas, sem travessão de fala
    const verso = ant && !ant.titulo && !FALA.test(l.t) && ant.proposital && !/\p{Ll}[-\u00AD\u2010]$/u.test(ant.t) && (todas[k - 2]?.proposital || l.proposital)
      && !(recuo && marcado && FIM.test(ant.t) && l.x - ant.x > corpo * 0.8)
      // linha cheia logo depois de uma fala curta é a narração seguinte, não um verso
      && !(FALA.test(ant.t) && FIM.test(ant.t) && !l.proposital);
    const fala = ant && FALA.test(l.t) && /^[—–―]\s*[\p{Lu}¿¡"“]/u.test(l.t) && FIM.test(ant.t);
    const novo = l.destaque ? !(ant?.destaque) : ant?.destaque || !ant || titulo || solto || ant.titulo || ant.solto || espaco || (!verso && (recuo || fala || (FALA.test(ant.t) && FIM.test(ant.t) && ant.proposital && /^\p{Lu}/u.test(l.t)) || ((!marcado || !a) && FIM.test(ant.t) && ant.proposital)));
    let bloco;
    if (titulo && ant?.titulo && !CAP.test(ant.t) && Math.abs(l.h - ant.h) < ant.h * 0.1) (bloco = blocos.at(-1)).t += ' ' + l.t;
    else if (titulo) blocos.push(bloco = { titulo: true, t: l.t, h: l.h });
    else if (novo) blocos.push(bloco = { t: l.t });
    else {
      bloco = blocos.at(-1);
      const m = bloco.t.match(/(\p{L}+)[-\u00AD\u2010]$/u), prox = l.t.match(/^\p{Ll}+/u)?.[0];
      if (verso) { bloco.t += '\n' + l.t; versos++; }
      else if (m && prox) {
        const com = `${m[1]}-${prox}`.toLowerCase(), sem = (m[1] + prox).toLowerCase();
        const mole = bloco.t.endsWith('\u00AD');
        const manter = !mole && (baixo.includes(com) || (!baixo.includes(sem) && /^(me|te|se|lhes?|los?|las?|nos|vos|feira)$/.test(prox)));
        if (!mole && !baixo.includes(com) && !baixo.includes(sem)) duvidas++;
        bloco.t = (manter ? bloco.t : bloco.t.slice(0, -1)) + l.t;
      } else bloco.t += ' ' + l.t;
    }
    if (l.notas) (bloco.notas ||= []).push(...l.notas);
    ant = { ...l, titulo, solto };
  });
  if (duvidas) avisos.push(`Confira palavras com hífen no fim da linha (${duvidas} em dúvida).`);
  if (versos) avisos.push('Mantive as quebras de linha onde parece haver versos. Confira.');
  rebaixarSubtitulos(blocos, indice);
  return { chapters: capitulos(blocos, avisos), avisos, removidas };
}

// frase de abertura em letra maior (várias linhas, com ponto no fim)
function marcarDestaques(pags, corpo, entre) {
  for (const p of pags) {
    let grupo = [];
    const fechar = () => {
      const t = grupo.map((l) => l.t).join(' ');
      if (grupo.length >= 2 && t.length > 60 && /[.!?…]["”»')]?$/.test(t)) for (const l of grupo) l.destaque = true;
      grupo = [];
    };
    for (const l of p.ls) {
      const a = grupo.at(-1);
      if (a && (Math.abs(l.h - a.h) > a.h * 0.06 || a.y - l.y > l.h * 2 || a.y <= l.y)) fechar();
      if (l.h > corpo * 1.08 && !l.capitulo && !CAP.test(l.t)) grupo.push(l); else fechar();
    }
    fechar();
  }
}

// havendo títulos grandes (capítulos) e muitos menores (seções), os menores ficam dentro do capítulo
function rebaixarSubtitulos(blocos, indice) {
  const titulos = blocos.filter((b) => b.titulo && b.h);
  const grande = Math.max(0, ...titulos.map((b) => b.h).filter((h) => titulos.filter((x) => Math.abs(x.h - h) < h * 0.06).length >= 5));
  // ficam como capítulo: o que está no sumário e o nome que vem junto do número ou de "Capítulo 1"
  const listado = (t) => { const k = soLetras(t); return k.length > 4 && indice.includes(k); };
  const menores = titulos.filter((b) => b.h < grande * 0.72 && !CAP.test(b.t) && !blocos[blocos.indexOf(b) - 1]?.titulo && !listado(b.t));
  if (menores.length > (titulos.length - menores.length)) for (const b of menores) b.titulo = false;
}

// "F O N T E S" -> "FONTES"; com várias palavras, separa pelas palavras que o próprio livro usa
function juntarEspacadas(t, vocab) {
  return t.replace(/^\d(?: \d){1,3}$/, (m) => m.replace(/ /g, '')).replace(/(?<!\p{L})\p{L}(?: \p{L}){3,}(?!\p{L})/gu, (m) => {
    const s = m.replace(/ /g, ''), baixo = s.toLowerCase(), melhor = [[]];
    for (let i = 1; i <= s.length; i++) for (let j = Math.max(0, i - 20); j < i; j++) {
      if (melhor[j] && i - j > 1 && vocab.has(baixo.slice(j, i)) && (!melhor[i] || melhor[j].length + 1 < melhor[i].length)) melhor[i] = [...melhor[j], s.slice(j, i)];
    }
    return melhor[s.length]?.join(' ') || s;
  }).replace(/^(cap[ií]tulo|parte) (\d) (\d)$/iu, '$1 $2$3');
}

// blocos {t, titulo, notas} -> capítulos dentro dos limites do banco
export function capitulos(blocos, avisos) {
  const caps = []; let cap = null;
  for (const b of blocos) {
    if (b.titulo) {
      if (cap && !cap.ps.length) cap.title += ' - ' + b.t; else caps.push(cap = { title: b.t, ps: [] });
    } else {
      if (!cap) caps.push(cap = { title: '', ps: [] });
      cap.ps.push(b.t);
    }
    if (b.notas) cap.ps.push(...b.notas);
  }
  if (!caps.some((c) => c.title)) avisos.push('Não encontrei títulos de capítulo. Use “Dividir aqui” para separar.');
  let chapters = [];
  for (const c of caps) {
    const partes = [''];
    for (let p of c.ps) {
      while (p.length > LIMITE) { let k = Math.max(p.lastIndexOf(' ', LIMITE), p.lastIndexOf('\n', LIMITE)); if (k < 1) k = LIMITE; partes.push(p.slice(0, k), ''); p = p.slice(k).trim(); }
      const j = partes.at(-1) ? partes.at(-1) + '\n\n' + p : p;
      if (j.length > LIMITE) partes.push(p); else partes[partes.length - 1] = j;
    }
    const uteis = partes.filter(Boolean);
    (uteis.length ? uteis : ['']).forEach((content, i) => {
      const title = uteis.length < 2 ? c.title : c.title ? `${c.title.slice(0, LIM_TITULO - 12)} (parte ${i + 1})` : `Parte ${i + 1}`;
      chapters.push({ title: title.slice(0, LIM_TITULO), content });
    });
  }
  if (chapters.length > MAX_CAPITULOS) {
    const junto = (c) => [c.title, c.content].filter(Boolean).join('\n\n');
    let juntou = false;
    while (chapters.length > MAX_CAPITULOS) {
      let m = -1, menor = Infinity;
      for (let i = 0; i < chapters.length - 1; i++) { const t = chapters[i].content.length + junto(chapters[i + 1]).length; if (t < menor) { menor = t; m = i; } }
      if (menor + 2 > LIMITE) break;
      chapters.splice(m, 2, { title: chapters[m].title, content: [chapters[m].content, junto(chapters[m + 1])].filter(Boolean).join('\n\n') });
      juntou = true;
    }
    if (juntou) avisos.push(`O máximo é de ${MAX_CAPITULOS} capítulos. Juntei os menores; os títulos ficaram dentro do texto.`);
  }
  return chapters;
}

export function faixas(ns) {
  const out = [];
  for (const n of ns) { const u = out.at(-1); if (u && n === u[1] + 1) u[1] = n; else out.push([n, n]); }
  const txt = out.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a} a ${b}`));
  return txt.length > 8 ? txt.slice(0, 8).join(', ') + '…' : txt.join(', ');
}
