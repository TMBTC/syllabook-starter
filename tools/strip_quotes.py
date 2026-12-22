"""Remove book quotes before committing.   python3 tools/strip_quotes.py src/<id>/pack.json
Blanks every "ex" and "bx" field (the short quotes used only for verification). Page numbers stay."""
import json, sys
if len(sys.argv) != 2: sys.exit(__doc__)
def strip(o):
    if isinstance(o, dict): return {k: ('' if k in ('ex', 'bx') else strip(v)) for k, v in o.items()}
    if isinstance(o, list): return [strip(v) for v in o]
    return o
d = json.load(open(sys.argv[1], encoding='utf-8'))
json.dump(strip(d), open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False)
print('stripped quotes from', sys.argv[1])
