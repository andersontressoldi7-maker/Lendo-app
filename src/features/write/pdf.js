// PDF -> capítulos {title, content} + avisos. Lido no próprio aparelho: o arquivo não é enviado.
export const LIMITE = 60000, LIM_TITULO = 120;
const CAP = /^(cap[ií]tulo\b|pr[oó]logo\b|ep[ií]logo\b|parte\s+([ivx]+|\d+)\b)/i;
const FIM = /[.!?…:]["”»)]?$/;
const COMUNS = new Set('a o e de que do da em um uma não para com se os as no na por mais ele ela'.split(' '));
const mediana = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

// calha vertical no meio da página que quase nenhum trecho atravessa
function calha(items, W) {
  if (items.length < 20) return null;
  let melhor = null, menos = Infinity;
  for (let x = W * 0.38; x <= W * 0.62; x += 3) {
    const cruza = items.filter((i) => i.x < x - 2 && i.x + i.w > x + 2).length;
    const dir = items.filter((i) => i.x >= x).length, esq = items.filter((i) => i.x + i.w <= x).length;
    if (cruza <= items.length * 0.04 && cruza < menos && dir > Math.max(5, items.length * 0.1) && esq > items.length * 0.25) { melhor = x; menos = cruza; }
  }
  return melhor;
}
function linhas(items) {
  const out = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = out.at(-1);
    if (l && Math.abs(l.y - it.y) < it.h * 0.5) l.items.push(it); else out.push({ y: it.y, items: [it] });
  }
  return out.map((l) => {
    l.items.sort((a, b) => a.x - b.x);
    let t = '', fim = null;
    for (const i of l.items) { if (fim !== null && i.x - fim > i.h * 0.18 && !/\s$/.test(t)) t += ' '; t += i.s; fim = i.x + i.w; }
    return { y: l.y, x: l.items[0].x, x2: fim, h: mediana(l.items.map((i) => i.h)), t: t.replace(/\s+/g, ' ').trim() };
  }).filter((l) => l.t);
}

export async function extrair(pdfjs, data, { password, progresso } = {}) {
  const task = pdfjs.getDocument({ data, password, verbosity: 0 });
  let doc;
  try { doc = await task.promise; } catch (e) {
    await task.destroy();
    const erro = e.name === 'PasswordException' ? (e.code === 2 ? 'senha-errada' : 'precisa-senha') : e.name === 'InvalidPDFException' ? 'arquivo-invalido' : 'falha: ' + e.message;
    return { erro };
  }
  try {
    const avisos = [], pags = [], semTexto = [], comImagem = [], colunas = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), [, , W, H] = page.view;
      const tc = await page.getTextContent();
      const items = tc.items.filter((i) => i.str?.trim() && Math.abs(i.transform[1]) < 0.01) // ignora marca d'água girada
        .map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: i.height || Math.abs(i.transform[3]) }));
      const chars = items.reduce((s, i) => s + i.s.length, 0);
      const ops = (await page.getOperatorList()).fnArray;
      if (ops.some((f) => f === pdfjs.OPS.paintImageXObject || f === pdfjs.OPS.paintInlineImageXObject)) comImagem.push(n);
      if (chars < 20) semTexto.push(n);
      const corpo = items.filter((i) => i.y > H * 0.07 && i.y < H * 0.93);
      const x = calha(corpo, W);
      let ls;
      if (x) {
        colunas.push(n);
        const margem = (i) => i.y >= H * 0.93 || i.y <= H * 0.07 || (i.x < x && i.x + i.w > x);
        ls = [...linhas(items.filter(margem)), ...linhas(items.filter((i) => !margem(i) && i.x < x)).map((l) => ({ ...l, col: 0 })), ...linhas(items.filter((i) => !margem(i) && i.x >= x)).map((l) => ({ ...l, col: 1 }))];
      } else ls = linhas(items);
      pags.push({ n, H, ls });
      page.cleanup(); progresso?.(n, doc.numPages);
    }
    // escaneado / misto
    if (semTexto.length >= doc.numPages * 0.8) return { erro: 'so-imagem', paginas: doc.numPages };
    if (semTexto.length) avisos.push(`Páginas sem texto (imagem ou em branco), que ficaram de fora: ${semTexto.join(', ')}.`);
    const fotoComTexto = comImagem.filter((n) => !semTexto.includes(n));
    if (fotoComTexto.length > doc.numPages * 0.5) avisos.push('Parece um livro escaneado. Confira o texto inteiro, porque podem faltar letras.');
    if (colunas.length) avisos.push(`Há páginas em duas colunas (${colunas.join(', ')}). Confira a ordem do texto.`);

    // cabeçalho, rodapé e número de página
    const chave = (t) => t.toLowerCase().replace(/\d+/g, '#');
    const margem = (p, l) => l.y > p.H * 0.88 || l.y < p.H * 0.1;
    const rep = new Map();
    for (const p of pags) for (const k of new Set(p.ls.filter((l) => margem(p, l)).map((l) => chave(l.t)))) rep.set(k, (rep.get(k) || 0) + 1);
    let removidas = 0;
    for (const p of pags) p.ls = p.ls.filter((l) => {
      // cabeçalho que muda a cada capítulo: 1ª linha, em maiúsculas, com número da página
      const corrido = l === p.ls[0] && /^(\d+\s+\P{Ll}+|\P{Ll}+\s+\d+)$/u.test(l.t) && !/^(cap[ií]tulo|parte) \d+$/i.test(l.t);
      const fora = margem(p, l) && (corrido || /^[-–— ]*(\d+|[ivxl]+)[-–— ]*$/i.test(l.t) || rep.get(chave(l.t)) >= Math.max(2, pags.length * 0.3));
      if (fora) removidas++; return !fora;
    });

    const todas = pags.flatMap((p) => p.ls);
    const texto = todas.map((l) => l.t).join('\n');
    // texto ilegível (fonte sem mapa unicode etc.)
    const lixo = (texto.match(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\uE000-\uF8FF\uFFFD]/g) || []).length / (texto.length || 1);
    const palavras = texto.toLowerCase().match(/\S+/g) || [];
    const comuns = palavras.filter((w) => COMUNS.has(w)).length / (palavras.length || 1);
    if (lixo > 0.005 || (palavras.length > 50 && comuns < 0.08)) return { erro: 'texto-ilegivel', lixo, comuns };

    if (lixo > 0) avisos.push('Há caracteres estranhos. Procure letras faltando, acentos e travessões.');
    // parágrafos
    const corpoH = mediana(todas.map((l) => l.h));
    const gaps = [];
    for (const p of pags) p.ls.forEach((l, i) => { const a = p.ls[i - 1]; if (a && a.y > l.y) gaps.push(a.y - l.y); });
    const entre = mediana(gaps);
    const baixo = texto.toLowerCase();
    const blocos = []; let ant = null, duvidas = 0;
    // o livro marca parágrafo com recuo ou espaço? então "linha curta" só vale na virada de página/coluna
    let recuadas = 0;
    for (const p of pags) for (const col of [undefined, 0, 1]) {
      const ls = p.ls.filter((l) => l.col === col), m = mediana(ls.map((l) => l.x));
      recuadas += ls.filter((l) => l.x - m > corpoH * 0.8 && l.x - m < corpoH * 4).length;
    }
    const marcado = gaps.filter((g) => g > entre * 1.35).length + recuadas > todas.length * 0.05;
    for (const p of pags) {
      const grupos = new Map(); for (const l of p.ls) (grupos.get(l.col) || grupos.set(l.col, []).get(l.col)).push(l);
      for (const ls of grupos.values()) {
        const esq = mediana(ls.map((l) => l.x)), largura = Math.max(...ls.map((l) => l.x2));
        const base = Math.min(...ls.filter((l) => l.x >= esq - corpoH * 3).map((l) => l.x));
        ls.forEach((l, i) => {
          const a = ls[i - 1];
          const titulo = (CAP.test(l.t) || l.h > corpoH * 1.25) && l.t.length <= LIM_TITULO && !/\.{4,}|[.,;]$/.test(l.t);
          const recuo = l.x - base > corpoH * 0.8;
          const novo = !ant || titulo || ant.titulo || recuo || (a && a.y - l.y > entre * 1.35) || ((!marcado || !a) && FIM.test(ant.t) && ant.x2 < ant.largura - corpoH * 4);
          if (titulo) blocos.push({ titulo: true, t: l.t, h: l.h });
          else if (novo) blocos.push({ t: l.t });
          else {
            const b = blocos.at(-1), m = b.t.match(/(\p{L}+)[-\u00AD\u2010]$/u), prox = l.t.match(/^\p{Ll}+/u)?.[0];
            if (m && prox) {
              const com = `${m[1]}-${prox}`.toLowerCase(), sem = (m[1] + prox).toLowerCase();
              const manter = baixo.includes(com) || (!baixo.includes(sem) && /^(lhes?|los?|las?|nos|feira)$/.test(prox));
              if (!baixo.includes(com) && !baixo.includes(sem)) duvidas++;
              b.t = (manter ? b.t : b.t.slice(0, -1)) + l.t;
            } else b.t += ' ' + l.t;
          }
          ant = { ...l, titulo, largura };
        });
      }
    }
    if (duvidas) avisos.push(`Confira palavras com hífen no fim da linha (${duvidas} em dúvida).`);

    // capítulos (duas linhas de título seguidas viram uma) e limite de 60000
    const caps = []; let cap = null;
    for (const b of blocos) {
      if (b.titulo) {
        if (cap && !cap.ps.length) cap.title += ' - ' + b.t; else caps.push(cap = { title: b.t, ps: [] });
      } else { if (!cap) caps.push(cap = { title: '', ps: [] }); cap.ps.push(b.t); }
    }
    if (!caps.some((c) => c.title)) avisos.push('Não encontrei títulos de capítulo. Use “Dividir aqui” para separar.');
    const chapters = [];
    for (const c of caps) {
      const partes = ['']; 
      for (let p of c.ps) {
        while (p.length > LIMITE) { let k = p.lastIndexOf(' ', LIMITE); if (k < 1) k = LIMITE; partes.push(p.slice(0, k), ''); p = p.slice(k).trim(); }
        const j = partes.at(-1) ? partes.at(-1) + '\n\n' + p : p;
        if (j.length > LIMITE) partes.push(p); else partes[partes.length - 1] = j;
      }
      const uteis = partes.filter(Boolean);
      (uteis.length ? uteis : ['']).forEach((content, i) => chapters.push({ title: (uteis.length > 1 ? `${c.title || 'Capítulo'}`.slice(0, LIM_TITULO - 12) + ` (parte ${i + 1})` : c.title).slice(0, LIM_TITULO), content }));
    }
    return { chapters, avisos, removidas, paginas: doc.numPages };
  } finally { await task.destroy(); }
}
