import { Empty } from '../../ui/index.jsx';
const Todo = () => <Empty title="Em construção" />;
/** Contrato usado pelos grupos: lista os posts do grupo (com curtir, comentar, spoiler). */
export const PostList = ({ groupId, userId, bookId }) => <Todo />;
export const routes = [['/', Todo], ['/me', Todo]];
