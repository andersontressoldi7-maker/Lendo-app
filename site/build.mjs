// Gera site/worker.js com as páginas públicas exigidas pela Play Store.
import { writeFileSync } from 'node:fs';
const EMAIL = 'lendoaplicativo@gmail.com';
const DEV = 'Anderson Valente Tressoldi';
const nav = `<nav><a href="/">Lendo</a><a href="/privacidade">Privacidade</a><a href="/termos">Termos</a><a href="/seguranca-infantil">Segurança infantil</a><a href="/excluir-conta">Excluir conta</a></nav>`;
const mail = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
const html = (title, body) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Lendo</title>
<style>body{margin:0;background:#F5F2EB;color:#242826;font:16px/1.6 system-ui,sans-serif}main{max-width:680px;margin:auto;padding:20px}h1{color:#154328;line-height:1.2}h2{color:#154328;font-size:19px;margin-top:28px}a{color:#154328}nav{display:flex;flex-wrap:wrap;gap:14px;font-size:14px;border-bottom:1px solid #E2DDD1;padding-bottom:12px}</style></head>
<body><main>${nav}<h1>${title}</h1>${body}<p><small>Lendo, desenvolvido por ${DEV}. Contato: ${mail}. Atualizado em 30/12/2026.</small></p></main></body></html>`;

const pages = {
  '/': html('Lendo, a rede social de quem lê', '<p>Registre suas leituras, converse sobre livros sem tomar spoiler e leia junto em grupos.</p>'),
  '/privacidade': html('Política de privacidade', `
<p>Esta política explica o que o aplicativo Lendo coleta e como usa. O responsável pelos dados é ${DEV}.</p>
<h2>O que coletamos</h2><ul><li>Conta: e-mail, senha (guardada apenas como código protegido), nome e nome de usuário.</li><li>Perfil: foto e bio, se você quiser.</li><li>Livros que você escrever no app: título, sinopse e capítulos. São privados. Se você conectar um assistente de IA seu (MCP), ele poderá ler e alterar esses livros até você desconectar.</li><li>O que você publica: posts, comentários, fotos, mensagens nos grupos, curtidas, quem você segue ou bloqueia e denúncias.</li><li>Leitura: livros da estante, páginas, notas, metas, dias de leitura e os gêneros que você diz gostar.</li></ul>
<p>O Lendo não coleta localização nem contatos, e não vende seus dados.</p>
<h2>Anúncios</h2><p>O app Android exibe anúncios não personalizados do Google AdMob, sem criar perfil de interesses. Para mostrar, medir e evitar fraude, o Google pode coletar o identificador de publicidade do aparelho, o endereço IP (que indica a região aproximada), dados do aparelho e interações com os anúncios. O Lendo não envia ao AdMob suas mensagens, publicações ou leituras. Você pode redefinir ou apagar o identificador nas configurações do Android. Veja <a href="https://policies.google.com/technologies/partner-sites">como o Google usa esses dados</a>.</p>
<h2>Para que usamos</h2><p>Para o app funcionar: entrar na conta, mostrar seu perfil e publicações, grupos, notificações dentro do app e moderação.</p>
<h2>Quem vê</h2><p>Perfil, estante e publicações no feed são visíveis a outras pessoas com conta. Publicações de grupos fechados aparecem para os membros. Fotos enviadas ficam em um endereço que pode ser aberto por quem tiver o link. A moderação pode ver conteúdo denunciado.</p>
<h2>Administração e suporte</h2><p>A equipe do Lendo vê os dados da conta (nome, usuário, e-mail, datas de cadastro e de uso), os grupos existentes, as denúncias recebidas (com o conteúdo denunciado) e os pedidos de suporte. Ela não lê conversas que não tenham sido denunciadas. Contas podem ser suspensas ou excluídas por violação dos termos, e essas ações ficam registradas. Denúncias e pedidos de suporte geram um aviso por e-mail, enviado pelo serviço Resend.</p>
<h2>Serviços usados</h2><p>Supabase (banco de dados e arquivos, em São Paulo). A busca de livros envia o termo pesquisado (ou o código de barras) ao Google Books, à Open Library e à BrasilAPI, e as sugestões consultam autores e gêneros nessas bases, e as capas são carregadas desses serviços. Se você escolher um avatar desenhado, a imagem é carregada do serviço DiceBear.</p>
<h2>Ranking de leitura</h2><p>Contas de adultos participam do ranking semanal; menores só participam se tocarem em Entrar no ranking. Quem te segue e também participa vê seu nome, foto e a pontuação da semana, calculada pela sua leitura, nunca os seus livros. Para sair, toque em Sair do ranking na aba Leitura.</p>
<h2>Conversas privadas</h2><p>Mensagens entre duas pessoas que se seguem são vistas apenas por elas. Se uma mensagem for denunciada, a moderação pode lê-la.</p>
<h2>Câmera</h2><p>Usada só quando você escolhe tirar uma foto ou ler o código de barras de um livro. A leitura do código é feita no aparelho.</p>
<h2>Notificações</h2><p>Se você permitir, o app Android avisa sobre mensagens, respostas, reposts e novos seguidores. Para isso guardamos um código do aparelho e usamos o Firebase Cloud Messaging, do Google, que entrega o aviso com o nome de quem enviou e o começo do texto. Sair da conta apaga esse código, e você pode desligar os avisos nas configurações do Android.</p>
<h2>Guarda e exclusão</h2><p>Os dados ficam enquanto a conta existir. Ao excluir a conta, eles são apagados do banco; cópias de segurança do provedor podem permanecer por um período limitado. Veja <a href="/excluir-conta">como excluir a conta</a>.</p>
<h2>Seus direitos (LGPD)</h2><p>Você pode pedir acesso, correção, cópia ou exclusão dos seus dados em ${mail}.</p>
<h2>Idade</h2><p>O Lendo é para pessoas com 13 anos ou mais. Guardamos a data de nascimento em área restrita. De adultos, a idade aparece no perfil; de menores, nunca. Até 16 anos, publicar e conversar exige o monitoramento de um responsável, que vê quem o menor segue, os grupos e com quem conversa, sem ler as mensagens. No app instalado pela Play Store, podemos receber do Google a faixa de idade, usada apenas para aplicar essas regras.</p>`),
  '/termos': html('Termos de uso', `
<p>Ao criar uma conta no Lendo você aceita estes termos.</p>
<h2>Quem pode usar</h2><p>Pessoas com 13 anos ou mais. Até 16 anos, publicar e conversar só com o monitoramento dos pais ou responsável. Menores só conversam no privado com pessoas da mesma faixa de idade. Palavras e frases ofensivas, sexuais ou de aliciamento são bloqueadas para todos.</p>
<h2>Seu conteúdo</h2><p>O que você publica é seu. Você autoriza o Lendo a exibir esse conteúdo dentro do app. Publique apenas o que tem direito de publicar.</p>
<h2>O que não é permitido</h2><ul><li>Qualquer conteúdo de abuso ou exploração de crianças e adolescentes.</li><li>Assédio, ameaça, discurso de ódio ou incitação à violência.</li><li>Conteúdo sexual explícito, violência gráfica ou promoção de autolesão.</li><li>Divulgar dados pessoais de outra pessoa, se passar por alguém, fraude e spam.</li><li>Copiar livros ou obras protegidas.</li></ul>
<h2>Spoilers</h2><p>Marque publicações com spoiler e informe a página.</p>
<h2>Moderação</h2><p>Você pode denunciar publicações, mensagens e contas, e bloquear pessoas. Conteúdo que viole estes termos pode ser removido e a conta encerrada.</p>
<h2>Disponibilidade</h2><p>O app pode mudar, ter falhas ou ficar fora do ar. Mudanças relevantes nestes termos serão avisadas.</p>`),
  '/seguranca-infantil': html('Padrões de segurança infantil', `
<p>O aplicativo <b>Lendo</b> não tolera abuso ou exploração sexual de crianças e adolescentes.</p>
<h2>É proibido</h2><ul><li>Publicar, pedir ou divulgar material de abuso sexual infantil.</li><li>Aliciar, sexualizar, ameaçar ou chantagear menores.</li><li>Usar o app para marcar encontros ou obter imagens de menores.</li></ul>
<h2>Como denunciar</h2><p>No app, abra o menu da publicação ou o perfil e toque em Denunciar; nas salas de chat, denuncie a mensagem. Você também pode escrever para ${mail}.</p>
<h2>O que fazemos</h2><p>Removemos o conteúdo, encerramos as contas envolvidas, preservamos o que a lei exigir e comunicamos as autoridades competentes. No Brasil, denúncias também podem ser feitas pelo Disque 100 ou à SaferNet (denuncie.org.br).</p>
<h2>Ponto de contato</h2><p>${DEV}: ${mail}</p>`),
  '/excluir-conta': html('Excluir sua conta do Lendo', `
<h2>Pelo app</h2><p>Perfil → Configurações (engrenagem) → Excluir conta.</p>
<h2>Sem o app</h2><p>Envie um e-mail para <a href="mailto:${EMAIL}?subject=Excluir%20minha%20conta%20do%20Lendo">${EMAIL}</a>, do mesmo endereço cadastrado, com o assunto "Excluir minha conta do Lendo". O pedido é atendido em até 15 dias.</p>
<h2>O que é apagado</h2><p>Conta, perfil, publicações, comentários, mensagens, fotos, estante, metas, livros que você escreveu e os grupos que você criou. Cópias de segurança do provedor expiram após um período limitado.</p>`),
};
writeFileSync(new URL('./worker.js', import.meta.url), `const P=${JSON.stringify(pages)};
export default { fetch(req) { const p = new URL(req.url).pathname.replace(/(.)\\/+$/, '$1'); const h = P[p];
  if (p === '/app-ads.txt') return new Response('google.com, pub-5753156078335111, DIRECT, f08c47fec0942fa0', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(h || P['/'], { status: h ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff' } }); } };
`);
