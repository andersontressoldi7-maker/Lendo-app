// Desenho da capivara. m: 0 = triste, 1 = tranquila, 2 = muito feliz (com a laranja na cabeça).
const D = '#3a2418';
const P = (d, f) => `<path d="${d}" fill="${f}"/>`;
const E = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
const line = (d, c = D, w = 9) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

const eyes = (m) => [-1, 1].map((s) => {
  const x = 256 + s * 84, y = 204, rx = 32, ry = 36;
  if (m === 2) return line(`M${x - rx} ${y + 8} Q${x} ${y - ry} ${x + rx} ${y + 8}`, D, 11);
  let o = E(x, y, rx, ry, '#fff') + E(x - s * 3, y + (m ? 2 : 6), rx * 0.72, ry * 0.72, D) + `<circle cx="${x - s * 3 + 7}" cy="${y - (m ? 9 : 2)}" r="8" fill="#fff"/>`;
  if (!m) o += line(`M${x - s * rx} ${y - ry - 18} L${x + s * rx} ${y - ry - 2}`, D, 10) + E(x, y + ry * 0.72, rx * 0.75, 6, '#8fd0f5');
  return o;
}).join('') + (m ? '' : P('M364 230 q16 26 0 34 q-16 -8 0 -34z', '#6cc3f2'));

const mouth = (m) => {
  if (!m) return line('M234 362 Q256 342 278 362');
  if (m === 1) return line('M228 346 Q242 364 256 346 Q270 364 284 346');
  return P('M222 344 Q256 418 290 344 Q256 356 222 344Z', '#6b2318') + P('M238 370 Q256 356 274 370 Q256 394 238 370Z', '#ff7d7d');
};

export const ACCESSORIES = [['oculos', 'Óculos'], ['marinheiro', 'Chapéu de marinheiro'], ['pirata', 'Chapéu de pirata'], ['coroa', 'Coroa'], ['cachecol', 'Cachecol']];
export const HATS = ['marinheiro', 'pirata', 'coroa'];

const WEAR = {
  oculos: `<g fill="none" stroke="#1f2a36" stroke-width="10"><circle cx="172" cy="204" r="48"/><circle cx="340" cy="204" r="48"/><path d="M220 198 Q256 180 292 198"/></g>`,
  marinheiro: '<g stroke="#1d4e89" stroke-width="7" stroke-linejoin="round">' + P('M172 106 C176 46 336 46 340 106Z', '#fff') + P('M158 100 Q256 78 354 100 L350 132 Q256 112 162 132Z', '#fff') + '</g>' + line('M164 122 Q256 101 348 122', '#1d4e89', 12) + `<circle cx="256" cy="74" r="12" fill="#1d4e89"/>`,
  pirata: P('M120 126 C132 46 196 88 256 46 C316 88 380 46 392 126 Q256 92 120 126Z', '#1c1c22') + line('M122 124 Q256 92 390 124', '#d9a441', 8) + `<circle cx="256" cy="80" r="14" fill="#fff"/>` + line('M238 98 L274 108 M274 98 L238 108', '#fff', 6),
  coroa: P('M182 112 L176 48 L220 78 L256 42 L292 78 L336 48 L330 112 Q256 94 182 112Z', '#f5bd2f') + `<circle cx="256" cy="82" r="9" fill="#c0392b"/>`,
  cachecol: P('M130 412 Q256 454 382 412 L392 446 Q256 492 120 446Z', '#c9473a') + P('M326 448 L372 436 L388 492 L342 492Z', '#a93a30'),
};

export function capivara(m, wear = []) {
  const hat = wear.some((w) => HATS.includes(w));
  const ear = (s) => {
    const x = 256 + s * 122, y = m ? 122 : 160;
    return `<g class="orelha"><g transform="rotate(${s * (m ? 10 : 40)} ${x} ${y})">${E(x, y, 34, 40, '#8a5a36')}${E(x, y + 6, 18, 22, '#5c3a24')}</g></g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 40 392 452" aria-hidden="true">${E(256, 440, 155, 120, '#a9744a')}${ear(-1)}${ear(1)}`
    + P('M116 190 C116 100 190 92 256 92 C322 92 396 100 396 190 C412 260 420 300 414 346 C404 414 340 426 256 426 C172 426 108 414 98 346 C92 300 100 260 116 190Z', '#b98255')
    + P('M150 300 C160 256 200 252 256 252 C312 252 352 256 362 300 C380 370 340 414 256 414 C172 414 132 370 150 300Z', '#d3a478')
    + `<g class="olhos">${eyes(m)}</g>` + (m ? E(126, 300, 24, 13, '#ff6f61', 'opacity=".38"') + E(386, 300, 24, 13, '#ff6f61', 'opacity=".38"') : '')
    + E(222, 292, 13, 17, D) + E(290, 292, 13, 17, D) + line('M256 304 V332', D, 7) + mouth(m)
    + (m === 2 && !hat ? P('M232 96 q10 -46 34 -34 q26 -10 22 24 q-26 22 -56 10z', '#ff9f1c') + P('M262 62 q14 -20 30 -12 q-6 20 -30 12z', '#3f8f4a') : '')
    + ACCESSORIES.map(([id]) => (wear.includes(id) ? WEAR[id] : '')).join('') + '</svg>';
}
