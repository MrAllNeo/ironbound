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
import { Ui } from './ui/Ui';
import { loadPrefs } from './storage/save';
import { measure, view } from './ui/viewport';

const app = document.getElementById('app')!, box = document.getElementById('game')!;
/** Zayıf telefonda gereksiz piksel çizmemek için üst sınır. */
const weak = (navigator.hardwareConcurrency || 4) <= 4, density = () => Math.min(devicePixelRatio || 1, weak ? 1.5 : 2, 1300 / view.h);

async function boot() {
  measure(app);
  const prefs = loadPrefs(), sfx = new Sfx(); sfx.setMuted(prefs.muted);
  await Promise.all([manifest.load('./'), ...['700 40px "Grenze Gotisch"', '600 40px Grenze', '500 40px Grenze'].map((f) => document.fonts.load(f, 'Örs İşğ 0').catch(() => []))]);
  const desktop = new DesktopInput(app); let scene: BattleScene | null = null;
  const touch = new TouchInput(app, () => scene?.player ?? null); touch.el.hidden = true; app.insertBefore(touch.el, document.getElementById('hud'));
  const ui = new Ui(prefs, sfx, touch);
  scene = new BattleScene({
    desktop, touch, sfx, quality: weak ? 0.8 : 1, onHud: () => ui.refresh(), onFinish: (w, s) => ui.finish(w, s),
    onReady: () => { ui.attach(scene!); document.getElementById('load')!.remove(); },
  }, { player: { ...prefs.player }, rival: ui.rivalGear });
  const game = new Phaser.Game({
    type: Phaser.WEBGL, parent: box, width: Math.round(view.w * density()), height: Math.round(view.h * density()), backgroundColor: '#c4cfbd', antialias: true, banner: false, audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER }, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance' }, input: { mouse: false, touch: false, keyboard: false }, scene,
  });
  const fit = () => { measure(app); game.scale.resize(Math.round(view.w * density()), Math.round(view.h * density())); game.canvas.style.width = game.canvas.style.height = '100%'; };
  addEventListener('resize', fit); game.events.once('ready', fit);
  addEventListener('pointerdown', () => sfx.unlock(), { capture: true });
  desktop.onPause = () => ui.pause();
  document.addEventListener('visibilitychange', () => { if (document.hidden && scene?.state === 'fight') ui.pause(); });
  if (import.meta.env.DEV) (window as unknown as { __ors: unknown }).__ors = { scene, ui, game };
}
void boot();
