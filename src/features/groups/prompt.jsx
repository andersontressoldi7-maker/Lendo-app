// "Puxe um assunto": uma pergunta por dia para o grupo não ficar parado.
import { go } from '../../lib/router.js';
import { Icon } from '../../ui/index.jsx';
import { draftKey, readDraft, saveDraft } from '../feed/draft.js';

const GERAL = [
  'Qual livro você indicaria para quem quer começar a ler?',
  'Qual final de livro você ainda não superou?',
  'Que personagem você queria chamar para um café?',
  'Qual livro você abandonou, e por quê?',
  'Onde é o seu lugar preferido para ler?',
  'Qual foi o primeiro livro que te prendeu?',
  'Que livro você releria agora?',
];
const DO_LIVRO = [
  'O que você está achando do livro até aqui?',
  'Qual personagem mais te irrita nessa leitura?',
  'Alguma frase marcou você? Copia aqui.',
  'Qual é o seu palpite para o final? (marque spoiler!)',
];

export function Prompt({ gid, book }) {
  const list = book ? DO_LIVRO : GERAL;
  const question = list[(Math.floor(Date.now() / 86400000) + gid) % list.length];
  const answer = () => {
    const key = draftKey(gid);
    // Não apaga um texto que a pessoa já tinha começado.
    if (!readDraft(key)?.text) saveDraft(key, { type: 'reaction', text: question + '\n\n', book: book || null, pageNo: '', dest: 'g:' + gid });
    go('/compose?group=' + gid);
  };
  return (
    <section class="card g-prompt">
      <span class="context">Puxe um assunto</span>
      <p>{question}</p>
      <div class="row">
        <button type="button" class="btn small ghost" onClick={answer}><Icon name="comment" size={16} />Responder</button>
        <button type="button" class="btn small ghost" onClick={() => go(`/compose?group=${gid}&type=poll`)}><Icon name="plus" size={16} />Criar enquete</button>
      </div>
    </section>
  );
}
