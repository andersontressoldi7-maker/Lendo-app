Aqui está uma visão completa, detalhada e aprofundada do projeto Lendo: A Rede Social da Leitura. Este documento está dividido em duas grandes partes: uma visão de produto e UX (voltada ao comportamento, engajamento e viralidade) e uma visão técnica e arquitetural (detalhando como construir, escalar e manter a plataforma de forma sólida).
PARTE 1 — VISÃO DE PRODUTO, UX E COMUNIDADE
1. O Conceito: "O Twitter de Leitura" que o mercado precisa
Os aplicativos de leitura tradicionais (Skoob, Goodreads) sofrem de um problema crônico: eles tratam a leitura de forma estática. O usuário só abre o app quando começa um livro, quando termina ou quando quer registrar uma resenha formal de 5 estrelas.
A comunidade de leitura de hoje (impulsionada por fenômenos como BookTok, Bookstagram e as comunidades ativas no X/Threads) consome livros de forma imediata, emocional e fragmentada. Os leitores querem surtar com o plot twist da página 150, teorizar sobre quem vai morrer na página 200, rir de um diálogo absurdo e compartilhar fotos do livro físico ou trechos grifados em tempo real.
O Lendo resolve isso ao focar em micro-momentos:
 * Não é sobre "fazer uma resenha quando terminar daqui a duas semanas".
 * É sobre o check-in rápido ("Pág. 142 de 380: não acredito que ele fez isso!").
 * É sobre a descoberta por osmose: ver um post com foto no feed, notar o card do livro anexado e, com um único toque, salvá-lo na lista de desejos (+ Quero Ler).
2. Detalhes de UX e Design: Como manter o App Clean e viciante
A. Anatomia do Post no Feed Social (O "Tweet" Literário)
Para que o feed não vire uma poluição visual, cada post segue uma hierarquia visual rígida:
 * Contexto Imediato no Topo: Nome, avatar, @username e o marcador contextual em verde-esmeralda: Lendo • Pág. 164 de 'A Biblioteca da Meia-Noite'. Isso diz instantaneamente de onde veio a reação do usuário.
 * O Texto (Micro-reação): Limite ideal de até 400 caracteres para incentivar reações rápidas e de leitura fluida.
 * Mídia (Opcional): Foto real do livro físico, caneca de café, anotações de margem, ou um card gráfico de citação destacada.
 * Card de Livro Integrado (O "Game Changer"): Um mini-card compacto com a capa em tamanho reduzido, título, autor, nota média e o botão dinâmico + Quero Ler. Se o usuário já tiver o livro na estante, o botão muda para Lendo ou Ver Progresso.
 * Barra de Reações Rápida: Curtir, Comentar, Repostar e Compartilhar externo.
B. O Tratamento de Spoilers (Design Sem Atrito)
Spoilers são o maior medo de qualquer leitor em redes sociais. A UX do Lendo trata isso nativamente:
 * Ao criar um post, o usuário tem o switch Contém spoiler?. Se ativado, ele especifica até que página ou capítulo o spoiler se refere (ex: "Spoiler até pág. 210").
 * No feed de outros usuários, se a pessoa não está lendo aquele livro, ou se sua estante acusa que ela está na página 120, o post aparece totalmente borrado (blurred) com a etiqueta: ⚠️ Spoiler: Pág. 210 de 'Duna' • Toque para ver.
 * Se o usuário tocar, o conteúdo é revelado com uma animação sutil, evitando cliques acidentais.
C. A Página de Grupos (Comunidade com Propósito)
Diferente de um grupo de WhatsApp ou Telegram onde 500 mensagens não lidas geram ansiedade e abandono, no Lendo a página do grupo é uma mini-estação de leitura:
 * Banner de Identidade: Foto de capa, nome do clube, estatísticas rápidas e privacidade (Aberto ou Fechado por convite).
 * Fixado do Mês (O Livro da Vez): Capa em destaque, barra de progresso coletiva do grupo e a meta atual (ex: "Ler até Cap. 12 até sexta-feira").
 * Navegação em Sub-abas:
   * Feed do Grupo: Posts, fotos e citações exclusivos dos membros.
   * Salas de Chat / Tópicos: Canais específicos (ex: #Discussão-Geral, #Capítulos-1-a-5, #Teorias, #Memes-do-Livro).
   * Estante do Grupo: Histórico de livros lidos pelo clube e votações/enquetes para as próximas leituras.
D. Gamificação Positiva na Estante
Em vez de focar na cobrança, a aba "Minha Estante" foca no acolhimento:
 * Círculo de Progresso da Meta Anual: Exemplo: 18/24 livros lidos com um círculo visual animado.
 * Ofensiva Diária (Streak): Indicador como 🔥 14 dias seguidos! para incentivar o hábito diário de registrar pelo menos uma página ou atualizar o progresso.
 * Módulo "Lendo Agora": Fica no topo, em formato de card destacado com slider de progresso em porcentagem e páginas, e um botão grande + Atualizar Pág., que abre um modal rápido de 2 segundos.
3. Estratégias de Crescimento Orgânico e Viralização
Para um aplicativo de comunidade decolar sem depender de milhões em anúncios pagos, o produto precisa ser inerentemente viral:
 * Card de Conclusão Compartilhável (O "Recibo de Leitura"):
   * Quando o usuário finaliza um livro, o app gera automaticamente um card visual esteticamente impecável para Instagram Stories / X: capa do livro, nota do leitor, tags de humor ("devorador", "emocionante", "plot twist"), tempo total de leitura e uma citação favorita.
 * Desafios e Maratonas (Buddy Reads):
   * Usuários podem criar "Maratonas de Fim de Semana" ou "Leituras Conjuntas" e gerar um link compartilhável: "Vem ler 'Os Sete Maridos de Evelyn Hugo' comigo no Lendo". Quem clica baixa o app e cai direto no grupo/maratona.
 * Estantes Divertidas e Memes Internos:
   * Permitir estantes personalizadas com nomes que a comunidade usa nas redes sociais: "Livros que me destruíram", "Comprei pela capa e não li", "Ressaca literária", "Favoritos da vida".
 * O Botão de Convite para Grupo Fechado:
   * Leitores adoram fazer leituras em duplas ou trios (buddy reading). O fluxo de criar um grupo fechado e gerar um link privado para mandar no grupo de amigas do WhatsApp é um motor gigante de aquisição de novos usuários.
PARTE 2 — RELATÓRIO TÉCNICO E ARQUITETURA
Esta seção descreve a fundação tecnológica necessária para construir, implantar e escalar o Lendo desde o MVP até centenas de milhares de usuários ativos.
1. Arquitetura Geral do Sistema
A arquitetura adota o modelo Mobile-First com Backend em Microsserviços/Monólito Modular (iniciando como monólito modular para agilidade de entrega, com separação clara de domínios).
                 ┌────────────────────────────────┐
                 │       Mobile App (React Native)│
                 └───────────────┬────────────────┘
                                 │ HTTPS / WebSockets (WSS)
                 ┌───────────────▼────────────────┐
                 │      API Gateway / Reverse Proxy│
                 │      (Nginx / Traefik / AWS ALB)│
                 └───────────────┬────────────────┘
                                 │
         ┌───────────────────────┼───────────────────────┐
         │ (Serviços / Módulos)  │                       │
         ▼                       ▼                       ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Auth & Users   │     │  Social & Posts │     │ Groups & Chats  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                       │                       │
         └───────────────┬───────┴───────────────┬───────┘
                         │                       │
                         ▼                       ▼
               ┌───────────────────┐   ┌───────────────────┐
               │    Base de Dados  │   │  Cache & Realtime │
               │  MySQL (InnoDB)   │   │       Redis       │
               └───────────────────┘   └───────────────────┘
                         │                       │
                         ▼                       ▼
               ┌───────────────────┐   ┌───────────────────┐
               │  Object Storage   │   │  Serviço de Filas │
               │  (S3 / Cloudflare │   │  (RabbitMQ / Bull)│
               │   R2 + CDN)       │   └───────────────────┘
               └───────────────────┘

2. Tecnologias Recomendadas
 * Frontend Mobile: React Native com Expo (TypeScript).
   * Por quê? Compartilhamento de código entre iOS e Android, facilidade de uso de câmera para scanner de ISBN, push notifications unificadas via Expo Notifications / Firebase, e excelente biblioteca de gestos/animações (Reanimated) para o slider de progresso e transições de feed.
 * Backend: Node.js com NestJS ou Fastify (TypeScript).
   * Por quê? Altíssimo desempenho de I/O assíncrono para feeds e chats, facilidade de tipagem compartilhada via TypeScript com o frontend, ecossistema maduro de ORM (Prisma ou TypeORM) e suporte nativo a WebSockets para chats de grupo.
 * Banco de Dados Principal: MySQL 8.0+ (InnoDB).
   * Por quê? Integridade referencial impecável, transações ACID para curtidas/comentários/participações em grupos, excelente suporte a paginação indexada por cursor, e fácil escalabilidade horizontal com réplicas de leitura.
 * Cache & Realtime: Redis.
   * Por quê? Cache de feeds populares, controle de presença online em salas de chat, rate-limiting de posts para evitar bots, e gerenciamento de sessões e filas de notificações.
 * Armazenamento de Arquivos: Cloudflare R2 ou AWS S3 com Cloudflare CDN.
   * Por quê? Armazenamento de fotos de posts, avatares e capas de livros com baixíssimo custo de tráfego de saída (egress).
 * Processamento Assíncrono: BullMQ (Redis-based) ou RabbitMQ.
   * Por quê? Para processar uploads de imagens, disparar notificações push, recalcular metas e atualizar estatísticas em segundo plano sem travar a resposta da API ao usuário.
3. Modelo de Dados (MySQL 8)
Abaixo está o esquema físico de dados, projetado com integridade referencial, indexação cirúrgica para feeds e estruturas para garantir performance:
-- 1. USUÁRIOS
CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  display_name VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  bio VARCHAR(280) NULL,
  avatar_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. RELAÇÃO DE SEGUIDORES (GRAFO SOCIAL)
CREATE TABLE follows (
  follower_id BIGINT UNSIGNED NOT NULL,
  following_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, following_id),
  INDEX idx_following (following_id, created_at DESC),
  FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. CATÁLOGO DE LIVROS
CREATE TABLE books (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  isbn_13 CHAR(13) NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  author VARCHAR(160) NOT NULL,
  cover_url VARCHAR(500) NULL,
  total_pages SMALLINT UNSIGNED NULL,
  published_year SMALLINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_title (title),
  INDEX idx_author (author)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ESTANTE DO USUÁRIO (USER BOOKS)
CREATE TABLE user_books (
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  status ENUM('reading', 'want_to_read', 'read', 'dnf') NOT NULL,
  current_page SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  rating DECIMAL(3,2) NULL,
  dnf_reason VARCHAR(200) NULL,
  started_at DATE NULL,
  finished_at DATE NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, book_id),
  INDEX idx_user_status_updated (user_id, status, updated_at DESC),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. METAS DE LEITURA
CREATE TABLE reading_goals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  year SMALLINT UNSIGNED NOT NULL,
  target_books SMALLINT UNSIGNED NOT NULL,
  target_pages INT UNSIGNED NULL,
  completed_books SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  completed_pages INT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_user_year (user_id, year),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. GRUPOS DE LEITURA
CREATE TABLE `groups` (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(400) NULL,
  cover_url VARCHAR(500) NULL,
  current_book_id BIGINT UNSIGNED NULL,
  is_closed TINYINT(1) NOT NULL DEFAULT 0,
  allow_cross_post TINYINT(1) NOT NULL DEFAULT 1,
  invite_code CHAR(12) NULL UNIQUE,
  invite_expires_at TIMESTAMP NULL,
  members_count INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_group_search (is_closed, members_count DESC),
  FOREIGN KEY (owner_id) REFERENCES users(id),
  FOREIGN KEY (current_book_id) REFERENCES books(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. MEMBROS DE GRUPOS
CREATE TABLE group_members (
  group_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('admin', 'moderator', 'member') NOT NULL DEFAULT 'member',
  is_muted TINYINT(1) NOT NULL DEFAULT 0,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (group_id, user_id),
  INDEX idx_user_groups (user_id, joined_at DESC),
  FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. POSTS (TWEETS DE LEITURA)
CREATE TABLE posts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  group_id BIGINT UNSIGNED NULL,
  book_id BIGINT UNSIGNED NULL,
  parent_post_id BIGINT UNSIGNED NULL, -- Para threads/respostas
  type ENUM('reaction', 'quote', 'review', 'milestone', 'poll') NOT NULL DEFAULT 'reaction',
  content VARCHAR(600) NOT NULL,
  page_number SMALLINT UNSIGNED NULL,
  has_spoiler TINYINT(1) NOT NULL DEFAULT 0,
  share_globally TINYINT(1) NOT NULL DEFAULT 0,
  likes_count INT UNSIGNED NOT NULL DEFAULT 0,
  replies_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Índices cruciais para paginação por cursor:
  INDEX idx_feed_global (group_id, share_globally, created_at DESC, id DESC),
  INDEX idx_group_feed (group_id, created_at DESC, id DESC),
  INDEX idx_user_posts (user_id, created_at DESC, id DESC),
  INDEX idx_thread (parent_post_id, created_at ASC),
  INDEX idx_book_posts (book_id, created_at DESC),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE SET NULL,
  FOREIGN KEY (parent_post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. MÍDIA DOS POSTS (Fotos e imagens anexas)
CREATE TABLE post_media (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  url VARCHAR(500) NOT NULL,
  width SMALLINT UNSIGNED NULL,
  height SMALLINT UNSIGNED NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  INDEX idx_post_media (post_id, sort_order),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. CURTIDAS (LIKES)
CREATE TABLE post_likes (
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

4. Lógica de Queries Críticas (Performance e Paginação por Cursor)
A. Paginação por Cursor (Feed Global / Explorar)
Em redes sociais, nunca se usa OFFSET para paginação, pois à medida que o usuário rola o feed, novos posts entram e o banco precisa percorrer milhares de linhas lentas. Usamos Cursor-based Pagination baseada em (created_at, id):
-- Busca os primeiros 20 posts do Feed Global (Página 1)
SELECT p.*, u.username, u.display_name, u.avatar_url,
       b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
       (SELECT url FROM post_media pm WHERE pm.post_id = p.id ORDER BY sort_order LIMIT 1) AS media_url
FROM posts p
INNER JOIN users u ON p.user_id = u.id
LEFT JOIN books b ON p.book_id = b.id
WHERE (p.group_id IS NULL OR (p.share_globally = 1))
ORDER BY p.created_at DESC, p.id DESC
LIMIT 20;

-- Busca a Próxima Página (Página 2+ usando o cursor do último post recebido)
-- Seja o último post com created_at = '2026-12-30 15:00:00' e id = 12450
SELECT p.*, u.username, u.display_name, u.avatar_url,
       b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
       (SELECT url FROM post_media pm WHERE pm.post_id = p.id ORDER BY sort_order LIMIT 1) AS media_url
FROM posts p
INNER JOIN users u ON p.user_id = u.id
LEFT JOIN books b ON p.book_id = b.id
WHERE (p.group_id IS NULL OR (p.share_globally = 1))
  AND (p.created_at < '2026-12-30 15:00:00' OR (p.created_at = '2026-12-30 15:00:00' AND p.id < 12450))
ORDER BY p.created_at DESC, p.id DESC
LIMIT 20;

B. Feed "Seguindo" (Apenas de quem o usuário segue)
SELECT p.*, u.username, u.display_name, u.avatar_url,
       b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover
FROM posts p
INNER JOIN follows f ON p.user_id = f.following_id
INNER JOIN users u ON p.user_id = u.id
LEFT JOIN books b ON p.book_id = b.id
WHERE f.follower_id = :current_user_id
  AND (p.group_id IS NULL OR p.share_globally = 1)
  -- Lógica de cursor:
  AND (p.created_at < :cursor_time OR (p.created_at = :cursor_time AND p.id < :cursor_id))
ORDER BY p.created_at DESC, p.id DESC
LIMIT 20;

5. Estratégia de Cache e Escalabilidade (Redis + CDN)
Para suportar alta concorrência sem encarecer a infraestrutura:
 * Contadores em Cache / Fila de Atualização:
   * Curtidas e contagens de comentários são incrementadas no Redis (INCR post:1234:likes) e sincronizadas em lote (batch) no MySQL a cada 60 segundos ou via fila assíncrona, evitando que 10.000 cliques simultâneos gerem 10.000 travas de escrita no banco relacional.
 * Cache do Feed "Explorar":
   * O feed geral "Explorar" é cacheado no Redis por 2-3 minutos. Apenas os posts em tempo real de quem o usuário segue batem na réplica de leitura do banco.
 * Otimização de Imagens (Cloudflare R2/S3):
   * O app mobile faz upload para um endpoint pré-assinado (Presigned URL) do Cloudflare R2.
   * Um worker otimiza a imagem, gerando versões WebP comprimidas e redimensionadas para feed (ex: 800px de largura) e miniaturas. Isso economiza largura de banda móvel e reduz drasticamente o tempo de carregamento.
6. Checklist de Segurança e Privacidade
 * Verificação de Acesso em Grupos Fechados: Antes de retornar qualquer post onde group_id IS NOT NULL, a API valida se o current_user_id possui registro na tabela group_members ou se o grupo é público.
 * Rate-Limiting: Limite rigoroso via Redis para criação de posts e comentários (ex: máximo de 3 posts por minuto / 30 por hora) para prevenir spam.
 * Moderação: Implementação de botão de denúncia (Report) em posts e comentários, ocultando automaticamente posts que atinjam um limiar (threshold) de denúncias até a revisão do admin.
