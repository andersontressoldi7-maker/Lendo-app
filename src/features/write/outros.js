// Saída para quando o PDF não ajuda: arquivo Word (.docx), texto (.txt) ou texto colado.
import { capitulos, limpar } from './montar.js';

const CAP = /^(cap[ií]tulo\b|pr[oó]logo\b|ep[ií]logo\b|parte\s+([ivx]+|\d+)\b)/i;
const titulo = (t) => t.length <= 120 && !/[.,;]$/.test(t) && CAP.test(t);

export function deTexto(texto) {
  const avisos = [];
  let t = limpar(texto.replace(/\r\n?/g, '\n').replace(/\f/g, '\n\n')).replace(/[ \t]+$/gm, '');
  const linhas = t.split('\n').filter((l) => l.trim());
  // texto com linhas cortadas na mesma largura: junta as linhas de cada parágrafo
  const longas = linhas.filter((l) => l.length >= 55 && l.length <= 90).length;
  const cortado = linhas.length > 10 && longas > linhas.length * 0.5 && linhas.every((l) => l.length <= 100) && /\n[ \t]*\n/.test(t);
  if (cortado) avisos.push('Juntei as linhas cortadas de cada parágrafo. Confira.');
  const blocos = [];
  for (const grupo of t.split(/\n[ \t]*\n+/)) {
    let atual = [];
    const fechar = () => { if (atual.length) blocos.push({ t: atual.join(cortado ? ' ' : '\n') }); atual = []; };
    for (const l of grupo.split('\n').map((x) => x.trim()).filter(Boolean)) {
      if (titulo(l)) { fechar(); blocos.push({ titulo: true, t: l }); }
      else atual.push(l);
    }
    fechar();
  }
  return { chapters: capitulos(blocos, avisos), avisos };
}

export function deArquivoTexto(buffer) {
  const b = new Uint8Array(buffer);
  const utf16 = b[0] === 0xFF && b[1] === 0xFE ? 'utf-16le' : b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : null;
  let t;
  try { t = new TextDecoder(utf16 || 'utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
  if (/\u0000/.test(t)) throw new Error('nao-e-texto');
  return deTexto(t);
}

// .docx é um zip: lê o índice do fim do arquivo e descompacta só o que precisa
async function abrirZip(buffer) {
  const v = new DataView(buffer);
  let fim = buffer.byteLength - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('zip');
  const itens = new Map();
  for (let p = v.getUint32(fim + 16, true), n = v.getUint16(fim + 10, true); n > 0; n--) {
    const nome = v.getUint16(p + 28, true);
    itens.set(new TextDecoder().decode(new Uint8Array(buffer, p + 46, nome)), { metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), pos: v.getUint32(p + 42, true) });
    p += 46 + nome + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (caminho) => {
    const e = itens.get(caminho);
    if (!e) return null;
    const de = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true);
    const dados = new Uint8Array(buffer, de, e.tam);
    const blob = e.metodo === 0 ? new Blob([dados]) : await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    return new DOMParser().parseFromString(await blob.text(), 'application/xml');
  };
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const todos = (no, nome) => [...no.getElementsByTagNameNS(W, nome)];
const val = (no, nome) => todos(no, nome)[0]?.getAttributeNS(W, 'val');

export async function deDocx(buffer) {
  const ler = await abrirZip(buffer);
  const doc = await ler('word/document.xml');
  if (!doc) throw new Error('docx');
  const avisos = [];
  const estilos = await ler('word/styles.xml');
  const titulos = new Set(estilos ? todos(estilos, 'style').filter((s) => /^(heading|t[ií]tulo) [12]$|^title$/i.test(val(s, 'name') || '') || ['0', '1'].includes(val(s, 'outlineLvl'))).map((s) => s.getAttributeNS(W, 'styleId')) : []);
  const notasDoc = await ler('word/footnotes.xml');
  const textoDe = (p, notas) => {
    let t = '';
    for (const e of p.getElementsByTagNameNS(W, '*')) {
      // caixa de texto repetida para programas antigos
      let velho = false;
      for (let a = e.parentNode; a && a !== p; a = a.parentNode) if (a.localName === 'Fallback' || a.localName === 'del' || a.localName === 'p') velho = true;
      if (velho) continue;
      if (e.localName === 't') t += e.textContent;
      else if (e.localName === 'tab') { if (e.parentNode.localName === 'r') t += ' '; }
      else if (e.localName === 'br' && e.getAttributeNS(W, 'type') !== 'page') t += '\n';
      else if (e.localName === 'cr') t += '\n';
      else if (e.localName === 'noBreakHyphen') t += '-';
      else if (e.localName === 'footnoteReference' && notas) {
        const id = e.getAttributeNS(W, 'id'), nota = notasDoc && todos(notasDoc, 'footnote').find((f) => f.getAttributeNS(W, 'id') === id);
        if (nota) { const n = notas.length + 1; t += `[${n}]`; notas.push([n, todos(nota, 'p').map((x) => textoDe(x).trim()).join(' ')]); }
      }
    }
    return limpar(t);
  };
  const blocos = [], notas = [];
  let sumario = 0, listas = 0;
  for (const p of todos(doc, 'p')) {
    let dentro = false;
    for (let a = p.parentNode; a; a = a.parentNode) if (a.localName === 'p' || a.localName === 'Fallback') dentro = true;
    if (dentro) continue;
    const estilo = val(p, 'pStyle') || '';
    if (/^(toc|sum[aá]rio|ndice)/i.test(estilo)) { sumario++; continue; }
    const antes = notas.length, t = textoDe(p, notas).trim();
    if (!t) continue;
    if (todos(p, 'numPr').length) listas++;
    const bloco = { t, titulo: t.length <= 120 && (titulos.has(estilo) || titulo(t)) };
    const novas = notas.slice(antes).map(([n, x]) => `[Nota ${n}: ${x}]`);
    if (novas.length) bloco.notas = novas;
    blocos.push(bloco);
  }
  if (sumario) avisos.push('O sumário ficou de fora.');
  if (listas) avisos.push('Há listas numeradas: os números ou marcadores não são copiados.');
  if (notas.length) avisos.push('As notas de rodapé ficaram logo depois do parágrafo, entre colchetes.');
  return { chapters: capitulos(blocos, avisos), avisos };
}
