// Selo do criador do app. Quem é vem do banco, então ninguém consegue copiar mudando o próprio nome.
import { status } from '../lib/status.js';

export const OwnerTag = ({ id, full }) => (id && id === status.ownerId
  ? <span class="owner-tag" title="Criador do app">★ {full ? 'Criador do app' : 'Criador'}</span> : null);
