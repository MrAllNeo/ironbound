import { build } from 'esbuild'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (p) => fs.readFileSync(p, 'utf8'),
  inline = (mime, p) => 'data:' + mime + ';base64,' + fs.readFileSync(p).toString('base64')
const asset = (mime, p) => inline(mime, 'assets/' + p)
const images = [
  'hall',
  'a0',
  'a1',
  'a2',
  'a3',
  'a4',
  'rig',
  'view',
  'rock',
  'pine',
  'flag',
  'tower',
].map((k) => asset('image/webp', k + '.webp'))
const music = [1, 2, 3, 4, 5].map((i) => asset('audio/mpeg', 'm' + i + '.mp3'))
const bundled = await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
})
let css =
  '@font-face{font-family:King;src:url(' + asset('font/ttf', 'Cinzel.ttf') + ');font-weight:700}'
for (const l of ['latin', 'latin-ext'])
  css +=
    '@font-face{font-family:UI;src:url(' +
    inline(
      'font/woff2',
      '../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-' +
        l +
        '-wght-normal.woff2'
    ) +
    ');font-weight:100 900;' +
    (l === 'latin-ext' ? 'unicode-range:U+0100-024F;' : '') +
    '}'
const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"><title>Ironbound • Kül Yemini</title><style>${css + read('style.css')}</style></head><body><div id="root"><div id="art"></div><canvas id="scene" width="1280" height="720"></canvas><main id="ui"></main><div id="note"></div></div><script>const ASSETS=${JSON.stringify({ images, music, probes: fs.readFileSync('assets/sky.rgbe').toString('base64') })};${bundled.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script><!-- ${['Cinzel', 'Jakarta'].map((n) => read('assets/' + n + '-OFL.txt')).join('\n')} --></body></html>`
fs.writeFileSync('../index.html', html)
console.log('Ironbound •', Buffer.byteLength(html), 'bytes')
