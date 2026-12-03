#!/usr/bin/env python3
"""Подбирает самый крупный размер маски на иконке, при котором линии не ближе M точек к краям и скруглённым углам.
Запуск из корня проекта: python3 tools/fit_icon.py; затем PNG: for s in 180 192 512; do rsvg-convert -w $s -h $s icon.svg -o icon-$s.png; done"""
import subprocess, re, math
from PIL import Image
src=open('app.js').read()
svg=re.search(r"const MASK_SVG = `([\s\S]*?)`;",src).group(1)
inner=re.sub(r"^<svg[^>]*>","",svg); inner=re.sub(r"</svg>\s*$","",inner)
inner=re.sub(r'\s*<path class="ln lid"[^>]*/>','',inner)
style='<style>.ln{fill:none;stroke:#F5EFE6;stroke-width:3.8;stroke-linecap:round;stroke-linejoin:round}.thin{stroke-width:2.2;opacity:.75}.gold{stroke:#D4AF6A}.pupil{fill:#D4AF6A}.dot{fill:#F5EFE6}</style>'
R=116; M=14  # радиус скругления значка и минимальный зазор от линий до края (px из 512)
def svg_for(scale,tx,ty,bg=True):
    rect='<rect width="512" height="512" rx="116" fill="#0C0B0E"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{style}{rect}<g transform="translate({tx:.2f} {ty:.2f}) scale({scale:.4f})">{inner}</g></svg>\n'
def render(s):
    open('/tmp/t.svg','w').write(s); subprocess.run(['rsvg-convert','-w','512','-h','512','/tmp/t.svg','-o','/tmp/t.png'],check=True)
    return Image.open('/tmp/t.png').convert('RGBA')
def ink(scale):
    # рисуем без фона, ищем закрашенные пиксели
    im=render(svg_for(scale,0,0,bg=False).replace('viewBox="0 0 512 512"','viewBox="0 0 512 512" overflow="visible"'))
    return im
# bbox маски в единицах маски: рендер при scale=1 со сдвигом 100
im=render(svg_for(1,100,60,bg=False)); px=im.load()
pts=[(x,y) for y in range(512) for x in range(512) if px[x,y][3]>20]
minx=min(p[0] for p in pts)-100; maxx=max(p[0] for p in pts)-100+1; miny=min(p[1] for p in pts)-60; maxy=max(p[1] for p in pts)-60+1
print("bbox at scale 1:",minx,miny,maxx,maxy)
def ok(scale):
    w=(maxx-minx)*scale; h=(maxy-miny)*scale
    tx=(512-w)/2-minx*scale; ty=(512-h)/2-miny*scale
    im=render(svg_for(scale,tx,ty,bg=False)); px=im.load()
    for y in range(512):
        for x in range(512):
            if px[x,y][3]>20:
                if x<M or y<M or x>511-M or y>511-M: return False,(tx,ty)
                # внутри скруглённого угла, отступив на M
                for cx,cy in ((R,R),(511-R,R),(R,511-R),(511-R,511-R)):
                    inx = (x<R and cx==R) or (x>511-R and cx==511-R)
                    iny = (y<R and cy==R) or (y>511-R and cy==511-R)
                    if inx and iny and math.hypot(x-cx,y-cy)>R-M: return False,(tx,ty)
    return True,(tx,ty)
lo,hi=1.2,1.7
for _ in range(12):
    mid=(lo+hi)/2
    if ok(mid)[0]: lo=mid
    else: hi=mid
good,(tx,ty)=ok(lo)
print("max scale",round(lo,4),"ok",good)
open('icon.svg','w').write(svg_for(lo,tx,ty))
