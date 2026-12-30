// Desenha o card de conclusão (1080x1920, formato Stories) com a identidade do Lendo.
import { logo } from '../../ui/index.jsx';

const W = 1080, H = 1920;
export const font = (size, weight = 400) => `${weight} ${size}px Figtree, system-ui, sans-serif`;
/** Cores sempre das variáveis de styles.css. */
export const palette = () => {
  const css = getComputedStyle(document.documentElement);
  return Object.fromEntries(['forest', 'sage', 'terra', 'cream', 'ink', 'card', 'line', 'muted'].map((n) => [n, css.getPropertyValue('--' + n).trim()]));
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

export function drawCard(canvas, { book, rating, tags, days, quote }, { cover, mark }) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const c = palette();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const write = (list, y, lh, color) => { ctx.fillStyle = color; list.forEach((l, i) => ctx.fillText(l, W / 2, y + i * lh)); return y + list.length * lh; };
  const box = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); };

  // moldura verde floresta, miolo creme e marcador de página terracota
  box(0, 0, W, H, 0, c.forest);
  box(36, 36, W - 72, H - 72, 48, c.cream);
  ctx.fillStyle = c.terra;
  ctx.beginPath();
  ctx.moveTo(890, 36); ctx.lineTo(980, 36); ctx.lineTo(980, 250); ctx.lineTo(935, 205); ctx.lineTo(890, 250);
  ctx.fill();

  ctx.font = font(44, 700);
  let y = write(['TERMINEI DE LER'], 110, 56, c.sage) + 40;

  const cw = 440, ch = 660, cx = (W - cw) / 2;
  if (cover) {
    const k = Math.max(cw / cover.width, ch / cover.height);
    const sw = cw / k, sh = ch / k;
    ctx.drawImage(cover, (cover.width - sw) / 2, (cover.height - sh) / 2, sw, sh, cx, y, cw, ch);
  } else {
    box(cx, y, cw, ch, 20, c.forest);
    ctx.font = font(52, 700);
    const t = lines(ctx, book.title, cw - 60, 7);
    write(t, y + (ch - t.length * 64) / 2, 64, c.cream);
  }
  y += ch + 40;

  ctx.font = font(60, 700);
  y = write(lines(ctx, book.title, 900, 2), y, 70, c.forest) + 6;
  ctx.font = font(38);
  y = write(lines(ctx, book.author, 900, 1), y, 50, c.muted) + 12;

  if (rating) {
    ctx.font = font(72);
    for (let i = 0; i < 5; i++) {
      const x = W / 2 + (i - 2) * 82, part = Math.min(1, Math.max(0, rating - i));
      ctx.fillStyle = part >= 1 ? c.terra : c.line;
      ctx.fillText('★', x, y);
      if (part > 0 && part < 1) { // meia estrela: pinta só a metade esquerda
        ctx.save(); ctx.beginPath(); ctx.rect(x - 45, y - 10, 45, 100); ctx.clip();
        ctx.fillStyle = c.terra; ctx.fillText('★', x, y); ctx.restore();
      }
    }
    y += 94;
  }

  if (tags.length) {
    ctx.font = font(34, 700);
    const rows = [[]];
    let used = 0;
    for (const tag of tags) {
      const w = ctx.measureText(tag).width + 56;
      if (used + w > 900 && rows.at(-1).length) { rows.push([]); used = 0; }
      rows.at(-1).push([tag, w]); used += w + 16;
    }
    for (const row of rows.slice(0, 2)) {
      let x = (W - row.reduce((s, [, w]) => s + w + 16, -16)) / 2;
      for (const [tag, w] of row) {
        box(x, y, w, 66, 33, c.sage);
        ctx.fillStyle = c.card; ctx.fillText(tag, x + w / 2, y + 14);
        x += w + 16;
      }
      y += 80;
    }
  }

  if (days) {
    ctx.font = font(36);
    y = write([`Li em ${days} ${days === 1 ? 'dia' : 'dias'}`], y + 6, 50, c.ink);
  }

  const room = Math.floor((1735 - (y + 24)) / 50);
  if (quote && room > 0) {
    ctx.font = 'italic ' + font(38);
    write(lines(ctx, `“${quote}”`, 880, Math.min(5, room)), y + 24, 50, c.forest);
  }

  footer(ctx, c, mark);
}

/** Assinatura do Lendo no pé das imagens compartilhadas. `top` é a altura onde começa. */
export function footer(ctx, c, mark, top = 1752) {
  ctx.textAlign = 'center';
  if (mark) ctx.drawImage(mark, W / 2 - 190, top + 6, 90, 81);
  ctx.textAlign = 'left';
  ctx.font = font(48, 700); ctx.fillStyle = c.forest; ctx.fillText('Lendo', W / 2 - 80, top);
  ctx.font = font(26); ctx.fillStyle = c.muted; ctx.fillText('a rede social de quem lê', W / 2 - 80, top + 60);
}
