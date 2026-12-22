"""Syllabook: build the static site from the classes listed in courses.json. Run from the repo root:  python3 tools/build_site.py

For each class in courses.json (it needs a "src" folder such as src/bio101 holding template.html, app.js, pack.json) this writes
courses/<id>/index.html, then the launcher index.html and sw.js (the offline cache). GitHub Pages serves the repo root.
Textbook text is never shipped: packs carry page numbers only.
"""
import json, os, re, time, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
BUILD = time.strftime('%Y%m%d-%H%M%S')
PWA_HEAD = '''<meta name="theme-color" content="#0a6c8f">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Syllabook">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="apple-touch-icon" href="../../icons/icon-180.png">
<link rel="icon" href="../../icons/icon-192.png">
<link rel="manifest" href="../../manifest.webmanifest">
<link rel="stylesheet" href="../../fonts/fonts.css">'''
TOPBAR_CSS = '''#topbar{max-width:520px;margin:0 auto 10px;display:flex;justify-content:space-between;align-items:center}
#topbar a{color:var(--accent);font-weight:600;text-decoration:none;padding:8px 0;min-height:40px;display:inline-flex;align-items:center}
#topbar span{font-family:var(--mono);font-size:12px;color:var(--muted)}
'''
SW_REG = "<script>if('serviceWorker' in navigator){navigator.serviceWorker.register('../../sw.js').catch(function(){});}</script>"

def build_course(cid, src, label):
    pack = json.load(open(f'{src}/pack.json', encoding='utf-8'))
    html = open(f'{src}/template.html', encoding='utf-8').read()
    js = open(f'{src}/app.js', encoding='utf-8').read()
    assert js.count("'use strict';") == 1, 'app.js must contain exactly one \'use strict\';'
    js = js.replace("'use strict';", "'use strict';\n" + open('src/shared/lesson.js', encoding='utf-8').read(), 1)   # shared lesson system
    css = open('src/shared/lesson.css', encoding='utf-8').read()
    blob = json.dumps(pack, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    html = html.replace('/*DATA*/', blob).replace('/*APP*/', js)
    html = re.sub(r'<link rel="preconnect"[^>]*>\n?', '', html)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>\n?', '', html)
    html = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', html)
    assert 'googleapis' not in html and 'gstatic' not in html
    html = re.sub(r'<title>[^<]*</title>', '<title>' + (pack.get('meta', {}).get('name') or label) + '</title>', html, count=1)
    html = html.replace('<style>', PWA_HEAD + '\n<style>', 1).replace('</style>', TOPBAR_CSS + css + '</style>', 1)
    html = html.replace('<main id="app"', f'<div id="topbar"><a href="../../">\u2039 Syllabook</a><span>{label}</span></div>\n<main id="app"', 1)
    html = html.replace('</body>', SW_REG + '\n</body>', 1)
    os.makedirs(f'courses/{cid}', exist_ok=True)
    open(f'courses/{cid}/index.html', 'w', encoding='utf-8').write(html)
    return len(html.encode()), len(pack.get('lessons', []))

courses = json.load(open('courses.json', encoding='utf-8'))
sizes = {}
for c in courses:
    size, nles = build_course(c['id'], c['src'], c.get('code') or c['id'])
    c['lessons'] = nles; sizes[c['id']] = size
json.dump(courses, open('courses.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open('index.html', 'w', encoding='utf-8').write(open('src/launcher.html', encoding='utf-8').read().replace('__BUILD__', BUILD))

skip_dirs = {'src', 'tools', '.git', '.github', 'node_modules', 'reference'}
files = []
for dp, dn, fn in os.walk('.'):
    dn[:] = [d for d in dn if d not in skip_dirs]
    for f in fn:
        p = os.path.relpath(os.path.join(dp, f), '.').replace(os.sep, '/')
        if p in ('sw.js', 'README.md', 'CLAUDE.md', '.nojekyll') or p.startswith('.'): continue
        files.append(p)
files = sorted(files) + ['./'] + [f"courses/{c['id']}/" for c in courses]
version = hashlib.sha1((BUILD + ''.join(files)).encode()).hexdigest()[:8]
open('sw.js', 'w', encoding='utf-8').write(f'''// Offline cache for Syllabook. Built by tools/build_site.py. Build {BUILD}.
const V = 'sb-{version}';
const CORE = {json.dumps(files)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sb-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
// Cache first so it opens instantly offline; refresh the cache in the background so updates arrive on the next open.
self.addEventListener('fetch', e => {{
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {{
    const hit = await c.match(r, {{ignoreSearch: true}});
    const net = fetch(r).then(res => {{ if (res && res.ok) c.put(r, res.clone()); return res; }}).catch(() => null);
    e.waitUntil(net);
    return hit || (await net) || (r.mode === 'navigate' ? await c.match('./') : Response.error());
  }}));
}});
''')
open('.nojekyll', 'w').write('')
print('build', BUILD, '| classes:', len(courses), '| files cached:', len(files), '| sizes:', sizes)
