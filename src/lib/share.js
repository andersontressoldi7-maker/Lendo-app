import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { toast } from '../ui/index.jsx';

export async function shareText(text) {
  try {
    if (Capacitor.isNativePlatform()) await Share.share({ text });
    else if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast('Copiado'); }
  } catch { /* usuário cancelou */ }
}
const report = (e) => { if (!/cancel|abort/i.test(e?.message || e?.name || '')) toast('Não foi possível compartilhar.'); };

/** Compartilha um PNG desenhado em <canvas>. */
export async function shareCanvas(canvas, name = 'lendo.png', text) {
  try {
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({ path: name, data: canvas.toDataURL('image/png').split(',')[1], directory: Directory.Cache });
      await Share.share({ files: [uri], text });
    } else {
      const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = name; a.click();
    }
  } catch (e) { report(e); }
}
