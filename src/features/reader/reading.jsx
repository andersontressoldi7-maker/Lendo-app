// Tela de leitura, usada nos clássicos e nos livros publicados: texto, barras, sumário, aparência e retomada.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { back } from '../../lib/router.js';
import { Header, Icon, Loading, Sheet } from '../../ui/index.jsx';
import { setTheme, themeChoice } from '../../ui/theme.js';
import './reading.css';

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sem armazenamento */ } };

const SIZE = 'lendo-ler-letra', THEME = 'lendo-ler-tema';
const THEMES = [['claro', 'Claro'], ['sepia', 'Sépia'], ['escuro', 'Escuro']];
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

/** Tema só da leitura; sem escolha, segue o do app. Ao sair, o app volta ao normal. */
function useReadingTheme() {
  const [theme, set] = useState(() => {
    const saved = load(THEME, null);
    return THEMES.some(([k]) => k === saved) ? saved : document.documentElement.dataset.theme === 'dark' ? 'escuro' : 'claro';
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.leitura = theme;
    if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: theme === 'escuro' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
    return () => {
      delete document.documentElement.dataset.leitura;
      if (Capacitor.isNativePlatform()) setTheme(themeChoice()); // devolve as barras do sistema ao tema do app
    };
  }, [theme]);
  // Sem escolha própria, acompanha quando o tema do app muda com o livro aberto.
  useEffect(() => {
    const follow = () => { if (!load(THEME, null)) set(document.documentElement.dataset.theme === 'dark' ? 'escuro' : 'claro'); };
    addEventListener('tema', follow);
    return () => removeEventListener('tema', follow);
  }, []);
  return [theme, (t) => { set(t); save(THEME, t); }];
}

/** Guarda { c: capítulo, y: fração rolada } e volta ao mesmo ponto quando a pessoa reabre. */
export function useResume(key, c, ready) {
  const restored = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const pos = load(key, null);
    const y = pos?.c === c ? pos.y || 0 : 0;
    const frame = requestAnimationFrame(() => {
      scrollTo(0, restored.current ? 0 : y * maxScroll());
      restored.current = true;
    });
    let timer;
    const keep = () => { clearTimeout(timer); timer = setTimeout(() => {
      const max = maxScroll();
      save(key, { c, y: max > 0 ? scrollY / max : 0 });
    }, 250); };
    save(key, { c, y });
    addEventListener('scroll', keep, { passive: true });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener('scroll', keep); };
  }, [key, c, ready]);
}

// _trecho_ no texto original dos clássicos vira itálico; "--" vira travessão.
export const clean = (text) => text.replace(/--/g, '—');
const rich = (text) => clean(text).split('_').map((part, i) => (i % 2 ? <i key={i}>{part}</i> : part));

/**
 * Separa o texto de um capítulo em parágrafos. Linha em branco sempre separa; quebra simples separa
 * quando são linhas compridas (prosa). Linhas curtas juntas (versos) ficam como o autor escreveu.
 */
export const paragraphs = (text) => String(text || '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/).flatMap((block) => {
  const lines = block.split('\n').filter((l) => l.trim());
  if (lines.length > 1 && !lines.some((l) => l.trim().length > 90)) return [lines.join('\n')];
  return lines.map((l) => l.trim());
});

const Text = ({ paras, picked, onPick }) => {
  let first = true;
  return paras.map((p, i) => {
    if (/^\s*([*•·~_–—-]\s*){3,}$/.test(p) || p.trim() === '*') return <div key={i} class="rs-break" role="separator">⁂</div>;
    const verse = p.includes('\n');
    const opening = first; first = false;
    // Capitular só em parágrafo de prosa que começa com letra e é longo o bastante para abraçá-la.
    const cls = [verse && 'verse', opening && 'first', opening && !verse && p.length > 160 && /^\p{L}/u.test(p) && 'cap', picked === i && 'on'].filter(Boolean).join(' ');
    return <p key={i} class={cls} onClick={onPick && ((e) => { e.stopPropagation(); onPick(i); })}>{rich(p)}</p>;
  });
};

export function ReadingLoading({ title, error, onRetry }) {
  useReadingTheme();
  return <><Header title={title} /><div class="page"><Loading error={error} onRetry={onRetry} /></div></>;
}

/**
 * titles: títulos dos capítulos (pode ter '' ), index: capítulo atual (começa em 0), paras: parágrafos.
 * onGo(i): abre o capítulo i. onNext: avanço em sequência (padrão: onGo(index + 1)).
 * end: o que vem no fim do último capítulo. bar: substitui a barra de baixo. children: extras no fim do texto.
 */
export function Reading({ book, titles, index, paras, onGo, onNext, end, bar, children, picked, onPick, onKindle }) {
  const total = Math.max(titles.length, index + 1);
  const [theme, choose] = useReadingTheme();
  const [size, setSize] = useState(() => Math.min(28, Math.max(15, Number(load(SIZE, 19)) || 19)));
  const [shown, setShown] = useState(true);
  const [sheet, setSheet] = useState(null); // 'index' | 'look'
  const [part, setPart] = useState(0); // quanto do capítulo já passou
  const current = useRef(null);

  // Rolando para baixo as barras saem da frente; rolando para cima elas voltam.
  useEffect(() => {
    let last = scrollY;
    const track = () => {
      const max = maxScroll(), dy = scrollY - last;
      setPart(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 1);
      if (Math.abs(dy) < 12) return;
      last = scrollY;
      if (Math.abs(dy) < innerHeight) setShown(dy < 0 || scrollY < 80 || max - scrollY < 24); // saltos (retomada) não contam
    };
    const first = requestAnimationFrame(() => requestAnimationFrame(track));
    addEventListener('scroll', track, { passive: true });
    setShown(true);
    return () => { cancelAnimationFrame(first); removeEventListener('scroll', track); };
  }, [index]);
  useEffect(() => { if (sheet === 'index') current.current?.scrollIntoView({ block: 'center' }); }, [sheet]);

  const name = (i) => (titles[i] || '').replaceAll('_', '').trim() || `Capítulo ${i + 1}`;
  const titled = name(index) !== `Capítulo ${index + 1}`;
  const minutes = Math.max(1, Math.round(paras.join(' ').split(/\s+/).length / 200));
  const percent = Math.min(100, Math.round(((index + part) * 100) / total));
  const zoom = (d) => { const v = Math.min(28, Math.max(15, size + d)); setSize(v); save(SIZE, v); };
  const next = () => (onNext ? onNext() : onGo(index + 1));
  const toggle = (e) => { if (!e.target.closest('button,a,.rs-end') && !String(getSelection())) setShown(!shown); };
  const hidden = shown ? '' : ' hidden';

  return (
    <div class="rs">
      <div class="rs-progress" role="progressbar" aria-label="Quanto do livro você já leu" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><i style={{ width: percent + '%' }} /></div>
      <header class={'rs-top' + hidden}>
        <button type="button" class="icon" onClick={back} aria-label="Voltar"><Icon name="back" /></button>
        <h1>{book}</h1>
        <button type="button" class="icon rs-aa" onClick={() => setSheet('look')} aria-label="Letra e cores">Aa</button>
      </header>

      <article class="rs-page" lang="pt-BR" style={{ fontSize: size + 'px' }} onClick={toggle}>
        <div class="rs-open">
          <h2>{name(index)}</h2>
          <p>{titled && `Capítulo ${index + 1} de ${total}, `}{titled ? 'cerca' : 'Cerca'} de {minutes} min de leitura</p>
        </div>
        <div class="rs-text"><Text paras={paras} picked={picked} onPick={onPick} /></div>
        <div class="rs-end">
          <div class="rs-break" aria-hidden="true">⁂</div>
          {index < total - 1
            ? <button type="button" class="btn big rs-next" onClick={next}><small>Próximo capítulo</small><span>{name(index + 1)}</span></button>
            : end}
          {index > 0 && <button type="button" class="btn ghost" onClick={() => onGo(index - 1)}>Capítulo anterior</button>}
          {children}
        </div>
      </article>

      {bar || (
        <nav class={'rs-bottom' + hidden} aria-label="Capítulos">
          <button type="button" class="rs-arrow" disabled={index === 0} onClick={() => onGo(index - 1)} aria-label="Capítulo anterior"><Icon name="back" /></button>
          <button type="button" class="rs-where" onClick={() => setSheet('index')} aria-label={`Sumário. Capítulo ${index + 1} de ${total}, ${percent}% do livro`}>
            <b>Capítulo {index + 1} de {total}</b><span>Sumário, {percent}% do livro</span>
          </button>
          <button type="button" class="rs-arrow next" disabled={index >= total - 1} onClick={next} aria-label="Próximo capítulo"><Icon name="back" /></button>
        </nav>
      )}

      {sheet === 'index' && (
        <Sheet title="Sumário" onClose={() => setSheet(null)}>
          <ol class="rs-index">
            {Array.from({ length: total }, (_, i) => (
              <li key={i}><button type="button" ref={i === index ? current : null} class={i === index ? 'on' : ''} aria-current={i === index ? 'true' : undefined} onClick={() => { setSheet(null); if (i !== index) onGo(i); }}><span>{i + 1}</span>{name(i)}</button></li>
            ))}
          </ol>
          {onKindle && <button type="button" class="btn ghost" onClick={() => { setSheet(null); onKindle(); }}>Enviar para o Kindle</button>}
        </Sheet>
      )}
      {sheet === 'look' && (
        <Sheet title="Letra e cores" onClose={() => setSheet(null)}>
          <div class="rs-size">
            <button type="button" class="btn ghost" disabled={size <= 15} onClick={() => zoom(-2)} aria-label="Diminuir letra">A−</button>
            <span style={{ fontSize: size + 'px' }}>Tamanho da letra</span>
            <button type="button" class="btn ghost big-a" disabled={size >= 28} onClick={() => zoom(2)} aria-label="Aumentar letra">A+</button>
          </div>
          <div class="rs-themes" role="radiogroup" aria-label="Cor da página">
            {THEMES.map(([k, label]) => <button type="button" role="radio" key={k} aria-checked={k === theme} class={k} onClick={() => choose(k)}><b>Aa</b>{label}</button>)}
          </div>
        </Sheet>
      )}
    </div>
  );
}
