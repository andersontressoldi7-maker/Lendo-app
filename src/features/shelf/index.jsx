import { Empty } from '../../ui/index.jsx';
const Todo = () => <Empty title="Em construção" />;
/** Contrato: modal de busca de livro. onPick recebe a linha de `books` (já salva). */
export const BookPicker = ({ onPick, onClose }) => null;
export const routes = [['/shelf', Todo]];
