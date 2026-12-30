# Achados da revisão final (1 revisor + 3 caçadores de bugs)

## Corrigido pelo coordenador
- Banco (alta): admin conseguia tirar o dono do grupo, mover/inserir pessoas em grupos; bloquear o moderador escapava da moderação; quem saía não apagava o que escreveu.
- Banco (média): chat sem limite e com data forjável; respostas contavam no limite de posts; opções de enquete sem limite; imagens de domínio externo; progresso 100% em livro sem páginas; data em UTC; falta da sala por capítulos; moderador mudava a privacidade.
- App: travava ou deslogava ao abrir sem internet; erros em inglês; voltar do Android não fechava painel; nome de usuário repetido sem aviso; foto ilegível; falha de compartilhar silenciosa; aba ativa na cor errada; capa pequena cortada; sessão no backup.

## Para os donos das áreas (todos corrigidos; falta teste em aparelho e no banco real)
Todos: `<Loading error={...}>` só mostra "Tentar de novo" se receber `onRetry`. Passe o reload em cada uso com erro.
- Estante: controle deslizante não volta quando falha; "Lido" não soma em reading_log; leitor de ISBN não funciona no Android (usar @zxing/browser, já instalado; permissão CAMERA já declarada); exportar `syncPage(bookId, page)` em data.js.
- Feed: check-in com página deve chamar `syncPage`; "Postar em" sem escolha de grupo; cabeçalho do post em 3 linhas; voltar perde posição do feed e busca; rascunho perdido; câmera direta na foto; "Sair" offline; marcar post oculto para a moderação.
- Grupos: botão "Mural" sem efeito visível e sala atrás da barra; caixa "Grupo fechado" deve ficar desabilitada para moderador.

## Pendente (depende do Anderson ou fica para depois)
- Chave fixa de assinatura do APK (hoje cada versão exige desinstalar a anterior).
- Endereço do e-mail de confirmação no painel do Supabase (padrão aponta para localhost).
- Convite é só código; repositório privado não serve de link de download para outras pessoas.
- Sem tela de revisão de denúncias fora dos grupos, spoiler por capítulo, push, presença no chat.
- Testar em aparelho: teclado cobrindo o chat, capas no card, câmera.

## Preparação para a Play Store (30/12/2026)

- Capacitor 8, Android API 36, AAB assinado quando os segredos `KEYSTORE_BASE64` e `KEYSTORE_PASSWORD` existem.
- Aceite dos termos no cadastro, suporte e links legais nas configurações, denúncia de usuário e tela de análise (`/admin`).
- Páginas públicas: https://lendo-site.andersontressoldi7.workers.dev (fonte em `site/`).
- Pendente: inserir o id do dono em `app.admins` depois que a conta existir; testar em aparelho; formulários do Play Console.

## Segunda rodada (30/12/2026)

- Erros de formulário na tela (`src/ui/validate.js`), tema claro/escuro, logo nova, visual, puxar para atualizar.
- Editar publicação, salvar publicações (aba Salvos), chat privado entre quem se segue (`src/features/chat/`).
- Suporte: lendoaplicativo@gmail.com.
- Denúncia de mensagem privada aplicada no banco (só o destinatário denuncia; testada). Busca de pessoas e mensagens no chat.
- Pendente: testar em aparelho.
