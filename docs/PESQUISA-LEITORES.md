# Pesquisa: o que ajuda quem lê (30/12/2026)

## Como ler este documento
- Fontes: páginas de lojas, quadros de pedidos dos próprios apps, documentação, Reclame Aqui, Book Riot, Retratos da Leitura e comparativos.
- Vários comparativos são publicados por concorrentes (Achriom, Better Bookshelf, Parch, Literal). Servem para saber o que existe, não como opinião neutra.
- A busca no Reddit foi recusada pela ferramenta; não há nada do Reddit aqui. Os apps não foram instalados nem testados.
- "Julgamento" marca o que é decisão nossa.

## O que achamos

| Assunto | O que a fonte mostra | Fonte |
|---|---|---|
| Retrospectiva | Goodreads, StoryGraph, Fable, Hardcover e Bookmory têm resumo anual; várias telas do Fable e do StoryGraph são pagas. Livro sem data de término fica de fora. | [Parch: retrospectivas comparadas](https://www.readparch.com/guides/reading-wrapped) |
| Retrospectiva no Skoob | Reclamação de números errados na retrospectiva (páginas e livros abaixo da meta). | [Reclame Aqui, 11/2025](https://www.reclameaqui.com.br/skoob1/estatisticas-de-leitura-incorretas-na-retrospectiva-anual-do-skoob_JKMRWbj68wiQpKD2/) |
| Porcentagem errada no Skoob | Números diferentes em telas diferentes. | [Reclame Aqui](https://www.reclameaqui.com.br/skoob1/porcentagem-da-leitura_ngt7ioPFa1E5jM6h/) |
| Skoob na App Store | Pedido de histórico de releitura; queixas de login, busca e acessibilidade. | [Avaliações](https://apps.apple.com/br/app/skoob-organize-suas-leituras/id904670263?see-all=reviews&platform=iphone) |
| Meia estrela | StoryGraph tem quartos de estrela; o Goodreads passou a ter meia e um quarto em 10/2026. | [Achriom](https://www.achriom.com/blog/storygraph-vs-goodreads/) |
| Escolher o próximo livro | "Up Next" foi um pedido muito apoiado no StoryGraph (cerca de 112 votos) e foi lançado. Leitores usam pote de sorteio, dados e roleta. | [Pedido](https://roadmap.thestorygraph.com/features/posts/an-up-next-section-for-the-to-read-pile), [Lançamento](https://roadmap.thestorygraph.com/changelog/up-next-and-suggestions), [Book Riot](https://bookriot.com/creative-ways-to-pick-your-tbr/) |
| Ritmo e previsão | Usuários do Bookly elogiam cronômetro, gráficos e tempo estimado para terminar; reclamam do que é pago (10 livros no grátis). | [Avaliações](https://apps.apple.com/us/app/bookly-book-tracker/id1085047737?see-all=reviews), [Book Riot](https://bookriot.com/bookly-review/) |
| Rever trechos | O Readwise mostra destaques antigos todo dia para a pessoa reencontrá-los. O Literal guarda citações com página. | [Readwise](https://docs.readwise.io/readwise/docs/faqs/reviewing-highlights), [Literal](https://literal.club/vs/goodreads) |
| Levar os dados | Literal oferece exportação em CSV; há pedido de exportação no StoryGraph. | [Literal](https://literal.club/vs/goodreads), [StoryGraph](https://roadmap.thestorygraph.com/requests-ideas/posts/export-your-stats-into-csv-excel) |
| Mais pedidos no StoryGraph | Comentar a atividade de amigos (305), sequência diária (117, feito), leituras conjuntas. | [Quadro](https://roadmap.thestorygraph.com/features) |
| Emprestar livros | Pedido de catálogo físico com "para quem emprestei"; poucos votos. | [StoryGraph](https://roadmap.thestorygraph.com/requests-ideas/posts/personal-physical-library-cataloging) |
| Brasil | Falta de tempo é o motivo mais citado para não ler mais (46%). | [Retratos da Leitura](https://www.prolivro.org.br/wp-content/uploads/2025/06/Retratos-da-Leitura_COMPLETO_com2-3capa-1.pdf) |
| IA sobre o leitor | O Fable tirou do ar resumos por IA que saíram ofensivos. Não fizemos nada gerado por IA. | [The Star](https://www.thestar.com.my/tech/tech-news/2025/01/06/fable-a-book-app-makes-changes-after-offensive-ai-messages) |

## O que entrou, e por quê
Critério (julgamento): útil para quem lê, funciona com o banco atual, sem dependência nova e sem coletar dado novo.

1. **Retrospectiva** do ano ou do mês, com imagem para compartilhar. É dezembro, os concorrentes têm, e parte disso é paga neles. Rota `/retrospectiva`; destaque em Metas em dezembro e janeiro.
2. **Meia estrela.** O banco já aceita; só faltava a tela.
3. **Sortear o próximo livro** da lista Quero Ler, com filtro de tamanho. Resolve a pilha grande sem precisar de fila salva no banco.
4. **Citações vivas:** "Para relembrar" (Metas e Citações), busca e imagem para compartilhar.
5. **Tempo para terminar** na página do livro e em Metas, pelo ritmo da própria pessoa. Ajuda quem tem pouco tempo.
6. **Baixar minha estante** (CSV) em Configurações.

## Ficou de fora

| Ideia | Motivo |
|---|---|
| Lembrete diário de leitura | Precisa de plugin de notificação, permissão no Android e teste em aparelho. Bom próximo passo. |
| Histórico de releituras | Hoje há uma linha por livro; precisa de tabela nova. Marcar "Lendo" de novo apaga a data de término anterior, e isso também afeta a retrospectiva. |
| Importar do Goodreads ou Skoob | Grava muitos livros no catálogo compartilhado; merece cuidado com duplicatas e teste no banco real. Não confirmamos se o Skoob exporta. |
| "Para quem emprestei" | Precisa de banco novo (guardar só no aparelho arrisca perder). Pouco voto na fonte. |
| Comentar atividade de amigos | Publicações e respostas já cobrem parte; exige banco novo. |
| Avisos de conteúdo por livro, recomendações | Dependem de muita gente usando e de moderação. |
