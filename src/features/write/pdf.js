// PDF -> capítulos {title, content} + avisos. Tudo no próprio aparelho: o arquivo não é enviado.
// Páginas sem texto aproveitável (foto ou fonte quebrada) são lidas pela imagem (ver ocr.js).
import { montar, calha, faixas, limpar, LIMITE, LIM_TITULO } from './montar.js';
export { LIMITE, LIM_TITULO };

// palavras muito comuns em português, inglês e espanhol: livro em outra língua não é texto embaralhado
const COMUNS = new Set('a o e de que do da em um uma não para com se os as no na por mais ele ela the of and to in is that it for with was be this are or by not on el la los las y del con su al es'.split(' '));
const RUINS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\uE000-\uF8FF\uFFFD]/g;

function medir(texto) {
  const lixo = (texto.match(RUINS) || []).length / (texto.length || 1);
  const palavras = texto.toLowerCase().match(/\S+/g) || [];
  const comuns = palavras.filter((w) => COMUNS.has(w.replace(/[^\p{L}]/gu, ''))).length / (palavras.length || 1);
  return { lixo, comuns, palavras: palavras.length };
}
// letras embaralhadas (fonte sem mapa unicode): muitas "palavras" com símbolo no meio
const embaralhado = (texto) => {
  const p = texto.match(/\S{2,}/g) || [];
  return p.filter((w) => /\p{L}[^\p{L}\p{M}\p{N}\-’'.,;:!?…)"”»\]/]+\p{L}|[<>=^~|{}\\]/u.test(w)).length / (p.length || 1);
};
const ilegivel = (texto) => {
  const m = medir(texto);
  // página com muitos comandos (livro de programação, índice) parece embaralhada, mas está certa
  if ((texto.match(/\\[a-zA-Z]{3,}/g) || []).length >= 5) return m.lixo > 0.2;
  return m.lixo > 0.003 || (m.palavras > 25 && m.comuns < 0.04 && embaralhado(texto) > 0.15);
};

async function lerMarcadores(doc) {
  try {
    let itens = await doc.getOutline();
    if (!itens?.length) return [];
    // um item só na raiz costuma ser o título do livro
    while (itens.length === 1 && itens[0].items?.length) itens = [itens[0], ...itens[0].items];
    if (!itens.slice(1).length) return [];
    const achatar = (l, nivel) => l.flatMap((i) => [i, ...(nivel < 1 ? achatar(i.items || [], nivel + 1) : [])]);
    let lista = achatar(itens, 0);
    if (lista.length > 200) lista = itens;
    const out = [];
    for (const i of lista.slice(0, 400)) {
      const dest = typeof i.dest === 'string' ? await doc.getDestination(i.dest) : i.dest;
      if (!dest) continue;
      const n = typeof dest[0] === 'object' ? (await doc.getPageIndex(dest[0])) + 1 : dest[0] + 1;
      const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 });
      const kind = dest[1]?.name, py = kind === 'XYZ' ? dest[3] : kind === 'FitH' ? dest[2] : null;
      let x = null, y = null;
      if (py != null) { const [vx, vy] = vp.convertToViewportPoint((kind === 'XYZ' && dest[2]) || 0, py); x = vx; y = vp.height - vy; }
      out.push({ t: i.title?.replace(/\s+/g, ' ').trim(), n, x, y });
    }
    return out;
  } catch { return []; }
}

// folha dupla (duas páginas lado a lado) vira duas páginas
function partir(p) {
  if (p.W < p.H * 1.15) return [p];
  const x = calha(p.itens, p.W, 0.45, 0.55, 0.005);
  if (!x) return [p];
  return [
    { ...p, W: x, itens: p.itens.filter((i) => i.x < x), x0: 0, x1: x },
    { ...p, W: p.W - x, itens: p.itens.filter((i) => i.x >= x).map((i) => ({ ...i, x: i.x - x })), x0: x, x1: p.W },
  ];
}

const parar = (signal) => { if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError'); };

// ocr: função que cria o leitor de fotos ({ pagina(page, signal), fechar() }), carregada só se preciso
export async function extrair(pdfjs, data, { password, progresso, ocr, signal, forcarFoto, opcoes } = {}) {
  const task = pdfjs.getDocument({ data, password, verbosity: 0, ...opcoes });
  const desistir = () => task.destroy();
  signal?.addEventListener('abort', desistir);
  let doc, motor;
  try {
    try { doc = await task.promise; } catch (e) {
      parar(signal);
      const erro = e.name === 'PasswordException' ? (e.code === 2 ? 'senha-errada' : 'precisa-senha') : e.name === 'InvalidPDFException' ? 'arquivo-invalido' : 'falha';
      return { erro };
    }
    const total = doc.numPages, lidas = [], falhas = [], comCamada = [];
    // 1ª passada: texto que o PDF já traz
    for (let n = 1; n <= total; n++) {
      parar(signal);
      progresso?.({ fase: 'texto', n, total });
      try {
        const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const itens = [];
        for (const i of tc.items) {
          if (!i.str?.trim()) continue;
          const [a, b, c, d, x, y] = pdfjs.Util.transform(vp.transform, i.transform);
          if (Math.abs(b) > Math.abs(a) * 0.05) continue; // marca d'água girada
          itens.push({ s: i.str, x, y: vp.height - y, w: i.width, h: i.height || Math.hypot(c, d) });
        }
        const chars = itens.reduce((s, i) => s + i.s.trim().length, 0);
        const ops = await page.getOperatorList();
        // texto invisível por cima da foto é o reconhecimento feito por outro programa
        const invisivel = ops.fnArray.some((f, k) => f === pdfjs.OPS.setTextRenderingMode && ops.argsArray[k][0] === 3);
        const imagem = ops.fnArray.some((f) => f === pdfjs.OPS.paintImageXObject || f === pdfjs.OPS.paintInlineImageXObject || f === pdfjs.OPS.paintImageMaskXObject);
        lidas.push({ n, W: vp.width, H: vp.height, itens, chars, imagem, invisivel, texto: itens.map((i) => i.s).join(' ') });
        page.cleanup();
      } catch (e) {
        parar(signal);
        lidas.push({ n, W: 1, H: 1, itens: [], chars: 0, imagem: true, texto: '' });
      }
    }
    const geral = medir(lidas.map((p) => p.texto).join(' '));
    const tudoRuim = geral.lixo > 0.005 || (geral.palavras > 50 && geral.comuns < 0.06);
    const precisa = lidas.filter((p) => (p.chars < 20 && (p.imagem || !p.chars)) || (p.chars >= 20 && (tudoRuim || ilegivel(p.texto))) || (forcarFoto && p.imagem));

    // 2ª passada: ler pela imagem só as páginas que precisam
    const fotos = [], vazias = [], fracas = [], duvidas = new Set();
    if (precisa.length && ocr) {
      let i = 0, inicio = 0, feitas = 0;
      for (const p of precisa) {
        parar(signal);
        progresso?.({ fase: 'foto', n: p.n, i: ++i, total: precisa.length, resta: feitas ? ((Date.now() - inicio) / feitas) * (precisa.length - i + 1) : null });
        try {
          motor ||= await ocr();
          parar(signal);
          const page = await doc.getPage(p.n);
          inicio ||= Date.now();
          const r = await motor.pagina(page, signal);
          page.cleanup();
          feitas++;
          if (r.branca || r.figura) { p.itens = []; (r.figura ? vazias : []).push(p.n); continue; }
          p.partes = r.partes; fotos.push(p.n);
          if (r.confianca < 75 || r.ruim > 0.04) fracas.push(p.n);
          r.duvidas.forEach((w) => duvidas.add(w));
        } catch (e) {
          if (e.name === 'AbortError') throw e;
          if (!motor) return { erro: e.message === 'sem-simd' ? 'ocr-antigo' : 'ocr-falhou' };
          p.itens = []; falhas.push(p.n);
          await motor.fechar(); motor = null;
        }
      }
    }
    for (const p of lidas) if (!p.partes && p.imagem && p.invisivel && p.chars >= 20 && !precisa.includes(p)) comCamada.push(p.n);

    const marcadores = await lerMarcadores(doc);
    const pags = lidas.flatMap((p) => (p.partes
      ? p.partes.map((q) => ({ n: p.n, ...q }))
      : partir({ n: p.n, W: p.W, H: p.H, itens: ilegivel(p.texto) || tudoRuim ? [] : p.itens })));
    const texto = pags.flatMap((p) => p.itens.map((x) => x.s)).join(' ');
    const fim = medir(texto);
    if (!texto.trim()) return { erro: tudoRuim ? 'texto-ilegivel' : 'so-imagem', paginas: total };
    if (fim.lixo > 0.005 || (fim.palavras > 50 && fim.comuns < 0.05)) return { erro: 'texto-ilegivel' };

    const r = montar(pags, { marcadores });
    const alertas = [];
    if (fotos.length) alertas.push(`${fotos.length === total ? 'O livro foi lido' : `${fotos.length === 1 ? 'A página' : 'As páginas'} ${faixas(fotos)} ${fotos.length === 1 ? 'foi lida' : 'foram lidas'}`} pela foto. A leitura pode trocar letras, acentos e pontuação: confira todo o texto antes de salvar.`);
    if (fracas.length) alertas.push(`Foto difícil de ler na página ${faixas(fracas)}. Confira com mais cuidado.`);
    if (falhas.length) alertas.push(`Não consegui ler a página ${faixas(falhas)}. Ela ficou de fora do texto.`);
    if (vazias.length) alertas.push(`Sem texto legível (figura ou capa), ficou de fora: página ${faixas(vazias)}.`);
    const semTexto = lidas.filter((p) => !ocr && precisa.includes(p)).map((p) => p.n);
    if (semTexto.length) alertas.push(`Páginas sem texto, que ficaram de fora: ${faixas(semTexto)}.`);
    const camadaAlheia = comCamada.length > total * 0.5;
    if (camadaAlheia) alertas.push('Parece um livro escaneado que já veio com o texto reconhecido. Confira, porque podem faltar letras.');
    if (fim.lixo > 0) alertas.push('Há caracteres estranhos. Procure letras faltando, acentos e travessões.');
    if (fim.palavras > 200 && !/[áàâãéêíóôõúç]/i.test(limpar(texto))) alertas.push('O texto veio sem nenhum acento. Confira se o PDF está certo.');
    return { chapters: r.chapters, avisos: [...alertas, ...r.avisos], removidas: r.removidas, paginas: total, fotos, duvidas: [...duvidas], camadaAlheia };
  } catch (e) {
    parar(signal);
    throw e;
  } finally {
    signal?.removeEventListener('abort', desistir);
    await motor?.fechar();
    await task.destroy();
  }
}
