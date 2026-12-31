// "Novas" nas salas: o aparelho guarda a última mensagem que a pessoa viu em cada uma.
import { me } from '../../lib/sb.js';

const key = (channelId) => `lendo-sala:${me.id}:${channelId}`;
export const seen = (channelId) => { try { return Number(localStorage.getItem(key(channelId))) || 0; } catch { return 0; } };
export const markSeen = (channelId, messageId) => {
  try { if (messageId > seen(channelId)) localStorage.setItem(key(channelId), String(messageId)); } catch { /* sem armazenamento */ }
};
