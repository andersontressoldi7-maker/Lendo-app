import { PERSON } from '../feed/data.js';

export const FIELDS = `*, author:profiles!publications_user_id_fkey(${PERSON})`;
export const average = (p) => (p.ratings ? (p.stars_sum / p.ratings).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '');
export const summary = (p) => [p.ratings ? `★ ${average(p)} (${p.ratings})` : 'Sem avaliações', `${p.chapters} ${p.chapters === 1 ? 'capítulo' : 'capítulos'}`].join(' · ');
