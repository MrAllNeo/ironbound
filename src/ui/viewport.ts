/** Telefon dik tutuluyorsa oyun 90 derece döndürülür: ekran kilidi açık olmasa da yatay oynanır. */
export const view = { w: 1280, h: 720, rotated: false };
export function measure(root: HTMLElement) {
  const W = window.innerWidth, H = window.innerHeight, touch = matchMedia('(pointer: coarse)').matches;
  view.rotated = touch && H > W; view.w = view.rotated ? H : W; view.h = view.rotated ? W : H;
  root.style.width = `${view.w}px`; root.style.height = `${view.h}px`; root.style.transform = view.rotated ? `translateX(${W}px) rotate(90deg)` : 'none';
  root.classList.toggle('rot', view.rotated);
}
/** Sayfa koordinatını oyunun kendi (döndürülmüş) koordinatına çevirir. */
export const local = (x: number, y: number) => (view.rotated ? { x: y, y: window.innerWidth - x } : { x, y });
