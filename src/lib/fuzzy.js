// Busca que perdoa erro de digitação sem trazer livro que não tem a ver.
// Regra igual à de buscadores conhecidos: até 4 letras, nenhum erro; 5 a 8, um; 9 ou mais, dois.
// Errar a primeira letra conta como dois.
const STOP = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma', 'que', 'no', 'na']);

export const words = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];

const allowed = (w) => (w.length <= 4 ? 0 : w.length <= 8 ? 1 : 2);

// Distância de edição (troca de letras vizinhas conta um). Devolve também o começo de `b`, para quem ainda está digitando.
function distance(a, b) {
  const d = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    d[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return { whole: d[a.length][b.length], prefix: Math.min(...d[a.length].slice(Math.max(1, a.length - 1))) };
}

// Erros entre a palavra digitada e a do livro; Infinity quando não é a mesma palavra.
function typos(typed, word, last) {
  if (typed === word) return 0;
  if ((last || typed.length >= 4) && word.startsWith(typed)) return 0.5;
  // Letra dobrada a mais ou a menos ("colen" e "colleen") é o erro mais comum.
  if (typed.length >= 4 && typed.replace(/(.)\1+/g, '$1') === word.replace(/(.)\1+/g, '$1')) return 1;
  const max = allowed(typed);
  if (!max) return Infinity;
  const { whole, prefix } = distance(typed, word);
  let n = Math.min(whole, last ? prefix + 0.5 : Infinity);
  if (typed[0] !== word[0]) n += 1;
  return n <= max + (n % 1 ? 0.5 : 0) ? n : Infinity;
}

/** Nota de um livro para o que foi digitado: quanto menor, melhor; null quando não tem a ver. */
export function score(term, text) {
  const all = words(term);
  const asked = all.filter((w) => !STOP.has(w));
  const wanted = asked.length ? asked : all;
  const have = words(text);
  if (!wanted.length) return 0;
  let total = 0, missed = 0;
  wanted.forEach((w, i) => {
    const best = Math.min(...have.map((h) => typos(w, h, i === wanted.length - 1)), Infinity);
    if (best === Infinity) missed++; else total += best;
  });
  // Com três palavras ou mais, uma pode ficar de fora.
  if (missed > (wanted.length >= 3 ? 1 : 0)) return null;
  return missed * 10 + total;
}

/** Filtra e ordena `list` pelo que foi digitado; empate mantém a ordem original. */
export const relevant = (term, list, text) => list.map((item, i) => ({ item, i, s: score(term, text(item)) }))
  .filter((x) => x.s !== null).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.item);
