-- Apaga toda a demonstração (contas, posts, respostas, grupos, mensagens e livros demo). Rodar antes do lançamento.
delete from auth.users where email like '%@demo.lendo.invalid';
delete from public.books b where external_id like 'demo:%' and not exists (select 1 from public.user_books u where u.book_id = b.id) and not exists (select 1 from public.posts p where p.book_id = b.id);
