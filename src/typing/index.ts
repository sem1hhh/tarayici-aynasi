// Yazma testi — isteğe bağlı, projenin özgün kısmı.
// Yazılan metin yalnızca bellekte tutulur: ağ isteği yok, localStorage yok, pano okuma yok.

import type { SignalResult } from '../types';
import { buildOutcome, TARGET, TR_LETTERS, type Row, type TypingEvent, type TypingOutcome } from './analyze';
import { createRhythmStrip } from './rhythm';
import './typing.css';

const REVEAL_STEP_MS = 200;
const AUTO_FINISH_IDLE_MS = 1000;

let uid = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/** Hedef cümleyi Türkçe harfleri işaretlenmiş olarak yazar. */
function renderTarget(into: HTMLElement): void {
  const set = new Set<string>(TR_LETTERS);
  for (const ch of TARGET) {
    if (set.has(ch.toLocaleLowerCase('tr'))) into.append(el('mark', 'typing__tr', ch));
    else into.append(document.createTextNode(ch));
  }
}

export function mountTypingTest(container: HTMLElement, onResult: (r: SignalResult) => void): void {
  const id = `typing-${++uid}`;
  container.classList.add('typing');
  container.lang = 'tr'; // text-transform: uppercase'te i→İ doğru olsun
  container.setAttribute('aria-labelledby', `${id}-title`);
  container.replaceChildren();

  // --- Başlık ---------------------------------------------------------------
  const head = el('header', 'typing__head');
  head.append(
    el('p', 'typing__kicker', 'Ek dosya · T-01 · İsteğe bağlı'),
    Object.assign(el('h2', 'typing__title', 'Tek cümle yaz. Gerisini biz tahmin ederiz.'), { id: `${id}-title` }),
    el(
      'p',
      'typing__lede',
      'Aşağıdaki cümleyi yaz bakalım. Hızını, ritmini, silmelerini ve Türkçe harflerle aranı ölçeceğiz. Yazdığın tek harf bile sunucuya gitmiyor.',
    ),
  );

  const target = el('figure', 'typing__target');
  const cap = el('figcaption', 'typing__label', 'Hedef cümle');
  const quote = el('p', 'typing__sentence');
  quote.lang = 'tr';
  renderTarget(quote);
  target.append(cap, quote);

  // --- Form ------------------------------------------------------------------
  const form = el('form', 'typing__form');
  form.noValidate = true;
  form.autocomplete = 'off';
  const label = el('label', 'typing__label', 'Buraya yaz');
  label.htmlFor = `${id}-input`;
  const input = el('input', 'typing__input');
  input.id = `${id}-input`;
  input.type = 'text';
  input.name = 'typing-test';
  input.maxLength = 120;
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('inputmode', 'text');
  input.setAttribute('enterkeyhint', 'done');
  input.setAttribute('aria-describedby', `${id}-status`);
  input.lang = 'tr';

  const actions = el('div', 'typing__actions');
  const finishBtn = el('button', 'typing__btn typing__btn--primary', 'Bitir');
  finishBtn.type = 'submit';
  const skipBtn = el('button', 'typing__btn typing__btn--ghost', 'Atla');
  skipBtn.type = 'button';
  actions.append(finishBtn, skipBtn);

  const status = el('p', 'typing__status');
  status.id = `${id}-status`;
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'İlk harfe bastığın an kronometre başlar. Enter\'a bas, "Bitir" de ya da bitince 1 sn bekle.';

  const rhythm = createRhythmStrip();
  form.append(label, input, rhythm.el, actions, status);

  // --- Sonuç -----------------------------------------------------------------
  const result = el('div', 'typing__result');
  result.hidden = true;
  result.setAttribute('aria-live', 'polite');

  // --- Atlandı ---------------------------------------------------------------
  const skipped = el('div', 'typing__skipped');
  skipped.hidden = true;
  const skippedText = el('p', 'typing__lede', 'Pas geçtin. Canın sağ olsun, yazmadan da yeterince açığını yakaladık.');
  const unskipBtn = el('button', 'typing__btn typing__btn--ghost', 'Yine de dene');
  unskipBtn.type = 'button';
  skipped.append(skippedText, unskipBtn);

  container.append(head, target, form, result, skipped);

  // --- Durum -----------------------------------------------------------------
  let events: TypingEvent[] = [];
  let prevLen = 0;
  let idleTimer = 0;
  let revealTimers: number[] = [];
  let done = false;

  const clearTimers = () => {
    window.clearTimeout(idleTimer);
    revealTimers.forEach((t) => window.clearTimeout(t));
    revealTimers = [];
  };

  const reset = () => {
    clearTimers();
    events = [];
    prevLen = 0;
    done = false;
    input.value = '';
    rhythm.reset();
    input.after(rhythm.el); // şerit sonuçtan forma geri döner
    input.readOnly = false;
    finishBtn.disabled = false;
    actions.hidden = false;
    form.hidden = false;
    result.hidden = true;
    result.replaceChildren();
    skipped.hidden = true;
    target.hidden = false;
    status.textContent = 'İlk harfe bastığın an kronometre başlar. Enter\'a bas, "Bitir" de ya da bitince 1 sn bekle.';
  };

  // Not: Mobil sanal klavyeler (özellikle Android/Gboard) keydown'da key: 'Unidentified'
  // ve keyCode 229 verir; Backspace bile ayırt edilemez. Bu yüzden ölçüm keydown yerine
  // `input` olayına (InputEvent.inputType + data + uzunluk farkı) dayanır. Safari eski
  // sürümlerde inputType vermeyebilir → uzunluk farkı yedek olarak kullanılır.
  input.addEventListener('input', (ev) => {
    if (done) return;
    const ie = ev as InputEvent;
    const len = input.value.length;
    events.push({
      t: performance.now(),
      inputType: typeof ie.inputType === 'string' ? ie.inputType : '',
      data: typeof ie.data === 'string' ? ie.data : null,
      len,
      prevLen,
    });
    rhythm.push(events[events.length - 1].t, len < events[events.length - 1].prevLen);
    prevLen = len;
    if (events.length === 1) status.textContent = 'Ölçülüyor…';

    window.clearTimeout(idleTimer);
    if ([...input.value].length >= [...TARGET].length) {
      idleTimer = window.setTimeout(finish, AUTO_FINISH_IDLE_MS);
    }
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    finish();
  });

  skipBtn.addEventListener('click', () => {
    clearTimers();
    done = true;
    input.value = '';
    events = [];
    form.hidden = true;
    target.hidden = true;
    skipped.hidden = false;
    unskipBtn.focus({ preventScroll: true });
  });

  unskipBtn.addEventListener('click', () => {
    reset();
    input.focus();
  });

  function finish(): void {
    if (done) return;
    window.clearTimeout(idleTimer);
    if (events.length === 0 || input.value.trim() === '') {
      status.textContent = 'Boş kâğıt veremezsin, önce bir şey yaz. Ya da "Atla"ya bas.';
      input.focus();
      return;
    }
    done = true;
    input.readOnly = true;
    finishBtn.disabled = true;
    actions.hidden = true;
    input.blur(); // mobilde klavyeyi kapat
    const outcome = buildOutcome(input.value, events, { touch: isTouch() });
    // Ham olayları bellekte tutmaya gerek yok.
    events = [];
    renderResult(outcome);
    onResult(outcome.result);
  }

  function renderResult(outcome: TypingOutcome): void {
    result.replaceChildren();
    const title = el('p', 'typing__kicker', 'Analiz · Gizli');
    const list = el('dl', 'typing__rows');
    const lines: HTMLElement[] = [];
    for (const row of outcome.rows) list.append(renderRow(row, lines));

    const letters = el('p', 'typing__letters');
    for (const st of outcome.tr.letters) {
      const judged = st.ok + st.ascii;
      const state = judged === 0 ? 'none' : st.ascii === 0 ? 'ok' : st.ok === 0 ? 'ascii' : 'mixed';
      const chip = el('span', `typing__chip typing__chip--${state} redact`);
      chip.textContent =
        state === 'none' ? `${st.letter} ?` : state === 'ok' ? `${st.letter} ✓` : `${st.letter}→${foldOf(st.letter)} ${st.ascii}/${judged}`;
      letters.append(chip);
      lines.push(chip);
    }

    const again = el('button', 'typing__btn typing__btn--ghost', 'Tekrar dene');
    again.type = 'button';
    again.addEventListener('click', () => {
      reset();
      input.focus();
    });

    const rhythmNote = el('p', 'typing__rhythm-note', 'Bu ritim senin parmak izin. İki kişinin ritmi aynı olmaz.');
    result.append(title, list, letters, rhythm.el, rhythmNote, again);
    result.hidden = false;
    status.textContent = 'Dosya kapandı.';
    reveal(lines);
  }

  function renderRow(row: Row, lines: HTMLElement[]): HTMLElement {
    const wrap = el('div', `typing__row typing__row--${row.key}`);
    const dt = el('dt', 'typing__row-label', row.label);
    const dd = el('dd', 'typing__row-body');
    const value = el('span', 'typing__value redact', row.value);
    const note = el('span', 'typing__note redact', row.note);
    dd.append(value, note);
    wrap.append(dt, dd);
    lines.push(value, note);
    return wrap;
  }

  /** Sansür şeritlerini sırayla kaldırır; reduced-motion'da hepsini birden. */
  function reveal(nodes: HTMLElement[]): void {
    if (reducedMotion()) {
      nodes.forEach((n) => n.classList.add('is-revealed'));
      return;
    }
    // Değer + notu aynı adımda aç (satır satır), harf çiplerini tek tek.
    let step = 0;
    for (let k = 0; k < nodes.length; k++) {
      const n = nodes[k];
      const pairWithPrev = n.classList.contains('typing__note');
      if (!pairWithPrev && k > 0) step++;
      revealTimers.push(window.setTimeout(() => n.classList.add('is-revealed'), 120 + step * REVEAL_STEP_MS));
    }
  }
}

const FOLD_SIMPLE: Record<string, string> = { 'ı': 'i', 'ğ': 'g', 'ş': 's', 'ç': 'c', 'ö': 'o', 'ü': 'u' };
function foldOf(l: string): string {
  return FOLD_SIMPLE[l] ?? l;
}
