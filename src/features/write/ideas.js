// Ideias para quem travou. Ficam no app: funcionam sem internet e sem custo.
export const KINDS = [
  ['start', 'Como começar'], ['next', 'E agora?'], ['character', 'Personagem'], ['place', 'Cenário'], ['name', 'Nomes'], ['unblock', 'Destravar'],
];

export const GENRES = [['any', 'Qualquer um'], ['romance', 'Romance'], ['fantasy', 'Fantasia'], ['mystery', 'Suspense'], ['faith', 'Fé e esperança']];

const STARTS = {
  romance: [
    'Eu tinha prometido nunca mais voltar àquela padaria, e mesmo assim lá estava eu, às sete da manhã.',
    'A carta chegou com onze anos de atraso, e o nome no remetente ainda fazia minhas mãos tremerem.',
    'Só percebi que ele tinha levado o meu guarda-chuva quando começou a chover, e foi assim que tudo começou.',
    'No dia do casamento da minha irmã, a única cadeira vazia era ao lado da pessoa que eu mais evitava.',
  ],
  fantasy: [
    'Na nossa vila, ninguém abria a janela depois que o sino tocava. Naquela noite, o sino não tocou.',
    'O mapa mudava toda vez que eu dormia, e agora ele mostrava a minha casa riscada de vermelho.',
    'Minha avó deixou de herança uma chave, um nome proibido e a instrução de não usar os dois juntos.',
    'O rio parou de correr numa terça-feira, e as pessoas fingiram que era normal.',
  ],
  mystery: [
    'A porta estava trancada por dentro, a luz acesa e o café ainda quente. Só não havia ninguém.',
    'Reconheci a letra no bilhete antes de ler: era a minha, e eu não tinha escrito aquilo.',
    'Há três dias o vizinho recebia encomendas. Há três anos a casa dele estava vazia.',
    'A foto da família tinha cinco pessoas. Sempre fomos quatro.',
  ],
  faith: [
    'Meu pai orava baixinho na cozinha, e foi a primeira vez que ouvi o meu nome no meio de um pedido de perdão.',
    'Perdi o emprego numa sexta e encontrei, na segunda, o motivo pelo qual precisava perder.',
    'A igreja estava fechada, mas havia uma luz acesa e alguém chorando no último banco.',
    'Ela não acreditava em recomeços, até receber um que não tinha pedido.',
  ],
};

const LISTS = {
  next: [
    'Faça o personagem conseguir o que queria, e descobrir que isso cria um problema maior.',
    'Alguém chega na hora errada com uma notícia que muda o plano.',
    'Revele que uma pessoa de confiança sabia de tudo desde o começo.',
    'Tire do protagonista aquilo em que ele mais se apoia: um objeto, um amigo ou uma certeza.',
    'Coloque um prazo: precisa ser resolvido até o amanhecer.',
    'Obrigue o personagem a escolher entre duas coisas boas, sem poder ficar com as duas.',
    'Volte a um detalhe pequeno do começo e mostre que ele era importante.',
    'Deixe dois personagens que se evitam presos no mesmo lugar.',
  ],
  character: [
    'Uma professora aposentada que corrige os erros das pichações da cidade à noite.',
    'Um rapaz que conserta relógios e nunca chega na hora.',
    'Uma enfermeira que anota a última frase que ouve de cada paciente.',
    'Um motorista de ônibus que sabe o ponto onde cada passageiro vai chorar.',
    'Uma menina que coleciona chaves que não abrem nada.',
    'Um pai que aprende a cozinhar aos cinquenta para reconquistar a filha.',
    'Pergunte ao seu personagem: o que ele quer, do que tem medo e que mentira conta para si mesmo?',
    'Dê a ele um hábito que aparece quando mente. Use isso em uma cena importante.',
  ],
  place: [
    'Uma rodoviária pequena às três da manhã, com cheiro de café requentado e um rádio fora de sintonia.',
    'A casa da avó depois que todos foram embora: os móveis cobertos e o relógio ainda andando.',
    'Uma cidade onde chove só em um lado da rua principal.',
    'Uma livraria nos fundos de uma oficina, que abre quando o dono lembra.',
    'O terraço de um prédio onde os moradores guardam o que não querem jogar fora.',
    'Descreva o lugar usando um som, um cheiro e um objeto quebrado.',
  ],
  unblock: [
    'Escreva por dez minutos sem apagar nada. Arrumar é outra hora.',
    'Pule a parte difícil e escreva a cena que você mais quer escrever.',
    'Faça dois personagens conversarem sobre algo bobo. O assunto verdadeiro aparece sozinho.',
    'Reescreva o último parágrafo pelo olhar de outra pessoa da cena.',
    'Termine o dia no meio de uma frase. Amanhã fica fácil continuar.',
    'Releia só a última página, não o livro inteiro, e siga dali.',
    'Responda em uma linha: o que precisa mudar até o fim deste capítulo?',
    'Mude o lugar da cena. A mesma conversa numa cozinha e num velório sai diferente.',
    'Escreva a cena só com diálogo. A descrição entra depois.',
    'Conte em voz alta para alguém o que acontece e anote como você falou.',
    'Deixe o personagem tomar a pior decisão possível e veja o que sobra.',
    'Escreva uma carta que o personagem nunca vai mandar.',
    'Comece pelo fim da cena e volte até onde você parou.',
    'Saia para andar cinco minutos pensando só em uma pergunta da história.',
    'Escreva três primeiras frases ruins de propósito. A quarta costuma sair.',
  ],
};

const FIRST = ['Helena', 'Davi', 'Cecília', 'Caio', 'Marina', 'Tomás', 'Lívia', 'Bento', 'Íris', 'Raul', 'Alice', 'Joaquim', 'Luna', 'Heitor', 'Clara', 'Vicente', 'Rute', 'Elias', 'Nina', 'Otávio'];
const LAST = ['Amaral', 'Barreto', 'Coutinho', 'Duarte', 'Esteves', 'Falcão', 'Guedes', 'Lacerda', 'Moura', 'Nogueira', 'Pacheco', 'Quintela', 'Sampaio', 'Teles', 'Valadares', 'Xavier'];
// Peças que se combinam: milhares de ideias diferentes sem internet.
const WHO = ['uma confeiteira falida', 'um carteiro perto de se aposentar', 'uma estudante que mente sobre a faculdade', 'um pai que voltou depois de dez anos', 'a irmã que ninguém convida', 'um menino que decora placas de carro', 'uma juíza que nunca chorou', 'o zelador de uma escola fechada', 'uma cantora que perdeu a voz', 'um pescador que não sabe nadar', 'uma viúva que aprende a dirigir', 'um rapaz que escreve cartas por encomenda', 'uma médica de cidade pequena', 'um avô que começou a esquecer'];
const WHERE = ['numa rodoviária de madrugada', 'numa cidade sem sinal de celular', 'no último dia de uma feira', 'durante um apagão', 'num casamento que não era para acontecer', 'numa casa prestes a ser demolida', 'num ônibus parado na estrada', 'na sala de espera de um hospital', 'num sítio alagado pela chuva', 'na véspera de uma mudança'];
const TWIST = {
  any: ['encontra uma foto em que aparece sem lembrar de ter estado lá', 'recebe de volta algo que jogou fora há anos', 'descobre que todos sabiam, menos essa pessoa', 'precisa pedir ajuda a quem mais magoou', 'tem uma noite para cumprir uma promessa antiga'],
  romance: ['reencontra o primeiro amor usando o nome de outra pessoa', 'precisa fingir um namoro com quem não suporta', 'acha um bilhete de amor que nunca foi entregue', 'se apaixona pela pessoa que veio tomar o seu lugar'],
  fantasy: ['percebe que a própria sombra chega um segundo atrasada', 'herda uma porta que só abre quando alguém conta a verdade', 'descobre que os sonhos da cidade estão sendo vendidos', 'precisa devolver um nome roubado antes do amanhecer'],
  mystery: ['recebe uma ligação do próprio número', 'nota que alguém vem arrumando a casa durante a noite', 'encontra o seu endereço no caderno de um desaparecido', 'é a única testemunha de algo que ninguém admite ter acontecido'],
  faith: ['ouve um pedido de oração com o seu próprio nome', 'precisa perdoar quem não pediu perdão', 'encontra uma Bíblia cheia de anotações de um estranho', 'volta à igreja que jurou nunca mais pisar'],
};
const WANT = ['o personagem consegue o que queria', 'alguém de confiança mente', 'chega uma visita que ninguém esperava', 'um segredo pequeno vaza', 'o plano dá certo pelo motivo errado', 'o tempo para decidir acaba', 'um objeto importante some', 'duas pessoas que se evitam ficam presas juntas', 'o antagonista pede ajuda', 'uma lembrança se mostra falsa'];
const COST = ['e isso cria um problema maior', 'bem na frente de quem não podia saber', 'e a única saída exige perder algo querido', 'e o leitor descobre antes do personagem', 'enquanto outra pessoa leva a culpa', 'e uma promessa precisa ser quebrada', 'no pior dia possível'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const cap = (t) => t[0].toUpperCase() + t.slice(1);

function make(kind, genre) {
  if (kind === 'name') return `${pick(FIRST)} ${pick(LAST)}`;
  if (kind === 'start') {
    if (Math.random() < 0.3) return pick(genre === 'any' ? Object.values(STARTS).flat() : STARTS[genre]);
    return `Comece com ${pick(WHO)} que, ${pick(WHERE)}, ${pick(TWIST[genre])}.`;
  }
  if (kind === 'next' && Math.random() < 0.6) return `${cap(pick(WANT))}, ${pick(COST)}.`;
  if (kind === 'character' && Math.random() < 0.5) return `${cap(pick(WHO))} que ${pick(TWIST.any)}.`;
  if (kind === 'place' && Math.random() < 0.5) return `Uma cena ${pick(WHERE)}. Mostre o lugar por um som, um cheiro e uma coisa fora do lugar.`;
  return pick(LISTS[kind]);
}

/** `count` sugestões que não aparecem em `seen`. Quando a lista acaba, volta a repetir. */
export function ideas(kind, genre, seen, count = 3) {
  const out = [];
  for (let i = 0; out.length < count && i < 80; i++) {
    const idea = make(kind, genre);
    if (!out.includes(idea) && (!seen.has(idea) || i > 40)) out.push(idea);
  }
  out.forEach((idea) => seen.add(idea));
  return out;
}
