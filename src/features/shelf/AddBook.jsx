import { useEffect, useRef, useState } from 'preact/hooks';
import { Header, Icon, toast } from '../../ui/index.jsx';
import { BookSearch } from './search.jsx';

const canScan = () => !!navigator.mediaDevices?.getUserMedia;

function Scanner({ onCode, onClose }) {
  const video = useRef(null);
  useEffect(() => {
    let stream, controls, over = false;
    const stop = () => {
      over = true;
      controls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
    (async () => {
      try {
        const { BrowserMultiFormatOneDReader } = await import('@zxing/browser');
        if (over) return;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (over) return stop(); // fechou enquanto a câmera abria
        controls = await new BrowserMultiFormatOneDReader().decodeFromStream(stream, video.current, (result) => {
          const code = result?.getText();
          if (over || !/^97[89]\d{10}$/.test(code || '')) return;
          stop();
          onCode(code);
        });
        if (over) stop();
      } catch (e) {
        if (over) return;
        stop();
        toast(e?.name === 'NotAllowedError' ? 'Permita o uso da câmera ou digite o ISBN.' : 'Não foi possível usar a câmera. Digite o ISBN.');
        onClose();
      }
    })();
    return stop;
  }, []);
  return (
    <div class="st-stack">
      <video class="st-video" ref={video} muted playsInline />
      <p class="muted">Aponte para o código de barras do livro.</p>
      <button type="button" class="btn ghost" onClick={onClose}>Cancelar</button>
    </div>
  );
}

export function AddBook({ scan }) {
  const [scanning, setScanning] = useState(!!scan && canScan());
  const [isbn, setIsbn] = useState('');
  return (
    <>
      <Header title="Adicionar livro" />
      <div class="page">
        {scanning ? <Scanner onClose={() => setScanning(false)} onCode={(c) => { setIsbn(c); setScanning(false); }} /> : (
          <>
            {canScan()
              ? <button type="button" class="btn ghost" onClick={() => setScanning(true)}><Icon name="camera" size={18} />Escanear código de barras</button>
              : <p class="muted">Para achar pelo código de barras, digite o ISBN abaixo.</p>}
            <BookSearch initial={isbn} onPick={(b) => location.replace('#/book/' + b.id)} />
          </>
        )}
      </div>
    </>
  );
}
