#!/usr/bin/env python3
"""Install the scoped Caged In stylesheet into a COPY of the production release."""
from pathlib import Path
import re
import sys

root=Path(sys.argv[1]).resolve()
public=root/'public'
css=root/'caged-in-visual-standard.css'
assert css.is_file(), 'Missing Caged In stylesheet'
link='<link rel="stylesheet" href="/caged-in-visual-standard.css?v=1">'
updates={}
for filename,scope in [('index.html',None),('game-mode-preview.html','picker'),('caged-in-rules.html','rules')]:
    path=public/filename
    text=path.read_bytes()
    if b'caged-in-visual-standard.css' in text:
        raise SystemExit(f'Already installed: {filename}')
    if scope:
        text,count=re.subn(rb'(<html\b)([^>]*>)',lambda m:m[1]+b' data-cc-caged-ui="'+scope.encode()+b'"'+m[2],text,count=1,flags=re.I)
        if count!=1: raise SystemExit(f'Missing html anchor: {filename}')
    text,count=re.subn(rb'</head\s*>',lambda m:link.encode()+b'\n'+m[0],text,flags=re.I)
    if count!=1: raise SystemExit(f'Unexpected head anchor: {filename}')
    updates[path]=text
for path,content in updates.items():path.write_bytes(content)
(public/css.name).write_bytes(css.read_bytes())
print('Caged In visual standard added to board, picker and rules; no game or server scripts changed.')
