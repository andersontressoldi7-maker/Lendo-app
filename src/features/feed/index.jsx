import './feed.css';
import { Posts } from './lists.jsx';
import { Home } from './home.jsx';
import { Compose } from './compose.jsx';
import { PostPage } from './post.jsx';
import { Profile, Search } from './people.jsx';
import { Notifications } from './notifications.jsx';
import { Settings } from './settings.jsx';
import { Authors } from './authors.jsx';
import { Official } from './official.jsx';

/** Contrato usado pelos grupos: lista os posts (com curtir, comentar, spoiler). */
export const PostList = ({ groupId, userId, bookId }) => <Posts filter={{ groupId, userId, bookId }} />;

export const routes = [
  ['/autores', Authors], ['/oficial', Official],
  ['/', Home], ['/me', Profile], ['/user/:id', Profile], ['/post/:id', PostPage], ['/compose', Compose],
  ['/search', Search], ['/notifications', Notifications], ['/settings', Settings],
];
