// Leitura de páginas pela imagem (OCR), no próprio aparelho. Os arquivos vão dentro do app (ver vite.config.js).
import { createWorker } from 'tesseract.js';
import { simd } from 'wasm-feature-detect';
import { calha } from './montar.js';

const url = (p) => new URL(p, document.baseURI).href;
const RECICLAR = 40; // a memória do leitor só cresce: recomeça de tempos em tempos

const cancelavel = (promessa, signal) => new Promise((ok, falha) => {
  const sair = () => falha(new DOMException('Cancelado', 'AbortError'));
  if (signal?.aborted) return sair();
  signal?.addEventListener('abort', sair, { once: true });
  promessa.then(ok, falha).finally(() => signal?.removeEventListener('abort', sair));
});

async function abrir() {
  let falhar;
  const erro = new Promise((_, f) => { falhar = f; });
  const pronto = createWorker('por', 1, {
    workerPath: url('ocr/worker.min.js'), corePath: url('ocr/tesseract-core-simd-lstm.wasm.js'), langPath: url('ocr'),
    gzip: false, cacheMethod: 'none', workerBlobURL: false,
    errorHandler: (e) => falhar(new Error(String(e))),
  });
  let prazo;
  try {
    return await Promise.race([pronto, erro, new Promise((_, f) => { prazo = setTimeout(() => f(new Error('demorou')), 60000); })]);
  } finally { clearTimeout(prazo); }
}

// quantos pontos escuros há em cada coluna de uma miniatura
function tinta(canvas, w = 200, limite = 450) {
  const h = Math.max(1, Math.round((w * canvas.height) / canvas.width));
  const m = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = m.getContext('2d', { willReadFrequently: true });
  c.drawImage(canvas, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data, cols = new Array(w).fill(0), escuro = new Uint8Array(w * h);
  let total = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < limite) { cols[(i / 4) % w]++; escuro[i / 4] = 1; total++; }
  m.width = m.height = 0;
  return { cols, escuro, total: total / (w * h), w, h };
}

// folha dupla: acha a faixa branca no meio
function meio(canvas) {
  if (canvas.width < canvas.height * 1.15) return null;
  const { cols, h } = tinta(canvas);
  let melhor = null, n = 0;
  for (let x = 84, de = null; x <= 116; x++) {
    // a sombra da lombada (coluna quase toda escura) também separa
    const livre = x < 116 && (cols[x] <= h * 0.005 || cols[x] > h * 0.6);
    if (livre) de ??= x;
    else if (de != null) { if (x - de > n) { n = x - de; melhor = (de + x) / 2; } de = null; }
  }
  return n >= 3 ? Math.round((melhor / 200) * canvas.width) : null;
}

// palavra que o leitor devolveu duas vezes no mesmo lugar (acontece em títulos): fica a maior
function semRepetidas(linhas) {
  const todas = linhas.flatMap((l) => l.words);
  const coberta = (a, b) => {
    const x = Math.min(a.bbox.x1, b.bbox.x1) - Math.max(a.bbox.x0, b.bbox.x0);
    const y = Math.min(a.bbox.y1, b.bbox.y1) - Math.max(a.bbox.y0, b.bbox.y0);
    return x > 0 && y > 0 && x * y > 0.7 * (a.bbox.x1 - a.bbox.x0) * (a.bbox.y1 - a.bbox.y0);
  };
  const fora = new Set();
  for (const a of todas) if (todas.some((b) => b !== a && !fora.has(b) && b.text.length >= a.text.length && coberta(a, b))) fora.add(a);
  for (const l of linhas) l.words = l.words.filter((w) => !fora.has(w));
}

// o leitor às vezes junta as duas colunas numa linha só: separa na calha
function porColuna(linhas, largura) {
  const x = calha(linhas.flatMap((l) => l.words.map((w) => ({ x: w.bbox.x0, w: w.bbox.x1 - w.bbox.x0 }))), largura, 0.38, 0.62, 0.02);
  if (!x) return linhas;
  return linhas.flatMap((l) => {
    const i = l.words.findIndex((w) => w.bbox.x0 >= x);
    if (i < 1 || l.words[i - 1].bbox.x1 > x || l.words[i].bbox.x0 - l.words[i - 1].bbox.x1 < l.alto * 0.5) return [l];
    return [{ ...l, words: l.words.slice(0, i) }, { ...l, words: l.words.slice(i) }];
  });
}

// duas colunas: trechos da página em que o meio fica em branco e há texto largo dos dois lados.
// Cada coluna é lida separada, senão o leitor junta as linhas de uma com as da outra.
function regioes(canvas) {
  const { escuro, w, h } = tinta(canvas, 600, 630);
  // por linha de pontos: onde começa e termina a tinta de cada lado de x
  const lados = (x) => Array.from({ length: h }, (_, y) => {
    let e0 = null, e1 = null, d0 = null, d1 = null, livre = true;
    for (let i = 0; i < w; i++) {
      if (!escuro[y * w + i]) continue;
      if (i < x - 2) { e0 ??= i; e1 = i; } else if (i > x + 2) { d0 ??= i; d1 = i; } else livre = false;
    }
    return { livre, e0, e1, d0, d1 };
  });
  const largo = (v, a, b) => {
    const com = v.filter((l) => l[a] != null);
    return com.length > 0 && Math.max(...com.map((l) => l[b])) - Math.min(...com.map((l) => l[a])) > w * 0.22 && com.length > v.length * 0.2;
  };
  let melhor = null;
  for (let x = Math.round(w * 0.38); x <= w * 0.62; x++) {
    const linhasX = lados(x), trechos = [];
    for (let y = 0, de = 0; y <= h; y++) {
      if (y < h && linhasX[y].livre) continue;
      const v = linhasX.slice(de, y);
      if (y - de > h * 0.2 && largo(v, 'e0', 'e1') && largo(v, 'd0', 'd1')) trechos.push([de, y]);
      de = y + 1;
    }
    const soma = trechos.reduce((t, [a, b]) => t + b - a, 0);
    if (soma && (!melhor || soma > melhor.soma)) melhor = { soma, xs: [x], trechos };
    else if (melhor && soma === melhor.soma) melhor.xs.push(x);
  }
  if (!melhor) return null;
  const f = canvas.width / w, meioX = Math.round(melhor.xs[melhor.xs.length >> 1] * f), out = [];
  const add = (left, top, right, bottom) => { if (bottom - top > 4) out.push({ left, top, width: right - left, height: bottom - top }); };
  let y = 0;
  for (const [de, ate] of melhor.trechos) {
    const a = Math.round(de * f), b = Math.min(canvas.height, Math.round(ate * f));
    add(0, y, canvas.width, a);
    add(0, a, meioX, b); add(meioX, a, canvas.width, b);
    y = b;
  }
  add(0, y, canvas.width, canvas.height);
  return out;
}

// leva as posições lidas num recorte de volta para a página
function deslocar(data, x, y) {
  const mover = (b) => { if (b) { b.x0 += x; b.x1 += x; b.y0 += y; b.y1 += y; } };
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
    mover(l.bbox); mover(l.baseline); l.words.forEach((w) => mover(w.bbox));
  }
}

function linhas(data, escala, H, largura) {
  const itens = [], duvidas = []; let soma = 0, peso = 0, ruins = 0;
  let lidas = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
    // sujeira, manchas e traços soltos; palavra de verdade fica (e vai para a lista de conferir)
    const words = l.words.filter((w) => w.confidence >= 35 || (/^[\p{L}\p{N}—–-]+\p{P}*$/u.test(w.text) && w.confidence >= 15)
      || (l.confidence >= 60 && /\p{L}{3}/u.test(w.text)));
    const fileira = l.rowAttributes?.rowHeight || l.rowAttributes?.row_height;
    const base = l.baseline ? (l.baseline.y0 + l.baseline.y1) / 2 : l.bbox.y1;
    lidas.push({ words, alto: fileira || l.bbox.y1 - l.bbox.y0, base, confianca: l.confidence });
  }
  semRepetidas(lidas);
  for (const l of porColuna(lidas, largura)) {
    const t = l.words.map((w) => w.text).join(' ').replace(/^[-=] ?(?=[\p{Lu}«"“])/u, '—').replace(/\|/g, 'I').replace(/(?<!\p{L})AÀ(?!\p{L})/gu, 'À').trim();
    if (!/[\p{L}\p{N}—]/u.test(t) || (l.confianca < 35 && t.length < 12)) continue;
    const x0 = Math.min(...l.words.map((w) => w.bbox.x0)), x1 = Math.max(...l.words.map((w) => w.bbox.x1));
    itens.push({ s: t, x: x0 / escala, y: H - l.base / escala, w: (x1 - x0) / escala, h: l.alto / escala, foto: true });
    if (l.confianca < 70) ruins += t.length;
    for (const w of l.words) {
      soma += w.confidence * w.text.length; peso += w.text.length;
      const limpa = w.text.replace(/^\P{L}+|\P{L}+$/gu, '');
      if (w.confidence < 70 && limpa.length > 1) duvidas.push(limpa);
    }
  }
  return { itens, duvidas, confianca: peso ? soma / peso : 0, letras: peso, ruins };
}

export async function criarLeitor() {
  if (!(await simd())) throw new Error('sem-simd');
  let worker = await abrir(), lidas = 0;
  return {
    async pagina(page, signal) {
      const base = page.getViewport({ scale: 1 });
      const escala = Math.min(2100 / base.height, 2800 / base.width);
      const vp = page.getViewport({ scale: escala });
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(vp.width), height: Math.round(vp.height) });
      let parte, recorte;
      try {
        const render = page.render({ canvas, viewport: vp });
        const sair = () => render.cancel();
        signal?.addEventListener('abort', sair, { once: true });
        try { await cancelavel(render.promise, signal); } finally { signal?.removeEventListener('abort', sair); }
        if (tinta(canvas).total < 0.001) return { branca: true };
        if (++lidas % RECICLAR === 0) { await worker.terminate(); worker = await abrir(); }
        const x = meio(canvas);
        const cortes = x ? [[0, x], [x, canvas.width - x]] : [[0, canvas.width]];
        const partes = [], duvidas = []; let soma = 0, letras = 0, ruins = 0;
        for (const [de, largura] of cortes) {
          let alvo = canvas;
          if (x) {
            parte ||= document.createElement('canvas');
            parte.width = largura; parte.height = canvas.height;
            parte.getContext('2d').drawImage(canvas, de, 0, largura, canvas.height, 0, 0, largura, canvas.height);
            alvo = parte;
          }
          const data = { blocks: [] };
          for (const reg of regioes(alvo) || [null]) {
            let img = alvo;
            if (reg) {
              img = recorte ||= document.createElement('canvas');
              img.width = reg.width; img.height = reg.height;
              img.getContext('2d').drawImage(alvo, reg.left, reg.top, reg.width, reg.height, 0, 0, reg.width, reg.height);
            }
            const { data: lido } = await cancelavel(worker.recognize(img, {}, { blocks: true }), signal);
            if (reg) deslocar(lido, reg.left, reg.top);
            data.blocks.push(...(lido.blocks || []));
          }
          const r = linhas(data, escala, base.height, largura);
          soma += r.confianca * r.letras; letras += r.letras; ruins += r.ruins; duvidas.push(...r.duvidas);
          partes.push({ W: largura / escala, H: base.height, itens: r.itens, x0: de / escala, x1: (de + largura) / escala });
        }
        const confianca = letras ? soma / letras : 0;
        // foto, desenho ou rabisco: pouco texto e sem certeza
        if (!letras || confianca < 45) return { figura: true };
        return { partes, confianca, duvidas, ruim: ruins / letras };
      } finally {
        canvas.width = canvas.height = 0;
        for (const c of [parte, recorte]) if (c) c.width = c.height = 0;
      }
    },
    fechar: () => worker.terminate(),
  };
}
