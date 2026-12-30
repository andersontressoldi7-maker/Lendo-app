// Erros de formulário na própria tela: embaixo do campo, dizendo o que ajustar.
// Vale para todo <form> (evento "invalid" do navegador) e para checagens próprias via fail().
const nameOf = (el) => el.dataset.label || el.closest('label.field')?.firstChild?.textContent?.trim() || el.getAttribute('aria-label') || el.placeholder || 'este campo';

function message(el) {
  const v = el.validity, len = el.value.length;
  if (v.valueMissing) {
    if (el.dataset.required) return el.dataset.required;
    if (el.type === 'checkbox') return 'Marque esta caixa para continuar.';
    if (el.type === 'date') return `Escolha a data em “${nameOf(el)}”.`;
    return `Preencha “${nameOf(el)}”.`;
  }
  if (v.typeMismatch && el.type === 'email') return 'E-mail incompleto. Use o formato nome@exemplo.com.';
  if (v.tooShort) return `Faltam ${el.minLength - len} caracteres (mínimo ${el.minLength}).`;
  if (v.patternMismatch) return el.dataset.hint || 'Formato inválido.';
  if (v.badInput) return 'Digite apenas números.';
  if (v.rangeUnderflow) return el.type === 'date' ? `Escolha uma data a partir de ${br(el.min)}.` : `O menor valor aceito é ${el.min}.`;
  if (v.rangeOverflow) return el.type === 'date' ? `A data não pode passar de ${br(el.max)}.` : `O maior valor aceito é ${el.max}.`;
  if (v.stepMismatch) return 'Use um número inteiro.';
  return el.validationMessage;
}
const br = (d) => d.split('-').reverse().join('/');
const box = (el) => el.closest('label.check') || el.closest('.input') || el;

export function clearError(el) {
  if (!el.getAttribute?.('aria-invalid')) return;
  el.removeAttribute('aria-invalid');
  const at = box(el).nextElementSibling;
  if (at?.classList.contains('err')) at.remove();
}
function show(el, text) {
  clearError(el);
  el.setAttribute('aria-invalid', 'true');
  const p = document.createElement('small');
  p.className = 'err'; p.setAttribute('role', 'alert'); p.textContent = text;
  box(el).after(p);
}
const focus = (el) => { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

/** fail('[name=isbn]', 'mensagem'): marca o campo e devolve undefined (use com return). */
export function fail(target, text) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  show(el, text); focus(el);
}

let pending = false;
addEventListener('invalid', (e) => {
  e.preventDefault();
  show(e.target, message(e.target));
  if (!pending) { pending = true; focus(e.target); setTimeout(() => (pending = false)); }
}, true);
for (const ev of ['input', 'change']) addEventListener(ev, (e) => clearError(e.target), true);
