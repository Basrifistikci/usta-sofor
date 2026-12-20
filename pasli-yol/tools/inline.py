#!/usr/bin/env python3
"""web/index.html + js/*.js + three.min.js -> tek dosya (Android assets/index.html)"""
import re, sys, os
web, out = sys.argv[1], sys.argv[2]
html = open(os.path.join(web, 'index.html'), encoding='utf-8').read()
def sub(m):
    src = m.group(1)
    path = os.path.join(web, 'three.min.js') if 'three' in src and src.startswith('http') else os.path.join(web, src)
    js = open(path, encoding='utf-8').read().replace('</script', '<\\/script')
    return '<script>\n' + js + '\n</script>'
html = re.sub(r'<script src="([^"]+)"></script>', sub, html)
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print('yazildi', out, len(html) // 1024, 'KB')
