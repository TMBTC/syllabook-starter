"""Check that every cited quote really appears on its cited page.
   python3 tools/verify_quotes.py pages.json content.json --offset N
Walks content.json; any object with "pg" (printed page) and a non-empty "ex" (short quote) is checked against
pages[pg + N - 1], where N = (PDF page number) - (printed page number), found by comparing a few pages.
Short single-line quotes work best; two-column books interleave lines. Exit code 1 if any quote is not found."""
import json, re, sys
def norm(s):
    s = re.sub(r"[\u2018\u2019\u201c\u201d'\"`]", "", s.lower()); s = re.sub(r"[\u2010-\u2015\-]", " ", s)
    s = re.sub(r"[^a-z0-9%.()+,:;?<>=/\u00b0 \n]", " ", s); return re.sub(r"\s+", " ", s).strip()
def found(page, ex):
    return norm(ex) in norm(page.replace('-\n', '')) or norm(ex) in norm(page.replace('-\n', '-'))
args = sys.argv[1:]
if '--offset' not in args or len(args) != 4: sys.exit(__doc__)
off = int(args[args.index('--offset') + 1]); args = [a for a in args if a not in ('--offset', str(off))]
pages = json.load(open(args[0])); data = json.load(open(args[1], encoding='utf-8'))
checked, bad = 0, []
def walk(o):
    global checked
    if isinstance(o, dict):
        if o.get('pg') and o.get('ex'):
            checked += 1
            i = int(o['pg']) + off - 1
            if i < 0 or i >= len(pages) or not found(pages[i], o['ex']): bad.append((o['pg'], o['ex']))
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(data)
print(f'checked {checked} quotes: {checked - len(bad)} found, {len(bad)} NOT found')
for pg, ex in bad: print('  NOT FOUND on page', pg, ':', ex)
sys.exit(1 if bad else 0)
