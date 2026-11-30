from xml.sax.saxutils import escape
import pathlib
ROOT=str(pathlib.Path(__file__).resolve().parents[2]/'public/ai')+'/'
COL={'blue':('#eff6ff','#60a5fa'),'green':('#ecfdf5','#20a28c'),'orange':('#fff7ed','#f59e0b'),'violet':('#f5f3ff','#8b5cf6'),'gray':('#f1f5f9','#94a3b8'),'white':('#ffffff','#cbd5e1')}
LINE={'a':'#3b82f6','b':'#20a28c','c':'#d97706','d':'#7c3aed','g':'#64748b'}
class S:
    def __init__(s,rid,w,h,title,desc):
        s.rid,s.w,s.h,s.title,s.desc,s.o=rid,w,h,title,desc,[]
    def rect(s,x,y,w,h,c,dash=False,r=8):
        s.o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" class="{c}"'+(' stroke-dasharray="7 5"' if dash else '')+'/>')
    def text(s,x,y,t,c='s',anchor=None):
        a=f' text-anchor="{anchor}"' if anchor else ''
        s.o.append(f'<text x="{x}" y="{y}" class="{c}"{a}>{escape(t)}</text>')
    def box(s,x,y,w,h,c,title,*subs,r=8):
        s.rect(x,y,w,h,c,r=r)
        n=len(subs); total=22+n*20
        ty=y+(h-total)/2+18
        s.text(x+w/2,ty,title,'t','middle')
        for i,t in enumerate(subs): s.text(x+w/2,ty+23+i*20,t,'s','middle')
    def line(s,d,k,arrow=True,both=False,dash=False):
        m=f' marker-end="url(#{s.rid}-{k})"' if arrow else ''
        if both: m+=f' marker-start="url(#{s.rid}-{k})"'
        ds=' stroke-dasharray="8 6"' if dash else ''
        s.o.append(f'<path d="{d}" fill="none" stroke="{LINE[k]}" stroke-width="2.5"{ds}{m}/>')
    def save(s,path):
        r='#'+s.rid
        css=[f"{r} text {{ font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; fill: #172b3a; }}",
             f"{r} .h {{ font-size: 26px; font-weight: 700; }}",f"{r} .t {{ font-size: 18px; font-weight: 600; }}",f"{r} .s {{ font-size: 15px; fill: #475569; }}"]
        css+=[f"{r} .{k} {{ fill: {f}; stroke: {st}; stroke-width: 2; }}" for k,(f,st) in COL.items()]
        mk=''.join(f'<marker id="{s.rid}-{k}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto-start-reverse"><path d="M0 0L8 4L0 8Z" fill="{c}"/></marker>' for k,c in LINE.items())
        out=f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}" role="img" aria-labelledby="{s.rid}-title {s.rid}-desc" id="{s.rid}">
<title id="{s.rid}-title">{escape(s.title)}</title>
<desc id="{s.rid}-desc">{escape(s.desc)}</desc>
<defs><style>
'''+'\n'.join(css)+f'''
</style>{mk}</defs>
<rect width="{s.w}" height="{s.h}" fill="#f8fafc"/>
'''+'\n'.join(s.o)+'\n</svg>\n'
        open(ROOT+path,'w').write(out)
