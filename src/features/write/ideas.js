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
  ],
};

const FIRST = ['Helena', 'Davi', 'Cecília', 'Caio', 'Marina', 'Tomás', 'Lívia', 'Bento', 'Íris', 'Raul', 'Alice', 'Joaquim', 'Luna', 'Heitor', 'Clara', 'Vicente', 'Rute', 'Elias', 'Nina', 'Otávio'];
const LAST = ['Amaral', 'Barreto', 'Coutinho', 'Duarte', 'Esteves', 'Falcão', 'Guedes', 'Lacerda', 'Moura', 'Nogueira', 'Pacheco', 'Quintela', 'Sampaio', 'Teles', 'Valadares', 'Xavier'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Uma sugestão diferente da anterior. */
export function idea(kind, genre, last = '') {
  const make = () => {
    if (kind === 'name') return Array.from({ length: 4 }, () => `${pick(FIRST)} ${pick(LAST)}`).join('\n');
    if (kind === 'start') return pick(genre === 'any' ? Object.values(STARTS).flat() : STARTS[genre]);
    return pick(LISTS[kind]);
  };
  let out = make();
  for (let i = 0; i < 8 && out === last; i++) out = make();
  return out;
}
