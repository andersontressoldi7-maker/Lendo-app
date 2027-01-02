// Importar o próprio livro (PDF, Word, texto). Nada é salvo antes da pessoa conferir.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, toast, run, confirmar } from '../../ui/index.jsx';
import { hasBanned } from '../../lib/words.js';
import { LIMITE, MAX_CAPITULOS } from './montar.js';

const MAX_MB = 150;
const ERROS = {
  'so-imagem': 'Não achei texto legível neste PDF. Se for foto, precisa estar nítida e de pé. Você também pode usar o arquivo Word ou colar o texto.',
  'texto-ilegivel': 'Não consegui ler o texto deste PDF sem errar demais. Use o arquivo original (Word) ou cole o texto.',
  'arquivo-invalido': 'Não consegui abrir. Confira se o arquivo não está corrompido.',
  'precisa-senha': 'Este PDF tem senha. Digite abaixo para abrir.',
  'senha-errada': 'Senha incorreta. Tente de novo.',
  'ocr-antigo': 'Este PDF precisa ser lido pela foto, e este aparelho não consegue. Atualize o “Android System WebView” na Play Store, ou use o arquivo Word.',
  'ocr-falhou': 'Este PDF precisa ser lido pela foto, e a leitura não abriu. Feche outros apps e tente de novo.',
  falha: 'Não consegui ler este arquivo neste aparelho.',
  doc: 'Arquivo .doc antigo não dá para ler. Abra no Word ou Google Docs e salve como .docx.',
  tipo: 'Escolha um arquivo PDF, Word (.docx) ou texto (.txt).',
  grande: `O arquivo passa de ${MAX_MB} MB. Divida o PDF em partes.`,
};
const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
let keys = 0;
const withKey = (c) => ({ ...c, key: ++keys });
const tempo = (ms) => (ms < 90000 ? 'cerca de 1 minuto' : `cerca de ${Math.round(ms / 60000)} minutos`);
const nome = (f) => f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120);

// A biblioteca de PDF (e o leitor de fotos) só é baixada quando alguém importa.
async function lerPdf(f, options) {
  const [pdfjs, worker, { extrair }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    import('./pdf.js'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return extrair(pdfjs, new Uint8Array(await f.arrayBuffer()), {
    ...options,
    ocr: async () => (await import('./ocr.js')).criarLeitor(),
    opcoes: { wasmUrl: new URL('pdfjs/', document.baseURI).href },
  });
}

export function ImportBook() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [paste, setPaste] = useState(null);
  const stop = useRef();
  useEffect(() => () => stop.current?.abort(), []);

  const show = (out, name) => {
    if (out.erro) setError(out.erro);
    else if (!out.chapters.some((c) => c.content.trim())) setError('so-imagem');
    else setResult({ ...out, name, chapters: out.chapters.map(withKey) });
  };
  const progress = (p) => setStatus(p.fase === 'foto'
    ? { foto: true, done: (p.i - 1) / p.total, text: `Lendo pela foto: página ${p.n} (${p.i} de ${p.total})${p.resta ? `. Faltam ${tempo(p.resta)}` : ''}…` }
    : { done: p.n / p.total, text: `Lendo página ${p.n} de ${p.total}…` });

  const read = async (f, pass, forcarFoto) => {
    const control = new AbortController();
    stop.current?.abort(); stop.current = control;
    setError(''); setStatus({ text: 'Abrindo…' });
    let lock;
    try {
      // a tela apagada pode parar a leitura
      navigator.wakeLock?.request('screen').then((l) => { if (control.signal.aborted || stop.current !== control) l.release(); else lock = l; }).catch(() => {});
      const ext = f.name.split('.').pop().toLowerCase();
      if (f.size > MAX_MB * 1024 * 1024) return setError('grande');
      if (ext === 'doc') return setError('doc');
      if (ext === 'docx') show(await (await import('./outros.js')).deDocx(await f.arrayBuffer()), nome(f));
      else if (ext === 'txt' || f.type === 'text/plain') show((await import('./outros.js')).deArquivoTexto(await f.arrayBuffer()), nome(f));
      else if (ext === 'pdf' || f.type === 'application/pdf') {
        const out = await lerPdf(f, { password: pass || undefined, progresso: progress, signal: control.signal, forcarFoto });
        if (!control.signal.aborted) show(out, nome(f));
      } else setError('tipo');
    } catch (e) {
      if (!control.signal.aborted) setError('falha');
    } finally {
      lock?.release();
      if (stop.current === control) { stop.current = null; setStatus(null); }
    }
  };
  const choose = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setFile(f); setPassword(''); read(f, '');
  };
  const usePaste = async () => {
    if (!paste.trim()) return toast('Cole o texto primeiro.', 'error');
    const { deTexto } = await import('./outros.js');
    show(deTexto(paste), '');
  };

  if (result) {
    return <Review data={result} onCancel={() => setResult(null)}
      onPhotos={result.camadaAlheia ? () => { setResult(null); read(file, password, true); } : null} />;
  }
  const locked = error === 'precisa-senha' || error === 'senha-errada';
  return (
    <>
      <Header title="Importar meu livro" />
      <div class="page">
        <p>Escolha o PDF, o Word (.docx) ou o texto (.txt) do seu livro. Ele é lido no seu celular, e você confere tudo antes de salvar.</p>
        <p class="muted">Também leio PDF escaneado (foto das páginas), mas demora mais e pode errar letras. Imagens e negrito não são copiados.</p>
        {!status && <label class="btn big">Escolher arquivo<input type="file" accept=".pdf,.docx,.txt,.doc,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={choose} /></label>}
        {status && <div class="card wr-status">
          <p role="status">{status.text}</p>
          <div class="wr-progress"><i style={{ width: `${Math.round((status.done || 0) * 100)}%` }} /></div>
          {status.foto && <p class="muted">Deixe o app aberto nesta tela.</p>}
          <button type="button" class="btn ghost" onClick={() => { stop.current?.abort(); stop.current = null; setStatus(null); }}>Cancelar</button>
        </div>}
        {error && <p class="notice" role="alert">{ERROS[error] || error}</p>}
        {locked && !status && <form class="card wr-pass" onSubmit={(e) => { e.preventDefault(); read(file, password); }}>
          <input type="password" value={password} placeholder="Senha do PDF" aria-label="Senha do PDF" onInput={(e) => setPassword(e.target.value)} />
          <button class="btn">Abrir</button>
        </form>}
        {!status && (paste === null
          ? <button type="button" class="btn link" onClick={() => setPaste('')}>Ou cole o texto do livro</button>
          : <div class="wr-paste">
            <textarea value={paste} placeholder="Cole aqui o texto do livro. Deixe uma linha em branco entre os parágrafos." aria-label="Texto do livro" onInput={(e) => setPaste(e.target.value)} />
            <button type="button" class="btn" onClick={usePaste}>Usar este texto</button>
          </div>)}
      </div>
    </>
  );
}

function Review({ data, onCancel, onPhotos }) {
  const [title, setTitle] = useState(data.name || 'Meu livro');
  const [list, setList] = useState(data.chapters);
  const [open, setOpen] = useState(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const area = useRef();
  // palavras que a leitura por foto não teve certeza
  const doubts = (c) => {
    if (!data.duvidas?.length) return [];
    const has = new Set(c.content.match(/\p{L}[\p{L}\p{M}’'-]*\p{L}/gu));
    return data.duvidas.filter((w) => has.has(w)).slice(0, 20);
  };
  const change = (key, values) => setList((l) => l.map((c) => (c.key === key ? { ...c, ...values } : c)));
  const remove = async (c) => {
    if (await confirmar('Tirar este trecho do livro?', 'Tirar')) setList((l) => l.filter((x) => x.key !== c.key));
  };
  const join = (i) => {
    const a = list[i - 1], b = list[i];
    const content = [a.content, b.title, b.content].filter(Boolean).join('\n\n');
    if (content.length > LIMITE) return toast('Os dois juntos passam do tamanho máximo de um capítulo.', 'error');
    setList(list.filter((x) => x.key !== b.key).map((x) => (x.key === a.key ? { ...x, content } : x)));
    setOpen(null);
  };
  const split = (i) => {
    const c = list[i], at = area.current?.selectionStart ?? 0;
    const before = c.content.slice(0, at).trim(), after = c.content.slice(at).trim();
    if (!before || !after) return toast('Toque no texto, no ponto onde o novo capítulo começa, e depois em “Dividir aqui”.', 'error');
    const next = withKey({ title: '', content: after });
    setList([...list.slice(0, i), { ...c, content: before }, next, ...list.slice(i + 1)]);
    setOpen(next.key);
  };
  const cancel = async () => { if (await confirmar('Descartar a importação?', 'Descartar')) onCancel(); };
  const save = async () => {
    if (!title.trim()) return toast('Dê um nome ao livro.', 'error');
    if (!list.length) return toast('Não sobrou nenhum capítulo.', 'error');
    if (list.length > MAX_CAPITULOS) return toast(`O máximo é de ${MAX_CAPITULOS} capítulos. Junte alguns.`, 'error');
    if (list.some((c) => c.content.length > LIMITE)) return toast('Há um capítulo grande demais. Divida antes de salvar.', 'error');
    if (!checked) return toast('Marque que você conferiu o texto.', 'error');
    setBusy(true);
    await run(async () => {
      const book = await q(sb.from('writings').insert({ title: title.trim() }).select('id').single());
      try {
        // Um envio só: ou entram todos os capítulos, ou nenhum.
        await q(sb.from('writing_chapters').insert(list.map((c) => ({ writing_id: book.id, title: c.title.trim().slice(0, 120), content: c.content }))));
      } catch (e) {
        await sb.from('writings').delete().eq('id', book.id);
        throw e;
      }
      toast('Livro importado. Ele está privado.');
      location.replace('#/escrever/' + book.id);
    });
    setBusy(false);
  };
  return (
    <>
      <Header title="Conferir o livro" />
      <div class="page">
        <p class="muted">{data.paginas ? `${data.paginas} páginas lidas, ` : ''}{list.length} {list.length === 1 ? 'capítulo' : 'capítulos'}. Abra cada um e confira antes de salvar.</p>
        {data.avisos.map((a) => <p class="notice" key={a}>{a}</p>)}
        {onPhotos && <button type="button" class="btn ghost" onClick={async () => { if (await confirmar('Ler de novo pela foto? Demora mais, e as mudanças desta tela se perdem.', 'Ler de novo')) onPhotos(); }}>Saiu com erro? Ler pela foto</button>}
        <label class="field">Nome do livro<input value={title} maxLength={120} onInput={(e) => setTitle(e.target.value)} /></label>
        {list.map((c, i) => (
          <section key={c.key} class="card wr-imp">
            <button type="button" class="wr-imp-head" aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)}>
              <b>{c.title || `Capítulo ${i + 1}`}</b>
              <span class="muted">{words(c.content).toLocaleString('pt-BR')} palavras</span>
              {open !== c.key && <span class="muted wr-imp-peek">{c.content.slice(0, 120)}</span>}
              {open !== c.key && c.content.length > 120 && <span class="muted wr-imp-peek">…{c.content.slice(-90)}</span>}
            </button>
            {hasBanned(`${c.title} ${c.content}`) && <p class="wr-imp-warn"><Icon name="warn" size={16} />Há palavra ou frase não permitida. Dá para salvar, mas não publicar.</p>}
            {open === c.key && <>
              {doubts(c).length > 0 && <p class="wr-imp-doubt">Confira estas palavras, lidas com pouca certeza: {doubts(c).join(', ')}.</p>}
              <input value={c.title} maxLength={120} placeholder="Nome do capítulo" aria-label="Nome do capítulo" onInput={(e) => change(c.key, { title: e.target.value })} />
              <textarea ref={area} value={c.content} maxLength={LIMITE} aria-label="Texto do capítulo" onInput={(e) => change(c.key, { content: e.target.value })} />
              <div class="wr-imp-actions">
                <button type="button" class="btn ghost" onClick={() => split(i)}>Dividir aqui</button>
                {i > 0 && <button type="button" class="btn ghost" onClick={() => join(i)}>Juntar ao anterior</button>}
                <button type="button" class="btn link" onClick={() => remove(c)}>Tirar</button>
              </div>
            </>}
          </section>
        ))}
        <label class="check"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />Conferi o texto, e ele é meu</label>
        <button type="button" class="btn big" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar como meu livro'}</button>
        <button type="button" class="btn link" onClick={cancel}>Descartar</button>
      </div>
    </>
  );
}
