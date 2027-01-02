// Publicar o próprio livro no Lendo. Vai uma cópia dos capítulos escolhidos: o rascunho continua privado.
import { useState } from 'preact/hooks';
import { sb, q, uploadImage } from '../../lib/sb.js';
import { go } from '../../lib/router.js';
import { Sheet, Icon, toast, run, confirmar } from '../../ui/index.jsx';
import { status } from '../../lib/status.js';
import { READ_ONLY } from '../family/index.jsx';
import { removeMedia } from '../feed/data.js';

export function PublishSheet({ book, synopsis, title, chapters, pub, onClose, onDone }) {
  const ready = chapters.filter((c) => c.content.trim());
  const [picked, setPicked] = useState(() => ready.map((c) => c.id));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(pub?.cover_url || '');
  const [mine, setMine] = useState(!!pub);
  const [busy, setBusy] = useState(false);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const choose = (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) { setFile(f); setPreview(URL.createObjectURL(f)); }
  };
  const missing = !synopsis.trim() ? 'Escreva a sinopse do livro antes de publicar.'
    : !ready.length ? 'Escreva pelo menos um capítulo antes de publicar.' : '';

  const publish = async () => {
    if (!picked.length) return toast('Escolha pelo menos um capítulo.', 'error');
    if (!mine) return toast('Marque que o texto é seu.', 'error');
    setBusy(true);
    await run(async () => {
      let cover = pub?.cover_url || null;
      if (file) cover = await uploadImage(file, 900);
      try {
        // Salva nome e sinopse antes, para a cópia sair igual ao que está na tela.
        await q(sb.from('writings').update({ title: title.trim(), synopsis: synopsis.trim() }).eq('id', book.id));
        const id = await q(sb.rpc('publish_book', { writing: book.id, chapter_ids: picked, cover }));
        if (file && pub?.cover_url) await removeMedia(pub.cover_url);
        toast(pub ? 'Publicação atualizada' : 'Seu livro está no Lendo!');
        onDone();
        go('/obra/' + id);
      } catch (e) {
        if (file) await removeMedia(cover);
        throw e;
      }
    });
    setBusy(false);
  };
  const unpublish = async () => {
    if (!(await confirmar('Tirar o livro do ar? As avaliações são apagadas. Seu rascunho continua aqui.', 'Tirar do ar'))) return;
    run(async () => {
      await q(sb.from('publications').delete().eq('id', pub.id));
      await removeMedia(pub.cover_url);
      toast('O livro saiu do ar'); onDone(); onClose();
    });
  };

  if (!status.social) return <Sheet title="Publicar livro" onClose={onClose}><p class="notice">{READ_ONLY}</p></Sheet>;
  return (
    <Sheet title={pub ? 'Atualizar publicação' : 'Publicar livro'} onClose={onClose}>
      {missing ? <p class="notice">{missing}</p> : <div class="wr-publish">
        <p class="muted">Qualquer pessoa no Lendo poderá ler e avaliar os capítulos marcados.</p>
        <label class="wr-cover">
          {preview ? <img src={preview} alt="Capa escolhida" /> : <span><Icon name="book" size={28} /></span>}
          <b>{preview ? 'Trocar capa' : 'Escolher capa (opcional)'}</b>
          <input type="file" accept="image/*" hidden onChange={choose} />
        </label>
        <div>
          {chapters.map((c, i) => (
            <label class="check" key={c.id}>
              <input type="checkbox" disabled={!c.content.trim()} checked={picked.includes(c.id)} onChange={() => toggle(c.id)} />
              {c.title || `Capítulo ${i + 1}`}{!c.content.trim() && ' (vazio)'}
            </label>
          ))}
        </div>
        <label class="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Este texto é meu e posso publicá-lo</label>
        <button type="button" class="btn big" disabled={busy} onClick={publish}>{busy ? 'Publicando…' : pub ? 'Atualizar' : 'Publicar'}</button>
      </div>}
      {pub && <button type="button" class="btn link" onClick={unpublish}>Tirar do ar</button>}
    </Sheet>
  );
}
