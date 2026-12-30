// Imagens para compartilhar: retrospectiva (1080x1920) e citação (1080x1350).
import { logo } from '../../ui/index.jsx';
import { font, palette, lines, footer, loadFonts, loadCover, loadImage } from './card.js';

const W = 1080;

function start(canvas, height) {
  canvas.width = W; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const c = palette();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const box = (x, y, w, h, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); };
  const write = (list, y, lh, color, x = W / 2) => { ctx.fillStyle = color; list.forEach((l, i) => ctx.fillText(l, x, y + i * lh)); return y + list.length * lh; };
  box(0, 0, W, height, 0, c.forest);
  box(36, 36, W - 72, height - 72, 48, c.cream);
  return { ctx, c, box, write };
}

export async function yearAssets(books) {
  await loadFonts();
  const [mark, ...covers] = await Promise.all([loadImage(logo), ...books.slice(0, 6).map((ub) => loadCover(ub.book.cover_url))]);
  return { mark, covers };
}

export function drawYear(canvas, { title, data }, { mark, covers }) {
  const { ctx, c, box, write } = start(canvas, 1920);
  ctx.font = font(40, 700);
  let y = write(['MINHA RETROSPECTIVA'], 100, 52, c.sage);
  ctx.font = font(72, 700);
  y = write([title], y + 4, 84, c.forest) + 24;

  ctx.font = font(190, 700);
  y = write([String(data.books.length)], y, 200, c.terra);
  ctx.font = font(44, 700);
  y = write([data.books.length === 1 ? 'livro terminado' : 'livros terminados'], y, 60, c.ink) + 36;

  const stats = [[data.pages, 'páginas anotadas'], [data.days, data.days === 1 ? 'dia de leitura' : 'dias de leitura'],
    [Math.round(data.minutes / 60), 'horas anotadas'], [data.streak, data.streak === 1 ? 'dia de sequência' : 'dias seguidos']];
  stats.forEach(([n, label], i) => {
    const x = 90 + (i % 2) * 460, top = y + Math.floor(i / 2) * 176;
    box(x, top, 440, 156, 28, c.card);
    ctx.font = font(68, 700); write([n.toLocaleString('pt-BR')], top + 20, 80, c.forest, x + 220);
    ctx.font = font(30); write([label], top + 102, 40, c.muted, x + 220);
  });
  y += 376;

  const shown = data.books.slice(0, 6);
  if (shown.length) {
    const cw = 140, ch = 210, gap = 18;
    let x = (W - shown.length * (cw + gap) + gap) / 2;
    shown.forEach((ub, i) => {
      const img = covers[i];
      if (img) {
        const k = Math.max(cw / img.width, ch / img.height), sw = cw / k, sh = ch / k;
        ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, cw, ch);
      } else {
        box(x, y, cw, ch, 10, c.forest);
        ctx.font = font(20, 700);
        const t = lines(ctx, ub.book.title, cw - 20, 6);
        write(t, y + (ch - t.length * 26) / 2, 26, c.cream, x + cw / 2);
      }
      x += cw + gap;
    });
    y += ch + 44;
  }
  // Destaques: só o que houver, até onde couber antes da assinatura.
  const highlights = [
    data.favorite && ['FAVORITO', data.favorite.book.title],
    data.author && ['QUEM EU MAIS LI', data.author.name],
    data.topMonth && ['MEU MÊS MAIS FORTE', data.topMonth.name],
    data.moods.length && ['MEU CLIMA', data.moods.join(', ')],
  ].filter(Boolean);
  for (const [label, value] of highlights) {
    if (y > 1590) break;
    ctx.font = font(28, 700); y = write([label], y, 38, c.sage) + 2;
    ctx.font = font(44, 700); y = write(lines(ctx, value, 900, 1), y, 54, c.forest) + 26;
  }
  footer(ctx, c, mark);
}

export async function drawQuote(canvas, { content, page, book }) {
  await loadFonts();
  const mark = await loadImage(logo);
  const { ctx, c, write } = start(canvas, 1350);
  ctx.font = font(220, 700);
  write(['“'], 90, 220, c.terra);
  // Diminui a letra até o trecho inteiro caber.
  let size = 64, text;
  for (; ; size -= 4) {
    ctx.font = 'italic ' + font(size);
    text = lines(ctx, content, 860, 99);
    if (text.length * size * 1.4 <= 640 || size <= 28) break;
  }
  text = lines(ctx, content, 860, Math.floor(640 / (size * 1.4)));
  let y = write(text, 290 + (640 - text.length * size * 1.4) / 2, size * 1.4, c.forest);
  ctx.font = font(40, 700);
  y = write(lines(ctx, book?.title || '', 880, 2), 970, 50, c.ink) + 6;
  ctx.font = font(32);
  write(lines(ctx, [book?.author, page && `pág. ${page}`].filter(Boolean).join(' · '), 880, 1), y, 42, c.muted);
  footer(ctx, c, mark, 1180);
}
