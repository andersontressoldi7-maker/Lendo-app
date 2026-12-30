import './shelf.css';
import { Shelf } from './Shelf.jsx';
import { CustomShelf } from './CustomShelf.jsx';
import { BookPage } from './BookPage.jsx';
import { AddBook } from './AddBook.jsx';
import { Goal } from './Goal.jsx';
import { Done } from './Done.jsx';

export { BookPicker } from './search.jsx';
export const routes = [
  ['/shelf', Shelf], ['/shelves/:id', CustomShelf], ['/book/:id', BookPage],
  ['/add-book', AddBook], ['/goal', Goal], ['/done/:id', Done],
];
