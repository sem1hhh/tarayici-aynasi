import type { Confidence, SignalResult } from '../types';

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  kesin: 'kesin',
  yuksek: 'yüksek',
  tahmin: 'tahmin',
};

export const LOST_LINE = 'Artık bunu bilemem.';

export interface CardHandle {
  el: HTMLLIElement;
  update(signal: SignalResult): void;
}

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Tek bir sinyal kartı. Sinyal verisi her zaman textContent ile yazılır (HTML enjekte edilmez).
 * Toggle kapanınca cümle bulanıklaşarak silinir ve yerine LOST_LINE gelir: bilginin kaybolması.
 */
export function createCard(
  signal: SignalResult,
  onToggle: (id: string, on: boolean) => void,
): CardHandle {
  const li = make('li', 'card');

  const head = make('div', 'card-head card-row');
  const label = make('h3', 'card-label');
  const badge = make('span', 'badge');

  const toggle = make('button', 'switch');
  toggle.type = 'button';
  toggle.setAttribute('role', 'switch');
  const stateText = make('span', 'switch-state');
  stateText.setAttribute('aria-hidden', 'true');
  const track = make('span', 'switch-track');
  track.setAttribute('aria-hidden', 'true');
  track.append(make('span', 'switch-thumb'));
  toggle.append(stateText, track);

  head.append(label, badge, toggle);

  const line = make('p', 'card-line card-row');
  const lineText = make('span', 'line-text');
  const lineLost = make('span', 'line-lost', LOST_LINE);
  line.append(lineText, lineLost);

  const raw = make('code', 'card-raw card-row');

  const how = make('details', 'card-how card-row');
  const howText = make('p', 'card-how-text');
  how.append(make('summary', undefined, 'Bunu nereden bildim?'), howText);

  li.append(head, line, raw, how);

  let on = true;
  let current = signal;

  function applyState(): void {
    const off = current.supported && !on;
    li.classList.toggle('is-off', off);
    toggle.setAttribute('aria-checked', String(on));
    stateText.textContent = on ? 'açık' : 'kapalı';
    lineText.setAttribute('aria-hidden', String(off));
    lineLost.setAttribute('aria-hidden', String(!off));
  }

  toggle.addEventListener('click', () => {
    if (!current.supported) return;
    on = !on;
    applyState();
    onToggle(current.id, on);
  });

  function update(next: SignalResult): void {
    current = next;
    li.dataset.id = next.id;
    li.classList.toggle('is-unsupported', !next.supported);

    label.textContent = next.label;
    lineText.textContent = next.line;
    raw.textContent = next.raw.trim() ? next.raw : '—';
    howText.textContent = next.how;

    if (next.supported) {
      badge.textContent = CONFIDENCE_LABEL[next.confidence];
      badge.className = `badge badge--${next.confidence}`;
      badge.title = 'Bu çıkarımdan ne kadar eminim';
    } else {
      badge.textContent = 'okunamadı';
      badge.className = 'badge badge--none';
      badge.title = 'Tarayıcın bu bilgiyi vermedi';
    }

    // Desteklenmeyen sinyalde kapatılacak bir bilgi yok: anahtar gösterilmez.
    toggle.hidden = !next.supported;
    toggle.disabled = !next.supported;
    toggle.setAttribute('aria-label', `${next.label} sinyali`);
    applyState();
  }

  update(signal);
  return { el: li, update };
}
