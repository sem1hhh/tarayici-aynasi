import type { Confidence, SignalResult } from '../types';

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  kesin: 'kesin',
  yuksek: 'yüksek',
  tahmin: 'tahmin',
};

export interface CardHandle {
  el: HTMLLIElement;
  update(signal: SignalResult): void;
  /** Tespit anı: sansür şeritleri kalkar. İdempotent. */
  detect(): void;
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
 * Tek bir sinyal kartı (dosya kaydı). Sinyal verisi her zaman textContent ile yazılır.
 * Cümle ve ham değer `.redact` sansür şeridinin altında gelir:
 *   tespit edilmeden önce  → şerit kapalı
 *   tespit edildi (detect) → şerit kalkar (`is-revealed`)
 *   kullanıcı kapattı      → şerit geri iner, altında o sinyale özel `offLine` görünür
 * Metin her durumda DOM'da kalır; şerit yalnızca görsel bir efekt.
 */
export function createCard(
  signal: SignalResult,
  onToggle: (id: string, on: boolean) => void,
): CardHandle {
  const li = make('li', 'card');

  const head = make('div', 'card-head');
  const no = make('span', 'card-no');
  no.setAttribute('aria-hidden', 'true');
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

  head.append(no, label, badge, toggle);

  const line = make('p', 'card-line');
  const lineText = make('span', 'redact line-text');
  line.append(lineText);

  const lineOff = make('p', 'line-off');

  const rawRow = make('div', 'card-raw');
  const rawKey = make('span', 'raw-key', 'HAM');
  rawKey.setAttribute('aria-hidden', 'true');
  const raw = make('code', 'redact raw-value');
  const netStamp = make('span', 'stamp stamp--net', 'AĞ İSTEĞİ: 1');
  netStamp.title = 'Sadece bu kart için dışarı tek bir istek attık. Kalan bütün sinyaller sıfır ağ isteğiyle okundu.';
  rawRow.append(rawKey, raw, netStamp);

  const how = make('details', 'card-how');
  const howText = make('p', 'card-how-text');
  how.append(make('summary', undefined, 'Bunu nereden bildin?'), howText);

  li.append(head, line, lineOff, rawRow, how);

  let on = true;
  let detected = false;
  let current = signal;

  function applyState(): void {
    const off = current.supported && !on;
    const visible = detected && !off;
    li.classList.toggle('is-off', off);
    li.classList.toggle('is-detected', detected);
    lineText.classList.toggle('is-revealed', visible);
    raw.classList.toggle('is-revealed', visible);
    toggle.setAttribute('aria-checked', String(on));
    stateText.textContent = on ? 'açık' : 'kapalı';
    lineText.setAttribute('aria-hidden', String(off));
    lineOff.setAttribute('aria-hidden', String(!off));
    // Tespit edilmeden kapatılacak bir şey yok.
    toggle.disabled = !current.supported || !detected;
  }

  toggle.addEventListener('click', () => {
    if (!current.supported || !detected) return;
    on = !on;
    applyState();
    onToggle(current.id, on);
  });

  function update(next: SignalResult): void {
    current = next;
    li.dataset.id = next.id;
    li.classList.toggle('is-unsupported', !next.supported);
    li.classList.toggle('is-network', !!next.network);

    label.textContent = next.label;
    lineText.textContent = next.line;
    lineOff.textContent = next.offLine;
    raw.textContent = next.raw.trim() ? next.raw : '—';
    // `api` parçaları <code> olur; innerHTML kullanılmaz.
    howText.replaceChildren(
      ...next.how.split('`').map((part, i) => {
        if (i % 2 === 0) return document.createTextNode(part);
        const code = document.createElement('code');
        code.textContent = part;
        return code;
      }),
    );
    netStamp.hidden = !next.network;

    if (next.supported) {
      badge.textContent = CONFIDENCE_LABEL[next.confidence];
      badge.className = `badge badge--${next.confidence}`;
      badge.title = 'Bu tahminden ne kadar eminim';
    } else {
      badge.textContent = 'okunamadı';
      badge.className = 'badge badge--none';
      badge.title = 'Tarayıcın bu bilgiyi vermedi';
    }

    // Desteklenmeyen sinyalde kapatılacak bir bilgi yok: anahtar gösterilmez.
    toggle.hidden = !next.supported;
    toggle.setAttribute('aria-label', `${next.label} sinyali`);
    applyState();
  }

  function detect(): void {
    if (detected) return;
    detected = true;
    applyState();
  }

  update(signal);
  return { el: li, update, detect };
}
