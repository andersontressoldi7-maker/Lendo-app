// Situação da conta (administrador, dono, suspensão), lida ao abrir o app.
import { sb, q } from './sb.js';

export const status = { admin: false, owner: false, suspended: false };
export async function loadStatus() {
  const s = await q(sb.rpc('my_status'));
  Object.assign(status, { admin: false, owner: false, suspended: false, until: null, reason: '' }, s);
  status.ownerId = await q(sb.rpc('app_owner')).catch(() => null);
  return status;
}
