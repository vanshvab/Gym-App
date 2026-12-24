/* OVERHUMAN — the icons and the splash of both apps, drawn from the same mark
   as public/icon.png (design/app-icon.svg.html). Run by hand when the mark
   changes; needs playwright, as the tests do:   node native/make-assets.js */
const fs = require('fs'), path = require('path');
const FONT = fs.readFileSync(path.join(__dirname, '..', 'public', 'fonts', 'unbounded-latin-800.woff2')).toString('base64');
/* size: the picture's side; mark: the letters' share of the icon's own size; back: the icon's gradient, or nothing. */
const page = (size, mark, back, flat) => '<style>@font-face{font-family:U;src:url(data:font/woff2;base64,' + FONT + ');font-weight:800}body{margin:0;background:transparent}</style>' +
  '<svg width="' + size + '" height="' + size + '" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><defs>' +
  '<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f2d"/><stop offset="1" stop-color="#0f1110"/></linearGradient>' +
  '<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9cccb"/></linearGradient></defs>' +
  (back ? '<rect width="240" height="240" fill="url(#b)"/>' : '') +
  (mark ? '<g transform="translate(120 120) scale(' + mark + ') translate(-120 -120)"><text x="120" y="152" text-anchor="middle" font-family="U" font-weight="800" font-size="96" letter-spacing="-6" fill="' + (flat ? '#fff' : 'url(#f)') + '">OH</text></g>' : '') + '</svg>';
const IOS = path.join(__dirname, 'ios/App/App/Assets.xcassets'), AND = path.join(__dirname, 'android/app/src/main/res/drawable-nodpi');
const OUT = [
  [path.join(IOS, 'AppIcon.appiconset/AppIcon-512@2x.png'), 1024, 1, true],
  [path.join(IOS, 'Splash.imageset/mark.png'), 720, 1, false],
  /* Android cuts an adaptive icon to the middle 66 of 108 dp, a splash icon to the middle two thirds. */
  [path.join(AND, 'icon_back.png'), 432, 0, true],
  [path.join(AND, 'icon_mark.png'), 432, .66, false],
  [path.join(AND, 'icon_mono.png'), 432, .66, false, true],
  [path.join(AND, 'splash_mark.png'), 1152, .66, false],
];
(async () => {
  const { chromium } = require('playwright'), b = await chromium.launch();
  for (const [file, size, mark, back, flat] of OUT) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(page(size, mark, back, flat)); await p.evaluate(() => document.fonts.load('800 96px U').then(() => document.fonts.ready));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: !back }); await p.close();
  }
  await b.close();
})();
