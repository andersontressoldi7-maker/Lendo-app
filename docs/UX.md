# UX do Lendo

Revisão feita em 30/12/2026, a partir do teste do Anderson no celular (botões de baixo ruins de clicar; metas e registro de leitura confusos).

Legenda: **Fonte** = o que o documento citado recomenda. **Julgamento** = decisão nossa, sem fonte que mande fazer assim.

## Princípios e fontes

| Princípio | Origem |
|---|---|
| Alvo de toque de pelo menos 48x48dp, com cerca de 8dp entre eles. A área pode ser maior que o desenho. | Fonte: [Google, Touch target size](https://support.google.com/accessibility/android/answer/7101858?hl=en) |
| Barra inferior com 3 a 5 destinos de mesma importância; mais que isso aperta os alvos. | Fonte: [Android, layouts e navegação](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns?hl=en), [Compose, navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar), [Material, bottom navigation](https://m1.material.io/components/bottom-navigation.html) |
| Barra de abas é para navegar, não para executar ações; rótulos curtos; não esconder abas. | Fonte: [Apple HIG, tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) |
| A ação mais importante ganha um botão flutuante (pode ter texto), um só por tela. | Fonte: [Android, layouts e navegação](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns?hl=en) |
| Painel inferior só para tarefas curtas, com botão X, fechando com "voltar", sem empilhar um sobre o outro. | Fonte: [NN/g, bottom sheets](https://www.nngroup.com/articles/bottom-sheet/) |
| Conteúdo não pode ficar embaixo dos botões do sistema (safe-area-inset). | Fonte: [Android, insets no WebView](https://developer.android.com/develop/ui/views/layout/webapps/understand-window-insets), [Capacitor, SystemBars](https://capacitorjs.com/docs/apis/system-bars) |
| Tela vazia deve dizer o que aparece ali, por que está vazia e o próximo passo. | Fonte: [Warp design system, empty states](https://warp-ds.github.io/docs/patterns/empty-states/usage) |
| Registro de leitura com cronômetro de um toque e página atual. | Referência de mercado: [Bookly](https://apps.apple.com/us/app/id1085047737). [StoryGraph](https://apps.apple.com/us/app/id1570489264) tem metas anuais e diário de progresso. São descrições de loja, não testamos os apps. |
| Mostrar o estado do sistema, ser consistente, pedir pouco. | Heurísticas de Nielsen, citadas de memória: as páginas da NN/g sobre elas não abriram durante a pesquisa. |

Não lemos documentação do Goodreads nem de apps de hábito (não encontramos fonte oficial útil).

## Problemas encontrados e o que mudou

### Barra inferior (todas as telas)
- Problema: 6 itens (com Admin), baixos e encostados nos botões do Android.
- Mudou: 5 destinos; cada botão com pelo menos 56px de altura, ícone maior, texto 12px e mais folga embaixo. O item ativo ganha um fundo atrás do ícone. Admin foi para o **Perfil** (botão "Administração") e a tela ganhou botão voltar.

### Registrar leitura
- Problema: controle deslizante e "Atualizar Pág." na Estante, "Marcar que li hoje" e cronômetro em Metas, botão "Página" por livro, toque no calendário e "Atualizar Pág." na página do livro.
- Mudou (julgamento, apoiado nos princípios acima): um painel só, **Registrar leitura** (qual livro, em que página parou, quantos minutos, salvar). Abre pelo botão flutuante em Início, Estante e Metas, e pela página do livro.
  - Atalhos +5, +10, +20 páginas.
  - Cronômetro dentro do painel; ligado, o botão flutuante mostra o tempo. Os minutos parados ficam guardados até salvar.
  - "Só marcar que li hoje" continua existindo.
  - Dá para começar um livro de "Quero Ler" direto ali.
  - O controle deslizante saiu (fácil de arrastar sem querer; julgamento).
- Calendário: tocar em um dia já anotado (ou passado) abre a **correção do dia** (total de páginas e minutos, ou desmarcar). Hoje sem registro abre o painel normal.

### Metas
- Problema: a meta aparecia na Estante e em Metas; três quadros de números repetiam o que as barras já diziam.
- Mudou: metas só na aba Metas, em dois blocos ("Hoje" e "Livros"). Editar metas em duas perguntas: quanto ler por dia e quantos livros terminar.

### Estante
- Problema: o filtro "Lendo (0)" mostrava livros de "Quero Ler"; filtros quebrando de forma irregular.
- Mudou: cada filtro mostra só o seu, com texto próprio quando vazio; filtros em grade 2x2; engrenagem removida daqui (Configurações fica no Perfil).

### Demais telas
- Botões, chips, abas, campos, estrelas, calendário (agora de borda a borda), "..." das publicações e mensagens: mínimo de 48px.
- Barra de ferramentas da publicação quebra em linhas em vez de esconder itens.
- Avisos sobem para o topo quando há painel aberto, para não cobrir botões.
- Citações vazias ganharam um botão para a Estante. Tutorial atualizado.

## Como conferir
Medição automática em Chromium (360x740 e 412x915, claro e escuro), com dados simulados, de botões, links, campos e seletores visíveis nas telas percorridas. Links dentro de frases de texto e o que só aparece em painéis não abertos pelo teste não entraram.

## Ficou para depois
- Testar no aparelho: altura real acima dos botões do Android e teclado sobre o painel.
- Registrar página de um dia passado (hoje só dá para corrigir o total do dia; a página do livro não muda). Guardar sessões separadas exigiria mudar o banco.
- O cronômetro só aparece em Início, Estante e Metas.
- Publicar "check-in" continua sendo um caminho separado (é uma publicação; se informar a página, o progresso é atualizado como antes).
- Painéis que ainda abrem outro painel (criar estante a partir de "Minhas estantes" troca o conteúdo; denúncia a partir do menu) podem ser revistos.
