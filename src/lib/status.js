// Situação da conta (administrador, dono, suspensão), lida ao abrir o app.
import { sb, q } from './sb.js';

export const status = { admin: false, owner: false, suspended: false, social: true, age: null, guardian: null };
export async function loadStatus() {
  const s = await q(sb.rpc('my_status'));
  Object.assign(status, { admin: false, owner: false, suspended: false, until: null, reason: '' }, s);
  status.ownerId = await q(sb.rpc('app_owner')).catch(() => null);
  status.moderators = await q(sb.rpc('app_moderators')).catch(() => []);
  const a = await q(sb.rpc('my_age')).catch(() => null); // nulo enquanto o banco não tem essa parte
  Object.assign(status, { age: a?.age ?? null, guardian: a?.guardian ?? null, social: a ? a.social : true, askBirth: !!a && a.age == null });
  return status;
}
