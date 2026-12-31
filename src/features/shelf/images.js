// Imagens para compartilhar: retrospectiva (1080x1920) e citação (1080x1350).
import { logo } from '../../ui/index.jsx';
import { M, font, serif, start, footer, lines, loadFonts, loadCover, loadImage } from './card.js';

const W = 1080;

export async function yearAssets(books) {
  await loadFonts();
  const [mark, ...covers] = await Promise.all([loadImage(logo), ...books.slice(0, 6).map((ub) => loadCover(ub.book.cover_url))]);
  return { mark, covers };
}

export function drawYear(canvas, { title, data }, { mark, covers }) {
  const g = start(canvas, 1920);
  const { ctx, t, text, kicker } = g;
  kicker('Retrospectiva', M, 112, t.accent);
  text(title, M, 164, serif(title.length > 8 ? 76 : 96));
  g.rule(308);

  const n = data.books.length || data.days;
  const label = data.books.length ? [n === 1 ? 'livro' : 'livros', n === 1 ? 'terminado' : 'terminados'] : [n === 1 ? 'dia' : 'dias', 'de leitura'];
  text(String(n), M, 340, serif(250));
  ctx.font = serif(250);
  const x = M + ctx.measureText(String(n)).width + 40;
  label.forEach((l, i) => text(l, x, 424 + i * 66, font(52), t.muted));

  const shown = data.books.slice(0, 4);
  let y = 680;
  if (shown.length) { g.row(shown, covers, y, 196); y += 364; }

  y = g.figures([[data.pages.toLocaleString('pt-BR'), 'páginas'], [data.days, data.days === 1 ? 'dia de leitura' : 'dias de leitura'],
    [data.streak, 'dias seguidos']], y) + 44;

  const highlights = [
    data.favorite && ['Favorito', data.favorite.book.title],
    data.author && ['Autor mais lido', data.author.name],
    data.topMonth && ['Melhor mês', data.topMonth.name],
    data.moods.length && ['Clima', data.moods.join(', ')],
  ].filter(Boolean);
  for (const [name, value] of highlights) {
    if (y > 1650) break;
    kicker(name, M, y);
    y = g.block(value, M, y + 42, serif(42), 54, t.ink, W - M * 2, 1) + 32;
  }
  footer(g, mark);
}

export async function drawQuote(canvas, { content, page, book }) {
  await loadFonts();
  const mark = await loadImage(logo);
  const g = start(canvas, 1350, 'cream');
  const { ctx, t, text } = g;
  text('“', M - 8, 80, serif(240), t.accent);
  // Diminui a letra até o trecho inteiro caber.
  let size = 62;
  for (; size > 30; size -= 4) {
    ctx.font = 'italic ' + serif(size);
    if (lines(ctx, content, W - M * 2, 99).length * size * 1.5 <= 620) break;
  }
  g.block(content, M, 300, 'italic ' + serif(size), size * 1.5, t.ink, W - M * 2, Math.floor(620 / (size * 1.5)));
  g.rule(960, M, 90);
  let y = g.block(book?.title || '', M, 994, serif(42), 54, t.ink, W - M * 2, 2) + 6;
  g.block([book?.author, page && `pág. ${page}`].filter(Boolean).join(' · '), M, y, font(30), 40, t.muted, W - M * 2, 1);
  footer(g, mark, 1350);
}
