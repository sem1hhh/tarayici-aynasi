const VISIBLE_MS = 3500;

/** Tek satırlık toast: yenisi gelince eskisinin yerine geçer, ~3.5 sn görünür. */
export function createToast(el: HTMLElement): (msg: string) => void {
  let timer = 0;
  return (msg: string) => {
    window.clearTimeout(timer);
    el.textContent = msg;
    // Giriş animasyonunu yeniden başlat: yeni bir gözlem geldiğini anlatır.
    el.classList.remove('is-visible');
    void el.offsetWidth;
    el.classList.add('is-visible');
    timer = window.setTimeout(() => el.classList.remove('is-visible'), VISIBLE_MS);
  };
}
