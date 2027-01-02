// Aviso ao abrir o app no tema claro: sugere o modo escuro e some sozinho em 10 segundos.
import { useEffect, useState } from 'preact/hooks';
import { setTheme } from './theme.js';
import './darktip.css';

let shown = false; // uma vez por abertura do app

export function DarkTip() {
  const [open, setOpen] = useState(() => !shown && document.documentElement.dataset.theme !== 'dark');
  useEffect(() => {
    if (!open) return;
    shown = true;
    const t = setTimeout(() => setOpen(false), 10000);
    return () => clearTimeout(t);
  }, [open]);
  if (!open) return null;
  return (
    <div class="darktip" role="status">
      <button type="button" class="darktip-text" onClick={() => { setTheme('dark'); setOpen(false); }}>
        Brilho muito alto? <b>Experimente o modo escuro!</b>
      </button>
      <button type="button" class="icon" aria-label="Fechar aviso" onClick={() => setOpen(false)}>✕</button>
    </div>
  );
}
