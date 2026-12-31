import { createClient } from '@supabase/supabase-js';
import { guardedFetch } from './guard.js';
// Chave pública: a segurança é feita pelas regras do banco (RLS).
export const SB_URL = 'https://asxqattaemdmponblgxn.supabase.co';
export const sb = createClient(SB_URL, 'sb_publishable_YG45ziMtrb0hsuyhGF1CQA_oO-IQ2AM', { global: { fetch: guardedFetch } });
export const SITE = 'https://lendo-site.andersontressoldi7.workers.dev';
export const CONTATO = 'lendoaplicativo@gmail.com';
export let me = null; // perfil logado (tabela profiles)
export const setMe = (p) => { me = p; };

/** Lança erro com mensagem legível quando a consulta falha. */
export const OFFLINE = 'Sem conexão. Confira a internet e tente de novo.';
export const friendly = (m) => (/failed to fetch|networkerror|load failed|fetch failed/i.test(m || '') ? OFFLINE : m);

export async function q(query) {
  const { data, error } = await query;
  if (error) throw new Error(friendly(error.message));
  return data;
}

/** Reduz a foto (máx. 1280px, JPEG) e envia para o bucket `media/<meu id>/`. Devolve a URL pública. */
export async function uploadImage(file, max = 1280) {
  const bad = 'Não foi possível ler essa foto. Tente outra (JPG ou PNG).';
  const bmp = await createImageBitmap(file).catch(() => { throw new Error(bad); });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
  if (!blob) throw new Error(bad);
  const path = `${me.id}/${crypto.randomUUID()}.jpg`;
  await q(sb.storage.from('media').upload(path, blob, { contentType: 'image/jpeg' }));
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
