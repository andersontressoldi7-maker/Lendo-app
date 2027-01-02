// Importar o próprio livro de um PDF. Nada é salvo antes da pessoa conferir.
import { useRef, useState } from 'preact/hooks';
import { sb, q } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Header, Icon, toast, run, confirmar } from '../../ui/index.jsx';
import { hasBanned } from '../../lib/words.js';

const LIMITE = 60000, MAX_CAPITULOS = 200;
const ERROS = {
  'so-imagem': 'Este PDF é só imagem (escaneado), então não há texto para copiar. Use o arquivo original do seu texto, salvo como PDF.',
  'texto-ilegivel': 'O texto deste PDF sai embaralhado. Gere o PDF de novo a partir do arquivo original (Word ou Google Docs).',
  'arquivo-invalido': 'Não consegui abrir. Confira se o arquivo é um PDF e se não está corrompido.',
  'precisa-senha': 'Este PDF tem senha. Digite abaixo para abrir.',
  'senha-errada': 'Senha incorreta. Tente de novo.',
};
const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
let keys = 0;
const withKey = (c) => ({ ...c, key: ++keys });

export function ImportBook() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const read = async (f, pass) => {
    setError(''); setStatus('Abrindo…');
    try {
      if (f.size > 40 * 1024 * 1024) { setError('O arquivo passa de 40 MB. Gere um PDF sem imagens grandes.'); return; }
      // A biblioteca de PDF só é baixada quando alguém importa.
      const [pdfjs, worker, { extrair }] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
        import('./pdf.js'),
      ]);
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const out = await extrair(pdfjs, new Uint8Array(await f.arrayBuffer()), { password: pass || undefined, progresso: (n, t) => setStatus(`Lendo página ${n} de ${t}…`) });
      if (out.erro) setError(out.erro);
      else if (!out.chapters.some((c) => c.content.trim())) setError('so-imagem');
      else setResult({ ...out, chapters: out.chapters.map(withKey), name: f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) });
    } catch {
      setError('Não consegui ler este PDF neste aparelho.');
    } finally { setStatus(''); }
  };
  const choose = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setFile(f); setPassword(''); read(f, '');
  };

  if (result) return <Review data={result} onCancel={() => setResult(null)} />;
  const locked = error === 'precisa-senha' || error === 'senha-errada';
  return (
    <>
      <Header title="Importar PDF" />
      <div class="page">
        <p>Escolha o PDF do seu livro. Ele é lido no seu celular, e você confere tudo antes de salvar.</p>
        <p class="muted">Funciona melhor com PDF gerado pelo Word ou Google Docs. Foto ou página escaneada não dá para ler. Imagens e negrito não são copiados.</p>
        <label class="btn big">{status || 'Escolher PDF'}<input type="file" accept="application/pdf,.pdf" hidden disabled={!!status} onChange={choose} /></label>
        {error && <p class="notice" role="alert">{ERROS[error] || error}</p>}
        {locked && <form class="card wr-pass" onSubmit={(e) => { e.preventDefault(); read(file, password); }}>
          <input type="password" value={password} placeholder="Senha do PDF" aria-label="Senha do PDF" onInput={(e) => setPassword(e.target.value)} />
          <button class="btn">Abrir</button>
        </form>}
      </div>
    </>
  );
}

function Review({ data, onCancel }) {
  const [title, setTitle] = useState(data.name || 'Meu livro');
  const [list, setList] = useState(data.chapters);
  const [open, setOpen] = useState(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const area = useRef();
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
        <p class="muted">{data.paginas} páginas lidas, {list.length} {list.length === 1 ? 'capítulo' : 'capítulos'}. Abra cada um e confira antes de salvar.</p>
        {data.avisos.map((a) => <p class="notice" key={a}>{a}</p>)}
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
