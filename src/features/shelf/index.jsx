import './shelf.css';
import { Shelf } from './Shelf.jsx';
import { CustomShelf } from './CustomShelf.jsx';
import { BookPage } from './BookPage.jsx';
import { AddBook } from './AddBook.jsx';
import { Goals } from './Goals.jsx';
import { Quotes } from './Quotes.jsx';
import { Done } from './Done.jsx';
import { Year } from './Year.jsx';
import { Discover } from './Discover.jsx';
import { ShareCards } from './ShareCards.jsx';

export { BookPicker } from './search.jsx';
export { ReadFab } from './ReadLog.jsx';
export const routes = [
  ['/shelf', Shelf], ['/shelves/:id', CustomShelf], ['/book/:id', BookPage],
  ['/add-book', AddBook], ['/goals', Goals], ['/quotes', Quotes], ['/done/:id', Done], ['/retrospectiva', Year], ['/discover', Discover], ['/compartilhar', ShareCards],
];
