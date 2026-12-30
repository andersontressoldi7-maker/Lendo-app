// Rascunho do check-in: sobrevive a sair da tela e ao app ser reiniciado (a foto, só enquanto o app está aberto).
import { me } from '../../lib/sb.js';

const PREFIX = 'fd-draft:';
const photos = new Map();
export const draftKey = (groupId) => `${PREFIX}${me.id}:${groupId || ''}`;

export function readDraft(key) {
  try {
    const d = JSON.parse(localStorage.getItem(key));
    return d && { ...d, file: photos.get(key) || null };
  } catch { return null; }
}

/** `draft` nulo apaga. */
export function saveDraft(key, draft) {
  if (draft?.file) photos.set(key, draft.file); else photos.delete(key);
  try {
    if (draft) localStorage.setItem(key, JSON.stringify({ ...draft, file: undefined }));
    else localStorage.removeItem(key);
  } catch { /* sem armazenamento: o rascunho só não é guardado */ }
}

export function clearDrafts() {
  photos.clear();
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* idem */ }
}
