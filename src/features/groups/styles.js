// Estilos e ritmos de grupo, usados para criar e para achar.
export const GENRES = [['Romance', '💘'], ['Fantasia', '🐉'], ['Suspense', '🕵️'], ['Terror', '👻'], ['Ficção científica', '🚀'], ['Clássicos', '🏛️'],
  ['Jovem adulto', '🎒'], ['Desenvolvimento pessoal', '🌱'], ['Biografia', '👤'], ['Religioso', '🙏'], ['Variados', '📚']];
export const PACES = [['week', 'Um livro por semana'], ['fortnight', 'Um livro a cada 15 dias'], ['month', 'Um livro por mês'], ['free', 'Sem pressa']];
export const emoji = (genre) => GENRES.find(([g]) => g === genre)?.[1];
export const paceName = (pace) => PACES.find(([p]) => p === pace)?.[1];
