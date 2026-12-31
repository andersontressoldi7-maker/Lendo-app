// Desenho comum das imagens para compartilhar, e o card de livro terminado (1080x1920).
import { logo } from '../../ui/index.jsx';

const W = 1080, H = 1920;
export const M = 96; // margem lateral
export const font = (size, weight = 400) => `${weight} ${size}px Figtree, system-ui, sans-serif`;
export const serif = (size, weight = 400) => `${weight} ${size}px Georgia, "Noto Serif", serif`;
/** Cores fixas: a imagem não muda com o modo claro ou escuro do aparelho. */
export const THEMES = {
  forest: { bg: '#10291D', ink: '#F4F1EA', muted: '#9FB3A6', line: '#2C4637', accent: '#D9B26F', cover: '#1E4030' },
  cream: { bg: '#F6F3EC', ink: '#1C2A22', muted: '#6E746F', line: '#DAD4C7', accent: '#8A5A22', cover: '#2F5D47' },
  night: { bg: '#141414', ink: '#F2F0EB', muted: '#9B9892', line: '#32302D', accent: '#D7967C', cover: '#2A2927' },
};

export function loadImage(src) {
  return new Promise((res) => {
    if (!src) return res(null);
    const img = new Image();
    img.crossOrigin = 'anonymous'; // sem CORS a imagem sujaria o canvas: cai no bloco com o título
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

export const loadFonts = () => Promise.all([400, 700].map((w) => document.fonts?.load(`${w} 40px Figtree`).catch(() => {})));
// ?lendo=1 evita reaproveitar do cache a capa já baixada sem CORS
export const loadCover = (url) => loadImage(url && /^https?:/.test(url) ? url + (url.includes('?') ? '&' : '?') + 'lendo=1' : url);

export async function loadAssets(book) {
  await loadFonts();
  const [cover, mark] = await Promise.all([loadCover(book.cover_url), loadImage(logo)]);
  return { cover, mark };
}

export function lines(ctx, text, width, max) {
  const out = [];
  let line = '';
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width <= width) { line = test; continue; }
    if (line) out.push(line);
    while (ctx.measureText(word).width > width) { // palavra maior que a linha
      let n = word.length - 1;
      while (n > 1 && ctx.measureText(word.slice(0, n)).width > width) n--;
      out.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  if (line) out.push(line);
  if (out.length > max) {
    let last = out[max - 1];
    while (last && ctx.measureText(last + '…').width > width) last = last.slice(0, -1);
    return [...out.slice(0, max - 1), last + '…'];
  }
  return out;
}

/** Prepara o canvas e devolve os traços usados em todos os cards. */
export function start(canvas, height, theme = 'forest') {
  canvas.width = W; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const t = THEMES[theme];
  ctx.textBaseline = 'top';
  const text = (str, x, y, f, color = t.ink, align = 'left', spacing = 0) => {
    ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align; ctx.letterSpacing = spacing + 'px';
    ctx.fillText(str, x, y); ctx.letterSpacing = '0px';
  };
  /** Rótulo pequeno em maiúsculas espaçadas. */
  const kicker = (str, x, y, color = t.muted, align = 'left') => text(String(str).toUpperCase(), x, y, font(28, 700), color, align, 4);
  const rule = (y, x = M, w = W - M * 2) => { ctx.fillStyle = t.line; ctx.fillRect(x, y, w, 2); };
  /** Parágrafo quebrado em linhas; devolve a altura final. */
  const block = (str, x, y, f, lh, color, width, max, align = 'left') => {
    ctx.font = f;
    const list = lines(ctx, str, width, max);
    list.forEach((l, i) => text(l, x, y + i * lh, f, color, align));
    return y + list.length * lh;
  };
  const cover = (img, book, x, y, w, h) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 18;
    ctx.fillStyle = t.cover; ctx.fillRect(x, y, w, h);
    ctx.restore();
    if (img) {
      const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
    } else {
      const size = Math.round(w / 9);
      ctx.font = serif(size);
      const list = lines(ctx, book.title, w - size * 2, 6);
      list.forEach((l, i) => text(l, x + w / 2, y + (h - list.length * size * 1.3) / 2 + i * size * 1.3, serif(size), '#F4F1EA', 'center'));
    }
  };
  /** Capas lado a lado, centradas. */
  const row = (items, images, y, w, gap = 32) => {
    let x = (W - items.length * (w + gap) + gap) / 2;
    items.forEach((ub, i) => { cover(images[i], ub.book, x, y, w, Math.round(w * 1.5)); x += w + gap; });
  };
  /** Números em colunas, separados por fios. */
  const figures = (list, y) => {
    const w = (W - M * 2) / list.length;
    rule(y);
    list.forEach(([n, label], i) => {
      const x = M + w * i + w / 2;
      if (i) { ctx.fillStyle = t.line; ctx.fillRect(M + w * i, y + 34, 2, 108); }
      text(String(n), x, y + 34, serif(68), t.ink, 'center');
      text(label, x, y + 118, font(28), t.muted, 'center');
    });
    rule(y + 174);
    return y + 174;
  };
  ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, height);
  return { ctx, t, text, kicker, rule, block, cover, row, figures };
}

/** Assinatura do Lendo no pé das imagens. */
export function footer(g, mark, height = H) {
  const y = height - 150;
  g.rule(y);
  if (mark) {
    g.ctx.fillStyle = '#F6F3EC'; g.ctx.beginPath(); g.ctx.arc(M + 34, y + 70, 34, 0, Math.PI * 2); g.ctx.fill();
    g.ctx.drawImage(mark, M + 9, y + 47, 50, 45);
  }
  g.text('Lendo', M + 88, y + 50, serif(38, 700));
  g.text('a rede social de quem lê', W - M, y + 58, font(27), g.t.muted, 'right');
}

export function drawCard(canvas, { book, rating, tags, days, quote }, { cover, mark }) {
  const g = start(canvas, H);
  const { t, text } = g;
  g.kicker('Terminei de ler', W / 2, 120, t.accent, 'center');
  g.cover(cover, book, (W - 500) / 2, 210, 500, 750);

  let y = g.block(book.title, W / 2, 1036, serif(62), 78, t.ink, W - M * 2, 2, 'center') + 10;
  y = g.block(book.author, W / 2, y, font(34), 46, t.muted, W - M * 2, 1, 'center') + 30;

  if (rating) {
    for (let i = 0; i < 5; i++) {
      const x = W / 2 + (i - 2) * 66, part = Math.min(1, Math.max(0, rating - i));
      text('★', x, y, font(52), part >= 1 ? t.accent : t.line, 'center');
      if (part > 0 && part < 1) { // meia estrela: pinta só a metade esquerda
        g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(x - 34, y - 10, 34, 80); g.ctx.clip();
        text('★', x, y, font(52), t.accent, 'center'); g.ctx.restore();
      }
    }
    y += 84;
  }
  const note = [days && `Lido em ${days} ${days === 1 ? 'dia' : 'dias'}`, ...tags.slice(0, 3)].filter(Boolean).join('  ·  ');
  if (note) y = g.block(note, W / 2, y, font(30), 42, t.muted, W - M * 2, 2, 'center') + 20;

  const room = Math.floor((1740 - (y + 20)) / 52);
  if (quote && room > 0) g.block(`“${quote}”`, W / 2, y + 20, 'italic ' + serif(36), 52, t.ink, 860, Math.min(3, room), 'center');
  footer(g, mark);
}
