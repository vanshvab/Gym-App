"""Program tables out of a PDF, cell by cell — no model, no guessing.

A training program in a PDF is a run of tables: one per week and day, with a header row that names its columns
("Exercise", "Warm-up Sets", "Reps", "Early Set RPE" …). This reads every table on every page with pdfplumber, finds the
header by the word "Exercise", maps the columns by what the header calls them, and writes plain rows:

    {block, week, day, cells: {exercise, technique, warm, sets, reps, effort, effort_early, effort_last, rest,
                               alt1, alt2, note}, page}

Nothing is interpreted here — "~8-9", "10-12", "~2-3 min" stay as written; domain code (format.js) reads them. A cell
the header does not name is kept under its own header text, so nothing on the page is dropped silently.

    python3 -I read-pdf.py program.pdf out.json
"""
import sys, json, re
import pdfplumber

COLS = [  # header text (lower-cased, spaces collapsed) -> field; first match wins, most specific first
    (r'last-?\s*set intensity|^technique|intensity technique', 'technique'),
    (r'warm-?\s*up', 'warm'),
    (r'working sets|^sets$', 'sets'),
    (r'^reps', 'reps'),
    (r'early', 'effort_early'),
    (r'last set rpe|last-set rpe', 'effort_last'),
    (r'^rpe|rpe$|rir', 'effort'),
    (r'^rest', 'rest'),
    (r'option 1', 'alt1'),
    (r'option 2', 'alt2'),
    (r'^notes?$', 'note'),
    (r'^exercise', 'exercise'),
    (r'^load$|tracking|^set \d|^lsrpe|^week \d', None),      # the athlete's own log columns: empty on paper
]
clean = lambda c: re.sub(r'\s+', ' ', (c or '').replace('\n', ' ')).strip()

def field(h):
    h = clean(h).lower()
    for pat, f in COLS:
        if re.search(pat, h):
            return f
    return ('?' + h) if h else None

def upright(s):
    """Day labels are printed sideways and come out reversed ("1# reppU"). A label reads right when it starts with
    a capital or a known word; otherwise turn it round."""
    s = clean(s)
    if not s: return s
    r = s[::-1]
    known = r'(?i)\b(upper|lower|push|pull|legs?|full|body|arms?|day|rest|torso|chest|back|shoulders?|weak)\b'
    return r if (re.search(known, r) and not re.search(known, s)) else s

def title(s):
    s = clean(s)
    return ' '.join(w if w.startswith('#') else w[:1].upper() + w[1:].lower() for w in s.split(' '))

BLOCK = re.compile(r'(?i)^\s*(block|phase)\s*\d')
DELOAD = re.compile(r'(?i)deload')
REST = re.compile(r'(?i)rest day')

def read(path):
    """rows: program rows. rests: rest-day markers in their place in the week. choices: "pick one" tables.
    other: rows of tables that are not a program (kept, so the caller can say what was left out)."""
    rows, rests, choices, other = [], [], [], []
    block, week, day, cols, kind = None, None, None, None, None
    grid, repaired = None, []      # the column lines of the last table whose header read cleanly
    pending, notes = None, {}       # a line printed over a week's table says what that week is; it belongs to that week only
    with pdfplumber.open(path) as pdf:
        npages = len(pdf.pages)
        for pi, page in enumerate(pdf.pages):
            tables = []
            for t in page.find_tables():
                tb = t.extract()
                xs = sorted(set(round(c[0], 1) for c in t.cells) | set(round(c[2], 1) for c in t.cells))
                head = next((r for r in tb if any(clean(c).lower().startswith('exercise') for c in r)), None)
                fs = [field(c) for c in head] if head is not None else []
                broken = ('reps' in fs or 'sets' in fs) and any(str(f).startswith('?') for f in fs)   # a program table with a header cell we cannot name
                if broken and grid and len(grid) == len(xs):
                    # the page drew a column line through the text: read the same table on the last good grid
                    fixed = page.crop(t.bbox).extract_table({'vertical_strategy': 'explicit', 'explicit_vertical_lines': grid,
                                                             'horizontal_strategy': 'lines'})
                    if fixed and not any(str(field(c)).startswith('?') for r in fixed for c in r if clean(c).lower().startswith('exercise') or False):
                        if len(fixed) == len(tb):     # a title across the table was one cell and stays one cell
                            fixed = [o if len([c for c in o if clean(c)]) == 1 else f for o, f in zip(tb, fixed)]
                        tb = fixed; repaired.append(pi + 1)
                elif head is not None and not broken:
                    grid = xs
                tables.append(tb)
            if not any(any(clean(c).lower().startswith('exercise') for c in r) for tb in tables for r in tb):
                # a page with no program table: a phase or block title page names what follows
                for line in (page.extract_text() or '').split('\n')[:6]:
                    if BLOCK.match(line) and len(line) < 60: block, week = clean(line), None
            for tb in tables:
                for raw in tb:
                    cells = [clean(c) for c in raw]
                    filled = [c for c in cells if c]
                    if not filled: continue
                    if len(filled) == 1 and len(cells) > 4:            # one cell across the table
                        t = filled[0]
                        if REST.search(t): rests.append({'block': block, 'week': week, 'after': day, 'text': t, 'page': pi + 1})
                        elif BLOCK.match(t): block = t
                        else: pending = t                                # says what the week under it is
                        continue
                    if any(c.lower().startswith('exercise') for c in cells):     # the header row
                        new = [field(c) for c in cells]
                        if cols and len(cols) == len(new):               # a header the PDF printed broken: keep what we knew
                            new = [cols[i] if (f and str(f).startswith('?') and cols[i] and not str(cols[i]).startswith('?')) else f for i, f in enumerate(new)]
                        cols = new
                        kind = 'choice' if any(str(f).startswith('?weak') for f in cols) else ('program' if 'reps' in cols or 'sets' in cols else 'other')
                        m = re.match(r'(?i)week\s*(\d+)', cells[0])
                        if m: week = int(m.group(1))
                        if pending: notes[(block, week)] = pending; pending = None
                        continue
                    if cols is None: continue
                    if all(re.match(r'(?i)^set \d|^$', c) for c in cells): continue   # the "SET 1 SET 2" sub-header
                    rec = {}
                    for i, c in enumerate(cells):
                        f = cols[i] if i < len(cols) else None
                        if f and c: rec[f] = (rec[f] + ' ' + c) if f in rec else c
                    if kind == 'choice':
                        choices.append({'cells': [c for c in cells if c], 'page': pi + 1}); continue
                    if kind != 'program':
                        other.append({'cells': [c for c in cells if c], 'page': pi + 1}); continue
                    if cells[0] and cols[0] != 'exercise': day = title(upright(cells[0]))
                    if not rec.get('exercise'): continue
                    rows.append({'block': block, 'week': week, 'day': day, 'weekNote': notes.get((block, week)), 'cells': rec, 'page': pi + 1})
    for r in rows: r['weekNote'] = notes.get((r['block'], r['week']))     # the note may be printed over a later day of the week
    return {'pages': npages, 'repaired': repaired, 'rows': rows, 'rests': rests, 'choices': choices, 'other': other}

if __name__ == '__main__':
    out = read(sys.argv[1])
    json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
    print(sys.argv[1].split('/')[-1], '· pages', out['pages'], '· rows', len(out['rows']), '· rest marks', len(out['rests']), '· choice rows', len(out['choices']), '· other', len(out['other']), '· tables repaired on pages', out['repaired'])
