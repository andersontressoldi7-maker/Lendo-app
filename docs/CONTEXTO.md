# Lendo: contexto e limites para quem trabalha em paralelo

## O produto
Rede social de leitura em português do Brasil. Especificação completa: `docs/ESPECIFICACAO.md`.
Telas de referência: `docs/referencia-telas.jpg`. Identidade: `docs/identidade.jpg`.
Stack definida (substitui a da especificação): Preact + Vite + Capacitor + Supabase. NÃO use React Native, NestJS, MySQL ou Redis.

## Banco (já criado e com regras de acesso)
Esquema em `supabase/schema.sql`. Só o coordenador altera o banco. Se faltar coluna, regra ou função, peça no seu relatório final.
Regras que o banco já garante: privacidade de grupo fechado, bloqueio, contadores (likes/replies/reposts), notificações,
limite de posts, denúncia (5 ocultam), criação do admin e dos 3 canais ao criar grupo. Não repita isso no app.

## Donos de cada pasta (não edite fora da sua)
| Quem | Pasta | Rotas |
|---|---|---|
| Agente Estante | `src/features/shelf/` | /shelf /book/:id /add-book /goal /done/:id (card de conclusão) /shelves/:id |
| Agente Feed | `src/features/feed/` | / /me /user/:id /post/:id /compose /search /notifications /settings |
| Agente Grupos | `src/features/groups/` | /groups /group/:id /group-new /channel/:id /join |
| Coordenador | todo o resto | `src/lib`, `src/ui`, `src/main.jsx`, `src/auth.jsx`, `src/styles.css`, `package.json`, `android/`, banco, git |

## Contratos entre pastas (mantenha os nomes e as props)
- `features/feed`: `export function PostList({ groupId, userId, bookId })` e `export const routes`.
- `features/shelf`: `export function BookPicker({ onPick, onClose })` (onPick recebe a linha de `books`) e `export const routes`.
- `features/groups`: `export const routes`.
- Navegação entre áreas só por rota: `go('/compose?group=1&book=2')`, `go('/book/2')`, `go('/user/uuid')`, `go('/done/2')`.

## O que já existe (use, não recrie)
`lib/sb.js` (sb, me, q, uploadImage), `lib/books.js` (searchBooks, ensureBook), `lib/router.js` (go, back),
`lib/share.js` (shareText, shareCanvas), `ui/index.jsx` (Icon, Header, Avatar, Cover, Progress, Tabs, Sheet, confirmar,
toast, run, useAsync, Loading, Empty, logo) e as classes de `styles.css`. CSS próprio: arquivo `.css` dentro da sua pasta.

## Regras
- Textos da interface em português simples. Sem `alert/confirm/prompt`. Sem HTML injetado (`dangerouslySetInnerHTML`).
- Celular primeiro (360px). Todo erro aparece para o usuário (`run`). Toda lista tem estado vazio.
- Paginação por cursor (created_at, id), nunca offset.
- Nada de dados de exemplo no código. Nada de dependência nova. Não rode git. Não publique nada.
- Só implemente o que está na especificação. Terminou: rode `npx vite build` e relate em poucas linhas o que fez,
  o que ficou de fora e o que precisa do coordenador.

## Quadro compartilhado (`docs/QUADRO.md`)
Antes de começar, leia. Ao decidir algo que afete outra pasta (um export, uma rota com parâmetro, um formato de dado),
acrescente UMA linha assinada no quadro (só acrescente, com `>>`; nunca reescreva o arquivo). Releia antes de terminar.
Build de teste sem colidir com os outros: `npx vite build --outDir /tmp/claude-0/s/510547123173/scratchpad/build-<seu nome>`.
