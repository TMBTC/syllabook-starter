"""Create a new class from the template.   python3 tools/new_class.py <id> "<CODE>" "<Class name>" [--unit Chapter] [--term "Fall 2027"]
Makes src/<id>/ (template.html, app.js, an empty pack.json) and adds the class to courses.json. Then fill pack.json (see CLAUDE.md)."""
import json, os, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
def opt(name, default):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
unit, term = opt('--unit', 'Chapter'), opt('--term', '')
if len(args) != 3: sys.exit(__doc__)
cid, code, name = args
if not cid.replace('-', '').replace('_', '').isalnum(): sys.exit('id must be letters, digits, - or _')
dst = os.path.join(ROOT, 'src', cid)
if os.path.exists(dst): sys.exit(f'src/{cid} already exists')
os.makedirs(dst)
for f in ('template.html', 'app.js'): shutil.copy(os.path.join(ROOT, 'src/_template', f), os.path.join(dst, f))
pack = {'meta': {'code': code, 'name': name, 'short': name, 'term': term, 'unit': unit, 'key': f'{cid}.v1', 'book': '', 'note': ''},
        'units': {}, 'Q': [], 'F': [], 'TEACH': [], 'lessons': [], 'plan': [], 'exams': {}, 'notes': []}
json.dump(pack, open(os.path.join(dst, 'pack.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
cj = os.path.join(ROOT, 'courses.json'); courses = json.load(open(cj, encoding='utf-8'))
courses.append({'id': cid, 'code': code, 'name': name, 'term': term, 'path': f'courses/{cid}/', 'src': f'src/{cid}', 'key': f'{cid}.v1', 'note': '', 'book': '', 'lessons': 0})
json.dump(courses, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(f'created src/{cid}/ and added it to courses.json. Next: fill src/{cid}/pack.json, then python3 tools/build_site.py')
