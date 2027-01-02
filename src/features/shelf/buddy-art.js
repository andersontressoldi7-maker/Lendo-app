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

export function capivara(m) {
  const ear = (s) => {
    const x = 256 + s * 122, y = m ? 122 : 160;
    return `<g class="orelha"><g transform="rotate(${s * (m ? 10 : 40)} ${x} ${y})">${E(x, y, 34, 40, '#8a5a36')}${E(x, y + 6, 18, 22, '#5c3a24')}</g></g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 40 392 452" aria-hidden="true">${E(256, 440, 155, 120, '#a9744a')}${ear(-1)}${ear(1)}`
    + P('M116 190 C116 100 190 92 256 92 C322 92 396 100 396 190 C412 260 420 300 414 346 C404 414 340 426 256 426 C172 426 108 414 98 346 C92 300 100 260 116 190Z', '#b98255')
    + P('M150 300 C160 256 200 252 256 252 C312 252 352 256 362 300 C380 370 340 414 256 414 C172 414 132 370 150 300Z', '#d3a478')
    + `<g class="olhos">${eyes(m)}</g>` + (m ? E(126, 300, 24, 13, '#ff6f61', 'opacity=".38"') + E(386, 300, 24, 13, '#ff6f61', 'opacity=".38"') : '')
    + E(222, 292, 13, 17, D) + E(290, 292, 13, 17, D) + line('M256 304 V332', D, 7) + mouth(m)
    + (m === 2 ? P('M232 96 q10 -46 34 -34 q26 -10 22 24 q-26 22 -56 10z', '#ff9f1c') + P('M262 62 q14 -20 30 -12 q-6 20 -30 12z', '#3f8f4a') : '')
    + '</svg>';
}
