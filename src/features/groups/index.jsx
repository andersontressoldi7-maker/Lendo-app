import { GroupsHome, Join } from './home.jsx';
import { GroupForm } from './form.jsx';
import { GroupPage } from './group.jsx';
import { ChannelPage } from './channel.jsx';
import './groups.css';

export const routes = [
  ['/groups', GroupsHome],
  ['/group-new', GroupForm],
  ['/group/:id', GroupPage],
  ['/channel/:id', ChannelPage],
  ['/join', Join],
];
