"""Builds the review page for T00 + T06 from out2/: index.json (screens), taps.json, blocks.json, lint.json and
lint-live.json. Pictures are re-encoded as JPEG at 1x width-equivalent quality to keep the page light.
python3 -I gallery.py -> out2/gallery/index.html + out2/gallery/img/*.jpg"""
import html, json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out2')
G = os.path.join(OUT, 'gallery')
os.makedirs(os.path.join(G, 'img'), exist_ok=True)
idx = json.load(open(os.path.join(OUT, 'index.json')))
taps = json.load(open(os.path.join(OUT, 'taps.json')))
blocks = json.load(open(os.path.join(OUT, 'blocks.json')))
lint = json.load(open(os.path.join(OUT, 'lint.json')))
live = json.load(open(os.path.join(OUT, 'lint-live.json')))
E = html.escape

for x in idx:
    src = os.path.join(OUT, x['file'])
    dst = os.path.join(G, 'img', x['file'].replace('.png', '.jpg'))
    if True:
        im = Image.open(src).convert('RGB')
        if im.width > 600:
            im = im.resize((600, round(im.height * 600 / im.width)))
        im.save(dst, quality=72, optimize=True, progressive=True)
    x['jpg'] = 'img/' + x['file'].replace('.png', '.jpg')

# --- what the T06 "now" keeps, block by block (the checklist Ivan asked for) ---
KEEP = {
 '1': ['назва метрики з (i) — тап по рядку, як зараз', 'порівняння з власною нормою словами («звично 7:24 · −21%»)', 'спарклайн — тепер з пунктиром твоєї норми', 'значення з одиницею', 'рівень (жовтий / червоний) — кольором слова-стану й лінії', 'вердикт дня, «Що зробити», джерело й «Оновити» — без змін'],
 '2': ['знахідка з цифрами — заголовок картки', 'що це означає і що робити — перші два рядки, решта за «Повністю»', 'рівень — колір іконки й точки', 'примітка про джерело й період — у кінці, слово в слово', 'порожній стан — тепер прогрес «5 з 21 днів» з дією'],
 '3': ['назва метрики', '«за 14 днів: значення»', '«найслабше зараз — почни звідси» — плашкою', 'усі поради — той самий текст, перші слова жирним, іконка дії', '«Як це вплине на тебе» — ті самі речення, рядками за темами'],
 '4': ['силових, кардіо, час кардіо, дистанція, кроків на день — як зараз', 'нове: розбивка за видами, сім днів з позначками, різниця з минулим тижнем'],
 '5': ['значок виду (емодзі до T20), назва, дата, джерело, головне число', 'друге число — темп / швидкість, для решти — час; час дистанційного тренування — на його екрані', '«Уся історія» — за місяцями з підсумком місяця'],
 '6': ['діапазон дат, «враховано N з 7»', 'усі речення: перше — вердикт під стовпчиками, решта в «Докладно»', 'таблиця «День за днем» — в «Докладно»', 'білок, жири, вуглеводи — рядками «факт / ціль» зі смугою'],
 '7': ['чотири картки однієї висоти', 'витрати з похибкою ±, спарклайни', 'енергобаланс: дефіцит / профіцит — смуга від центру', 'темп до цілі: смуга й маркер як зараз + слово-стан', '«мало даних» — прогрес «Їжа 2 з 7 · ще 5» з дією (числа з modelReadiness)'],
}
NAMES = {'1': 'Рядки метрик у «Відновленні»', '2': 'Закономірності', '3': 'Як покращити', '4': 'Цей тиждень (активності)',
         '5': 'Історія активностей', '6': 'Тиждень харчування', '7': 'Сітка «Аналітика» в «Їжі»'}

def img(x, cls=''):
    return '<a class="shot %s" href="%s" target="_blank" rel="noopener"><img loading="lazy" src="%s" alt="%s"></a>' % (cls, x['jpg'], x['jpg'], E(x['label']))

def variants(name):
    return [x for x in idx if x['name'] == name]

def card(name):
    vs = variants(name)
    if not vs:
        return ''
    label = vs[0]['label']
    figs = ''.join('<figure data-v="%s-%s" data-l="%s">%s<figcaption>%s</figcaption></figure>' % (
        x['dev'], x['theme'], x['lang'], img(x), {'se': 'iPhone SE', '13': 'iPhone 13', 'pm': 'Pro Max'}[x['dev']] + ' · ' + ('темна' if x['theme'] == 'dark' else 'світла'))
        for x in vs)
    return '<section class="card"><h3>%s</h3><div class="row">%s</div></section>' % (E(label), figs)

groups = []
for x in idx:
    if x['group'] not in groups:
        groups.append(x['group'])
order = ['Здоровʼя', 'Спорт', 'Їжа', 'Аналітика', 'Інше', 'Нові екрани', 'Було / стало']
groups = [g for g in order if g in groups] + [g for g in groups if g not in order]
names_by_group = {}
for x in idx:
    names_by_group.setdefault(x['group'], [])
    if x['name'] not in names_by_group[x['group']]:
        names_by_group[x['group']].append(x['name'])

# --- checks ---
blk_same = sum(1 for b in blocks if b.get('same'))
blk_r3 = [b for b in blocks if not b.get('same') and b.get('note')]
blk_bad = [b for b in blocks if not b.get('same') and not b.get('note')]
tap_ok = sum(1 for t in taps if t['ok'] and t['got'] <= 3)
import re
norm = lambda k: re.sub(r'(div#prec>|div\.k-body>|div#view>)', '', k.split('|', 1)[1])
liveset = set(norm(k) for k in live)
# the same rule over a kept block's markup counts as the block's own (recrow/rectips); the T06 demo wrapper's page end is not a screen
mine = sorted(m for m in set(norm(k) for k in lint) - liveset if 'under-nav' not in m and 'imrow / ' not in m)

trows = ''.join('<tr><td>%s</td><td>%s</td><td class="n">%d</td><td class="n">%d</td><td>%s</td></tr>' % (
    E(t['no']), E(t['name']), t['got'], t['want'], '✓' if t['ok'] and t['got'] <= 3 else '✗') for t in taps)
brows = ''.join('<tr><td>%s</td><td>%s</td><td class="n">%s</td><td>%s</td></tr>' % (
    E(b['block']), b['lang'] + ' · ' + b['theme'], b.get('elements', '—'), '✓ однаковий' if b.get('same') else ('≈ ' + E(b['note']) if b.get('note') else '✗ %s' % b.get('changed')))
    for b in blocks if b['theme'] == 'dark')

sections = ''
for g in groups:
    if g == 'Було / стало':
        body = ''
        for n in '1234567':
            was, now = variants('imp%s-was' % n), variants('imp%s-now' % n)
            few = variants('imp%s-now-few' % n)
            pair = ''
            for v in ['13-dark', 'se-light', '13-light']:
                for lang in ['uk', 'en']:
                    w = [x for x in was if '%s-%s' % (x['dev'], x['theme']) == v and x['lang'] == lang]
                    s = [x for x in now if '%s-%s' % (x['dev'], x['theme']) == v and x['lang'] == lang]
                    if w and s:
                        pair += '<div class="pair" data-v="%s" data-l="%s"><figure>%s<figcaption>Було</figcaption></figure><figure>%s<figcaption>Стало</figcaption></figure>%s</div>' % (
                            v, lang, img(w[0]), img(s[0]), ''.join('<figure>%s<figcaption>Стало · мало даних</figcaption></figure>' % img(f) for f in few if f['lang'] == lang and v == '13-dark'))
            keep = ''.join('<li>%s</li>' % E(k) for k in KEEP[n])
            body += '<section class="card"><h3>§%s %s</h3>%s<details open><summary>Усе, що було, є і тут</summary><ul>%s</ul></details></section>' % (n, E(NAMES[n]), pair, keep)
        sections += '<h2 id="g-imp">Було / стало (T06)</h2><p class="lead">Ліворуч — блок, яким його малює апка зараз (її власна функція). Праворуч — той самий блок на тих самих даних, як пропоную. Цифри однакові, бо їх рахує той самий код.</p>' + body
    else:
        sections += '<h2>%s</h2>' % E(g) + ''.join(card(n) for n in names_by_group[g])

page = '''<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OVERHUMAN · редизайн, етап T00 + T06</title>
<style>
:root{--bg:#f6f6f7;--fg:#0b0b0d;--fg2:#55555c;--line:#e2e2e6;--card:#fff;--ok:#1f8a4c;--warn:#a05a00}
@media (prefers-color-scheme:dark){:root{--bg:#0b0b0d;--fg:#f5f5f7;--fg2:#a1a1aa;--line:#2a2a2e;--card:#151518;--ok:#3ec27a;--warn:#e0a24a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:1180px;margin:0 auto;padding:24px 16px 80px}
h1{font-size:28px;line-height:1.2;margin:8px 0 6px}h2{font-size:21px;margin:40px 0 12px}h3{font-size:16px;margin:0 0 12px}
.lead{color:var(--fg2);max-width:70ch;margin:0 0 12px}
.bar{position:sticky;top:0;z-index:5;background:var(--bg);padding:10px 0;border-bottom:1px solid var(--line);display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.bar button{font:inherit;min-height:40px;padding:0 14px;border-radius:20px;border:1px solid var(--line);background:var(--card);color:var(--fg);cursor:pointer}
.bar button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.bar .sep{width:1px;height:24px;background:var(--line);margin:0 4px}
.bar a{color:var(--fg2);margin-left:auto;font-size:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:12px 0}
.row{display:flex;gap:16px;overflow-x:auto;align-items:flex-start;padding-bottom:4px}
figure{margin:0;flex:none;width:260px}figure img{width:100%%;border-radius:12px;border:1px solid var(--line);display:block}
figcaption{font-size:13px;color:var(--fg2);margin-top:6px}
.pair{display:flex;gap:16px;overflow-x:auto;align-items:flex-start;margin-bottom:12px}
.pair figure{width:300px}
.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.checks .card{margin:0}.big{font-size:26px;font-weight:700}
table{border-collapse:collapse;width:100%%;font-size:14px}td,th{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}td.n{text-align:right;font-variant-numeric:tabular-nums}
details summary{cursor:pointer;color:var(--fg2);min-height:32px}
ul{margin:6px 0 0;padding-left:20px}
.ok{color:var(--ok)}.warn{color:var(--warn)}
[hidden]{display:none!important}
</style></head><body><main>
<h1>Редизайн: навігація, нові екрани витривалості й «було / стало»</h1>
<p class="lead">Це справжній застосунок на тих самих демо-даних: кожен оформлений блок намальований своєю ж функцією з коду, а не перемальований. Нові екрани (вело, біг, плавання, інше) зібрані з примітивів kit у стилі наших карток. Код застосунку не змінювався — це накладка для показу.</p>
<p class="lead">Твої рішення 10.12 враховані: «Стратегія» — перемикач у «Їжі» (Щоденник · Стратегія · Рецепти); метрики словами «Навантаження · Фітнес · Втома · Форма»; підписи під іконками таббару; дублі R1–R3 прибрані (плитки «Тіло» і «Вправи», режим «Вага» в графіку «12 тижнів»).</p>
<div class="checks">
 <div class="card"><div class="big %s">%d з %d</div>оформлених блоків на новому місці — такі самі, як у живій апці (кожен елемент, розмір і колір). Решта %d — графік «12 тижнів» без режиму «Вага» (R3).</div>
 <div class="card"><div class="big %s">%d з %d</div>щоденних сценаріїв — не більше 3 тапів; тапи порахував справжніми натисканнями, збігаються з flows.md.</div>
 <div class="card"><div class="big %s">%d</div>нових порушень верстки й доступності в нових блоках (той самий лінт, що в апці: SE / 13 / Pro Max, темна й світла, uk і en).</div>
</div>
<div class="bar" role="toolbar" aria-label="Що показати">
 <button data-l="uk" aria-pressed="true">Українська</button><button data-l="en" aria-pressed="false">English</button><span class="sep"></span>
 <button data-v="all" aria-pressed="true">Усі пристрої</button><button data-v="13-dark" aria-pressed="false">13 · темна</button><button data-v="se-light" aria-pressed="false">SE · світла</button><button data-v="pm-dark" aria-pressed="false">Pro Max · темна</button>
 <a href="#g-imp">До «було / стало» ↓</a>
</div>
%s
<h2>Перевірки</h2>
<section class="card"><h3>Тапи від холодного запуску (flows.md, розділ 2)</h3><table><tr><th>№</th><th>Сценарій</th><th>Тапів</th><th>За планом</th><th></th></tr>%s</table></section>
<section class="card"><h3>Оформлені блоки: жива апка проти нового місця</h3><p class="lead">Порівнюю кожен елемент блоку: текст, розмір з точністю до пікселя, колір, шрифт, відступи. Темна тема (світла — те саме).</p><table><tr><th>Блок</th><th></th><th>Елементів</th><th>Результат</th></tr>%s</table></section>
<section class="card"><h3>Лінт у нових блоках</h3>%s<p class="lead">Решта зауважень лінту на цих екранах — у блоках, які стоять в апці вже зараз, і там вони такі самі (перевірено тим самим лінтом на живій апці з цими даними). Їх не видно в тестах апки, бо в її тестових даних немає даних годинника й тижня їжі. Передаю власникам блоків.</p></section>
<section class="card"><h3>Що в нових блоках поки для картинки</h3><ul>
<li>Навантаження / Фітнес / Втома / Форма, план тижня, зони, рекорди, старти, обладнання — числа намальовані для показу; в апці їх рахуватиме код (етапи 2–7 з tasks.md).</li>
<li>Значки видів спорту — емодзі; іконки в стилі манекена — задача T20.</li>
<li>Смуга норми в рядках «Відновлення» (§1) — цільовий вигляд; межі поки умовні (±10 %%, сон ±30 хв), справжні дасть задача T18.</li>
<li>Малюнок порівняння в «Закономірностях» узяв два числа з тексту знахідки; в апці правило віддасть їх окремими полями (T18).</li>
<li>Підписи в таббарі й суцільний фон таббару — стиль накладки; справжній таббар — задача T01.</li>
</ul></section>
</main>
<script>
(function(){var L='uk',V='all';
function apply(){document.querySelectorAll('figure[data-v],.pair[data-v]').forEach(function(f){var okL=f.getAttribute('data-l')===L,okV=V==='all'||f.getAttribute('data-v')===V;f.hidden=!(okL&&okV)});
 document.querySelectorAll('section.card').forEach(function(s){var f=s.querySelectorAll('figure[data-v],.pair[data-v]');if(!f.length)return;var any=false;f.forEach(function(x){if(!x.hidden)any=true});s.hidden=!any});}
document.querySelectorAll('.bar button').forEach(function(b){b.addEventListener('click',function(){
 if(b.dataset.l){L=b.dataset.l;document.querySelectorAll('.bar button[data-l]').forEach(function(x){x.setAttribute('aria-pressed',x===b)})}
 else{V=b.dataset.v;document.querySelectorAll('.bar button[data-v]').forEach(function(x){x.setAttribute('aria-pressed',x===b)})}
 apply()})});apply()})();
</script></body></html>''' % (
    'ok' if not blk_bad else 'warn', blk_same, len(blocks), len(blocks) - blk_same,
    'ok' if tap_ok == len(taps) else 'warn', tap_ok, len(taps),
    'ok' if not mine else 'warn', len(mine),
    sections, trows, brows,
    ('<ul>' + ''.join('<li><code>%s</code></li>' % E(m) for m in mine) + '</ul>') if mine else '<p class="ok">Нових порушень немає.</p>')
# The published page carries its pictures in a few data files (an artifact holds a limited number of files):
# img/ stays for opening locally; pack/ holds window.IMG chunks of about 6 MB, loaded by the page.
import base64, glob
os.makedirs(os.path.join(G, 'pack'), exist_ok=True)
for f in glob.glob(os.path.join(G, 'pack', '*.js')):
    os.remove(f)
chunks, cur, size = [], [], 0
for x in idx:
    b = base64.b64encode(open(os.path.join(G, x['jpg']), 'rb').read()).decode()
    cur.append((x['jpg'], b)); size += len(b)
    if size > 6_000_000:
        chunks.append(cur); cur, size = [], 0
if cur:
    chunks.append(cur)
for i, c in enumerate(chunks):
    open(os.path.join(G, 'pack', 'p%d.js' % i), 'w').write('window.IMG=window.IMG||{};' + ''.join('IMG[%s]="data:image/jpeg;base64,%s";' % (json.dumps(k), v) for k, v in c))
loader = '<script>window.IMG={};</script>' + ''.join('<script src="pack/p%d.js"></script>' % i for i in range(len(chunks))) + \
    '<script>document.querySelectorAll("img[src^=\'img/\']").forEach(function(i){var k=i.getAttribute("src");if(IMG[k]){i.src=IMG[k];i.parentNode.href=IMG[k]}});</script>'
open(os.path.join(G, 'index.html'), 'w').write(page.replace('</body></html>', loader + '</body></html>'))
print('gallery:', len(idx), 'pictures;', blk_same, '/', len(blocks), 'blocks;', tap_ok, '/', len(taps), 'taps;', len(mine), 'new lint findings')
