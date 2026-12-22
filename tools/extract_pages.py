"""Extract a textbook PDF to one text string per PDF page.   python3 tools/extract_pages.py book.pdf pages.json
Needs pdftotext (poppler). Keep the output OUT of the repo: it is the book's text."""
import json, subprocess, sys
if len(sys.argv) != 3: sys.exit(__doc__)
txt = subprocess.run(['pdftotext', sys.argv[1], '-'], capture_output=True, text=True, check=True).stdout
pages = txt.split('\f')
json.dump(pages, open(sys.argv[2], 'w'))
print(len(pages), 'pages written to', sys.argv[2])
