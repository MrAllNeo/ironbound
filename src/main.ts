import Phaser from 'phaser';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/grenze-gotisch/latin-ext-700.css';
import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-ext-500.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze/latin-ext-600.css';
import './ui/style.css';
import { BattleScene } from './render/BattleScene';
import { manifest } from './render/art/Atlas';
import { DesktopInput } from './input/DesktopInput';
import { TouchInput } from './input/TouchInput';
import { Sfx } from './audio/Sfx';
import { Music } from './audio/Music';
import { Ui } from './ui/Ui';
import { SaveManager } from './storage/save';
import { measure, view } from './ui/viewport';

const app = document.getElementById('app')!, box = document.getElementById('game')!, save = new SaveManager();
/** Çizilen piksel sayısı grafik ayarına göre sınırlanır: eski cihazda akıcılık önce gelir. */
const density = () => { const q = save.data.set.quality; return Math.min(devicePixelRatio || 1, [1, 1.5, 2][q], [720, 1000, 1300][q] / view.h); };

async function boot() {
  measure(app); await save.load();
  await Promise.all([manifest.load('./'), ...['700 40px "Grenze Gotisch"', '600 40px Grenze', '500 40px Grenze'].map((f) => document.fonts.load(f, 'Örs İşğ 0').catch(() => []))]);
  const sfx = new Sfx(), music = new Music(() => sfx.context), desktop = new DesktopInput(app); let scene: BattleScene | null = null;
  const touch = new TouchInput(app, () => scene?.player ?? null); touch.el.hidden = true; app.insertBefore(touch.el, document.getElementById('hud'));
  const ui = new Ui(save, sfx, music, touch, desktop);
  scene = new BattleScene({
    desktop, touch, sfx, set: () => save.data.set, onHud: () => ui.refresh(), onEmpty: () => ui.empty(), onWave: (n) => ui.wave(n), onFinish: (w, s) => ui.finish(w, s),
    onReady: () => { ui.attach(scene!); document.getElementById('load')!.hidden = true; },
  }, { ...save.data.team[0] }, save.data.dyes);
  const game = new Phaser.Game({
    type: Phaser.WEBGL, parent: box, width: Math.round(view.w * density()), height: Math.round(view.h * density()), backgroundColor: '#c4cfbd', antialias: true, banner: false, audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER }, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance' }, input: { mouse: false, touch: false, keyboard: false }, scene,
  });
  let last = ''; const fit = () => { measure(app); const w = Math.round(view.w * density()), h = Math.round(view.h * density()), k = `${w}x${h}`; if (k !== last) { last = k; game.scale.resize(w, h); game.canvas.style.width = game.canvas.style.height = '100%'; } };
  addEventListener('resize', fit); game.events.once('ready', fit); app.addEventListener('click', () => requestAnimationFrame(fit)); // grafik ayarı değişmiş olabilir
  addEventListener('pointerdown', () => ui.wake(), { capture: true }); addEventListener('keydown', () => ui.wake(), { capture: true });
  desktop.onPause = () => { ui.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && scene?.state === 'fight') ui.pause(); sfx.sleep(document.hidden); });
  (window as unknown as { __orsBack: () => boolean }).__orsBack = () => ui.back();
  if (import.meta.env.DEV) (window as unknown as { __ors: unknown }).__ors = { scene, ui, game, save };
  // Çevrimdışı oynanabilsin: yalnız kendi adresinde (uygulama ya da gömülü çerçeve değilken).
  if (import.meta.env.PROD && 'serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:' && !('OrsApp' in window)) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
void boot();
