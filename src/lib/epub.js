// "Enviar para o Kindle": monta o livro em EPUB no aparelho e abre o compartilhar do celular.
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { EmailComposer } from 'capacitor-email-composer';
import { Filesystem, Directory } from '@capacitor/filesystem';

const utf8 = new TextEncoder();
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

/** ZIP sem compressão (o EPUB aceita), com os arquivos na ordem dada. */
function zip(files) {
  const out = [], central = [];
  let offset = 0;
  const u16 = (n) => [n & 255, (n >> 8) & 255];
  const u32 = (n) => [...u16(n), ...u16(n >>> 16)];
  for (const [name, text] of files) {
    const data = utf8.encode(text), path = utf8.encode(name);
    const common = [...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(33), ...u32(crc32(data)), ...u32(data.length), ...u32(data.length), ...u16(path.length), ...u16(0)];
    out.push(new Uint8Array([...u32(0x04034b50), ...common]), path, data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), path);
    offset += 30 + path.length + data.length;
  }
  const size = central.reduce((s, b) => s + b.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u32(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(offset), ...u16(0)]);
  return new Blob([...out, ...central, end], { type: 'application/epub+zip' });
}

// Tira caracteres que o XML não aceita e escapa o resto.
const esc = (s) => String(s || '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const page = (title, body) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="pt-BR" xml:lang="pt-BR"><head><title>${esc(title)}</title></head><body>${body}</body></html>`;

/** chapters: [{ title, paras: [texto] }]. Quebra de linha dentro do parágrafo (verso) é mantida. */
export function buildEpub({ title, author, chapters }) {
  const list = chapters.map((c, i) => ({ id: 'c' + (i + 1), title: String(c.title || '').replaceAll('_', '').trim() || `Capítulo ${i + 1}`, paras: c.paras }));
  const uid = 'urn:uuid:' + crypto.randomUUID();
  return zip([
    ['mimetype', 'application/epub+zip'], // precisa ser o primeiro
    ['META-INF/container.xml', '<?xml version="1.0" encoding="utf-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${uid}</dc:identifier><dc:title>${esc(title)}</dc:title><dc:creator>${esc(author)}</dc:creator><dc:language>pt-BR</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${list.map((c) => `<item id="${c.id}" href="${c.id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${list.map((c) => `<itemref idref="${c.id}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', page(title, `<nav epub:type="toc"><h1>Sumário</h1><ol>${list.map((c) => `<li><a href="${c.id}.xhtml">${esc(c.title)}</a></li>`).join('')}</ol></nav>`)],
    ...list.map((c) => [`OEBPS/${c.id}.xhtml`, page(c.title, `<h2>${esc(c.title)}</h2>${c.paras.map((p) => `<p>${esc(p.replace(/--/g, '—')).replace(/_([^_]+)_/g, '<i>$1</i>').replace(/\n/g, '<br/>')}</p>`).join('\n')}`)]),
  ]);
}

const fileName = (title) => (String(title || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 80) || 'livro') + '.epub';
const base64 = (blob) => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => fail(r.error); r.readAsDataURL(blob); });

/** Gera o EPUB e entrega: com `email`, abre o app de e-mail já preenchido; sem, abre o compartilhar (app Kindle). Na web, baixa o arquivo. */
export async function sendToKindle(book, email) {
  if (!book.chapters.some((c) => c.paras.length)) throw new Error('O livro ainda não tem texto.');
  const blob = buildEpub(book), name = fileName(book.title);
  if (!Capacitor.isNativePlatform()) {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: await base64(blob), directory: Directory.Cache });
  const cancelou = (e) => /cancel|abort/i.test(e?.message || '');
  if (email) {
    await EmailComposer.open({ to: [email], subject: book.title, attachments: [{ type: 'absolute', path: decodeURIComponent(uri.replace(/^file:\/\//, '')) }] })
      .catch((e) => { if (!cancelou(e)) throw new Error('Não foi possível abrir o e-mail.'); });
  } else {
    await Share.share({ files: [uri], dialogTitle: 'Escolha o app Kindle' }).catch((e) => { if (!cancelou(e)) throw new Error('Não foi possível compartilhar o livro.'); });
  }
}
