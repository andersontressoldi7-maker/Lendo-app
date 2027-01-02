import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

// Arquivos que a importação de livro usa no aparelho (OCR e imagens do PDF), copiados de node_modules.
// Só são carregados quando alguém importa um PDF que precisa deles.
function arquivosDaImportacao() {
  const require = createRequire(import.meta.url);
  const ler = (m) => readFileSync(require.resolve(m));
  const arquivos = {
    'ocr/worker.min.js': () => ler('tesseract.js/dist/worker.min.js'),
    'ocr/tesseract-core-simd-lstm.wasm.js': () => ler('tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
    // sem .gz: o empacotador do Android descompacta e renomeia arquivos .gz
    'ocr/por.traineddata': () => gunzipSync(ler('@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz')),
    'pdfjs/jbig2.wasm': () => ler('pdfjs-dist/wasm/jbig2.wasm'),
    'pdfjs/openjpeg.wasm': () => ler('pdfjs-dist/wasm/openjpeg.wasm'),
    'pdfjs/qcms_bg.wasm': () => ler('pdfjs-dist/wasm/qcms_bg.wasm'),
  };
  return {
    name: 'arquivos-da-importacao',
    generateBundle() {
      for (const [fileName, fonte] of Object.entries(arquivos)) this.emitFile({ type: 'asset', fileName, source: fonte() });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const nome = req.url.split('?')[0].slice(1);
        if (!Object.hasOwn(arquivos, nome)) return next();
        res.setHeader('content-type', nome.endsWith('.js') ? 'text/javascript' : nome.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream');
        res.end(arquivos[nome]());
      });
    },
  };
}

export default { base: './', oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } }, plugins: [arquivosDaImportacao()] };
