// As perguntas que ajudam a pessoa a entender o próprio livro. Todas podem ser puladas.
export const STEPS = [
  { key: 'genre', q: 'Que tipo de história é?', short: 'Estilo', chips: ['Romance', 'Fantasia', 'Suspense', 'Terror', 'Ficção científica', 'Aventura', 'Drama', 'Fé e esperança', 'Outro'] },
  { key: 'idea', q: 'Sobre o que é o seu livro?', short: 'Ideia', hint: 'Conte como contaria a um amigo, em uma ou duas frases.', ex: 'Uma menina acha cartas antigas no porão e descobre que a avó teve outra vida.', max: 400 },
  { key: 'hero', q: 'Quem é o personagem principal?', short: 'Personagem', hint: 'Nome, idade e um detalhe que só essa pessoa tem.', ex: 'Lia, 12 anos, anota tudo num caderno porque tem medo de esquecer.', max: 300 },
  { key: 'want', q: 'O que essa pessoa quer, e o que atrapalha?', short: 'Desejo e obstáculo', hint: 'É daqui que a história anda.', ex: 'Quer saber quem escreveu as cartas, mas a mãe proíbe falar da avó.', max: 300 },
  { key: 'place', q: 'Onde e quando se passa?', short: 'Lugar e tempo', ex: 'Uma cidade pequena do interior, num inverno dos anos 1990.', max: 200 },
  { key: 'mood', q: 'O que você quer que o leitor sinta?', short: 'Clima', chips: ['Emoção', 'Esperança', 'Tensão', 'Riso', 'Saudade', 'Medo', 'Encantamento'] },
  { key: 'end', q: 'Como você imagina o final?', short: 'Final', hint: 'Só você vê. Pode mudar quando quiser.', ex: 'Lia lê a última carta em voz alta para a mãe, e as duas choram juntas.', max: 300 },
];

export const filled = (plan) => STEPS.filter((s) => plan?.[s.key]?.trim());

/** A ficha em texto, para o pedido à IA. */
export const planText = (plan) => filled(plan).map((s) => `${s.short}: ${plan[s.key].trim()}`).join('\n');
