// Como no WhatsApp: segurar a mensagem abre as opções; arrastar para a direita responde.
import { useRef } from 'preact/hooks';

const HOLD = 450, PULL = 56, MAX = 72;

// Depois de segurar, o toque que vem ao soltar fecharia o menu recém-aberto (ou abriria o que está embaixo).
function swallowClick() {
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  const done = () => {
    removeEventListener('pointerup', done, true);
    removeEventListener('pointercancel', done, true);
    setTimeout(() => removeEventListener('click', stop, true), 100);
  };
  addEventListener('click', stop, true);
  addEventListener('pointerup', done, true);
  addEventListener('pointercancel', done, true);
}

export function useGestures() {
  const g = useRef(null);
  const end = (reply) => {
    const s = g.current;
    if (!s) return;
    g.current = null;
    clearTimeout(s.timer);
    s.el.style.transition = 'transform .18s';
    s.el.style.transform = '';
    if (reply && s.dx >= PULL) s.onReply?.();
  };
  return ({ onReply, onHold }) => ({
    onPointerDown: (e) => {
      if (e.button) return;
      const el = e.currentTarget;
      const s = { el, x: e.clientX, y: e.clientY, dx: 0, swiping: false, onReply };
      s.timer = setTimeout(() => { g.current = null; swallowClick(); navigator.vibrate?.(15); onHold?.(); }, HOLD);
      g.current = s;
    },
    onPointerMove: (e) => {
      const s = g.current;
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.swiping) {
        if (Math.hypot(dx, dy) < 10) return;
        clearTimeout(s.timer);
        if (!onReply || dx <= Math.abs(dy)) { g.current = null; return; } // é rolagem
        s.swiping = true;
        s.el.setPointerCapture?.(e.pointerId);
        s.el.style.transition = '';
      }
      s.dx = Math.max(0, Math.min(MAX, dx));
      s.el.style.transform = `translateX(${s.dx}px)`;
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onContextMenu: (e) => e.preventDefault(),
  });
}
