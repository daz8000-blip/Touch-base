"""Builds index.html and worker.js from the .src files by embedding the letterhead pictures.
Run:  python3 build.py
Then deploy index.html (Cloudflare Pages) and worker.js (Cloudflare Worker).
"""
import base64

def b64(path):
    return base64.b64encode(open(path, 'rb').read()).decode()

hdr, ftr = b64('assets/hdr.jpg'), b64('assets/ftr.jpg')

page = open('index.src.html', encoding='utf-8').read()
open('index.html', 'w', encoding='utf-8').write(page.replace('__HDR__', hdr).replace('__FTR__', ftr))

def chunks(b):
    # split into short lines: the Cloudflare dashboard editor copes better with them
    return '\n'.join('  "%s",' % b[i:i + 100] for i in range(0, len(b), 100)).rstrip(',')

worker = open('worker.src.js', encoding='utf-8').read()
open('worker.js', 'w', encoding='utf-8').write(worker.replace('__HDR__', chunks(hdr)).replace('__FTR__', chunks(ftr)))
print('built index.html and worker.js')
