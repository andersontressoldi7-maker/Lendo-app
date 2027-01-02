// Personalidades: mudam o jeito de falar, não as contas. Assunto sério é sempre dito sem enfeite.
export const VOICES = {
  neutro: { name: 'Neutro', hello: '', open: [], close: [], sample: 'Você leu 4 dias seguidos. Bora para o quinto?' },
  pirata: { name: 'Pirata', hello: 'Ahoy!', open: ['Arrr!', 'Ouça bem:', 'Por mil marés!', ''], close: ['Içar velas!', 'Arrr!', 'Palavra de pirata.', ''], sample: 'Arrr! Quatro dias no mar das páginas. Içar velas para o quinto!' },
  animada: { name: 'Alto astral', hello: 'Ebaaa!', open: ['Uhuu!', 'Olha só!', 'Que demais!', ''], close: ['Você arrasa!', 'Bora!', '🎉', ''], sample: 'Uhuu! Quatro dias seguidos! Bora para o quinto? 🎉' },
  zen: { name: 'Zen', hello: 'Paz por aí.', open: ['Respire.', 'Sem pressa.', ''], close: ['Uma página de cada vez.', 'No seu tempo.', '🍃', ''], sample: 'Respire. Quatro dias já são um caminho. O quinto vem no seu tempo.' },
  poeta: { name: 'Poeta', hello: 'Salve!', open: ['Ah,', 'Eis que', 'Dizem as páginas:', ''], close: ['E a história continua.', 'Assim se faz um leitor.', ''], sample: 'Dizem as páginas: quatro dias contigo, e o quinto espera na próxima linha.' },
};

export function speak(text, style, seed = 0) {
  const v = VOICES[style] || VOICES.neutro;
  if (!v.open.length) return text;
  const i = Math.abs(seed);
  const open = v.open[i % v.open.length], close = v.close[(i + 1) % v.close.length];
  // "Ah," e "Eis que" emendam na frase; os outros abrem uma frase nova.
  const body = /(,|:|que)$/.test(open) ? text.replace(/^([A-ZÀ-Ú])(?=[a-zà-ú ])/, (x) => x.toLowerCase()) : text;
  // Sem repetir o mesmo grito dos dois lados, nem frase depois de ":" que chama os botões.
  return [open, body, close === open || text.endsWith(':') ? '' : close].filter(Boolean).join(' ');
}
