/* The square logos partners ask for in their forms, drawn from the mark of public/icon.png
   (design/app-icon.svg.html) into docs/partner-logos. Run by hand; needs playwright, as the tests do:
     node scripts/partner-logos.js                                                                  */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const FONT = fs.readFileSync(path.join(ROOT, 'public/fonts/unbounded-latin-800.woff2')).toString('base64');
const SIZES = [102, 120, 144, 300];   // COROS: 144 and 102, for training plans also 120 and 300
const page = size => '<style>@font-face{font-family:U;src:url(data:font/woff2;base64,' + FONT + ');font-weight:800}body{margin:0}svg{display:block}</style>' +
  '<svg width="' + size + '" height="' + size + '" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><defs>' +
  '<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f2d"/><stop offset="1" stop-color="#0f1110"/></linearGradient>' +
  '<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9cccb"/></linearGradient></defs>' +
  '<rect width="240" height="240" fill="url(#b)"/><text x="120" y="152" text-anchor="middle" font-family="U" font-weight="800" font-size="96" letter-spacing="-6" fill="url(#f)">OH</text></svg>';
(async () => {
  const b = await require('playwright').chromium.launch(), out = path.join(ROOT, 'docs/partner-logos'); fs.mkdirSync(out, { recursive: true });
  for (const size of SIZES) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(page(size)); await p.evaluate(() => document.fonts.load('800 96px U').then(() => document.fonts.ready));
    await p.screenshot({ path: path.join(out, 'overhuman-' + size + '.png') }); await p.close();
  }
  await b.close();
})();
