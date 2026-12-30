import { build } from 'esbuild'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const data = (mime, p) => `data:${mime};base64,` + fs.readFileSync(p).toString('base64')
const images = ['hall', 'a0', 'a1', 'a2', 'a3', 'a4', 'rig', 'forge'].map((k) => data('image/webp', `assets/${k}.webp`))
const music = [1, 2, 3, 4, 5].map((i) => data('audio/mpeg', `assets/m${i}.mp3`))
const js = await build({ entryPoints: ['./main.js'], absWorkingDir: process.cwd(), bundle: true, format: 'iife', target: 'es2020', minify: true, write: false })
let css = `@font-face{font-family:King;src:url(${data('font/ttf', 'assets/Cinzel.ttf')});font-weight:700}`
for (const l of ['latin', 'latin-ext'])
  css += `@font-face{font-family:UI;src:url(${data('font/woff2', `../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-${l}-wght-normal.woff2`)});font-weight:100 900;${l === 'latin-ext' ? 'unicode-range:U+0100-024F;' : ''}}`
css += fs.readFileSync('style.css', 'utf8')
const legal = ['Cinzel', 'Jakarta'].map((n) => fs.readFileSync(`assets/${n}-OFL.txt`, 'utf8')).join('\n')
fs.writeFileSync(
  '../index.html',
  `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Kül Arenası</title><style>${css}</style></head><body><div id="root"><div id="art" style="background-image:url(${images[0]})"></div><canvas id="scene"></canvas><main id="ui"></main><div id="note" role="status"></div></div><script>const ASSETS=${JSON.stringify({ images, music })};${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script><!-- ${legal} --></body></html>`
)
console.log('index.html', (fs.statSync('../index.html').size / 1e6).toFixed(1), 'MB')
