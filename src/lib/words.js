// Palavras e frases proibidas. O banco confere de novo (app.banned_words); aqui é só para avisar na hora.
const LIST = ["porno?s?|pornografi[ac]", "nudes?", "boquete", "punheta", "siririca", "buceta", "xoxota", "piroca", "pirocao", "rola dura", "pau duro", "gozar na", "gozei", "foder", "fode[rm]?[- ]?se", "fodase", "transar com voce", "quero transar", "tesao", "pelada? pra mim", "foto pelad[oa]", "manda(r)? (uma )?foto (sua|pelad[oa]|sem roupa)", "manda nude", "nao conta (isso )?(pra|para) (ninguem|seus pais|sua mae|seu pai)", "nosso segredo", "apaga (essa|a) conversa", "putinha", "vagabund[ao]", "piranha safada", "arrombad[oa]", "filh[oa] da puta", "fdp", "vai se foder", "vsf", "vtnc", "vai tomar no cu", "viado de merda", "viadinho", "bichinha", "sapatao nojent[oa]", "macaco preto", "preto fedido", "retardad[oa]", "mongoloide", "aleijad[oa] de merda", "se mata", "vai se matar", "te mato", "vou te matar", "vou te pegar na saida", "cp link", "pack de menor"];
const RE = new RegExp('(^|[^a-z])(' + LIST.join('|') + ')(?![a-z])');
const FROM = '013457@$', TO = 'oieastas';
export const plain = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[013457@$]/g, (c) => TO[FROM.indexOf(c)])
  .replace(/\b([a-z])[.\-_* ]+(?=[a-z]\b)/g, '$1');
export const hasBanned = (t) => RE.test(plain(t));
export const BANNED_MSG = 'Seu texto tem uma palavra ou frase que não é permitida no Lendo. Mude e tente de novo.';
