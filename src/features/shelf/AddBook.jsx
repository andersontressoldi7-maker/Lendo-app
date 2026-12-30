import { useEffect, useRef, useState } from 'preact/hooks';
import { Header, Icon, toast } from '../../ui/index.jsx';
import { BookSearch } from './search.jsx';

const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

function Scanner({ onCode, onClose }) {
  const video = useRef(null);
  useEffect(() => {
    let stream, timer, over = false;
    (async () => {
      try {
        const detector = new window.BarcodeDetector({ formats: ['ean_13'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (over) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (over) return;
          const found = await detector.detect(video.current).catch(() => []);
          const code = found.find((c) => /^97[89]\d{10}$/.test(c.rawValue));
          if (over) return;
          if (code) onCode(code.rawValue);
          else timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        if (over) return;
        toast('Não foi possível usar a câmera. Digite o ISBN.');
        onClose();
      }
    })();
    return () => { over = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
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
