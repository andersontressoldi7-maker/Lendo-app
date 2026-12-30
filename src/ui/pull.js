// Puxar para baixo atualiza a tela. Só em telas de leitura, para não apagar o que se está digitando.
const SCREENS = /^\/($|groups$|shelf|goals$|me$|notifications$|messages$|admin$|support$|(user|post|group|book|shelves)\/)/;
const LIMIT = 72;

export function pullToRefresh(onRefresh) {
  const el = document.createElement('div');
  el.id = 'pull'; el.setAttribute('role', 'status');
  el.innerHTML = '<i></i><span></span>';
  document.body.append(el);
  const [ring, text] = el.children;
  let y0 = null, x0 = 0, dist = 0, busy = false;

  const set = (d, label) => {
    el.style.transform = `translate(-50%, ${d}px)`;
    el.style.opacity = d > 4 ? 1 : 0;
    ring.style.transform = busy ? '' : `rotate(${d * 4}deg)`;
    text.textContent = label;
  };
  const reset = () => { y0 = null; dist = 0; el.classList.remove('loading'); el.classList.add('back'); set(0, ''); };

  addEventListener('touchstart', (e) => {
    const path = (location.hash.slice(1) || '/').split('?')[0];
    if (busy || e.touches.length > 1 || scrollY > 0 || !SCREENS.test(path) || document.querySelector('.veil')) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (y0 === null || busy) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (dy <= 0 || scrollY > 0 || (!dist && dx > dy)) return void (dist && reset());
    e.preventDefault();
    dist = Math.min(110, dy * 0.5);
    el.classList.remove('back');
    set(dist, dist >= LIMIT ? 'Solte para atualizar' : 'Puxe para atualizar');
  }, { passive: false });
  const end = () => {
    if (y0 === null || busy) return;
    if (dist < LIMIT) return reset();
    busy = true; y0 = null;
    el.classList.add('loading', 'back');
    set(LIMIT, 'Atualizando…');
    onRefresh();
    const t0 = Date.now();
    const wait = setInterval(() => {
      const time = Date.now() - t0;
      if (time < 700 || (time < 8000 && document.querySelector('main .spinner'))) return;
      clearInterval(wait); busy = false; reset();
    }, 150);
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
}
