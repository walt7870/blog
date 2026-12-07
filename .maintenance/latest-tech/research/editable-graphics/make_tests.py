from PIL import Image, ImageDraw, ImageFont
import sys, os
out=sys.argv[1]
W=1024
# 1. scene with occlusion
im=Image.new("RGB",(W,W),(173,216,240)); d=ImageDraw.Draw(im)
d.ellipse((620,140,860,380),fill=(250,200,40))          # sun, center (740,260) r=120
d.polygon([(380,700),(700,250),(1020,700)],fill=(90,120,150))   # mountain covers lower-left of sun
d.rectangle((0,700,W,W),fill=(110,170,80))              # ground
d.rectangle((150,520,450,800),fill=(230,210,180))       # house body
d.polygon([(120,530),(300,380),(480,530)],fill=(180,60,50))  # roof
d.rectangle((260,660,340,800),fill=(110,70,40))         # door
d.rectangle((180,580,240,640),fill=(140,200,230)); d.rectangle((360,580,420,640),fill=(140,200,230))
d.rectangle((560,640,590,820),fill=(100,70,40))         # trunk
d.ellipse((480,500,670,690),fill=(50,130,60))            # tree crown overlaps trunk
im.save(os.path.join(out,"scene.png"))
# 2. bar chart with CJK text
im=Image.new("RGB",(W,768),"white"); d=ImageDraw.Draw(im)
f=ImageFont.truetype("/System/Library/Fonts/Hiragino Sans GB.ttc",40); fs=ImageFont.truetype("/System/Library/Fonts/Hiragino Sans GB.ttc",28)
d.text((W//2,50),"2026 季度营收 (万元)",font=f,fill="black",anchor="mm")
d.line((120,650,960,650),fill="black",width=3); d.line((120,650,120,120),fill="black",width=3)
vals=[320,450,280,510]; cols=[(66,133,244),(219,68,55),(244,180,0),(15,157,88)]
for i,(v,c) in enumerate(zip(vals,cols)):
    x=180+i*200; d.rectangle((x,650-v,x+120,650),fill=c)
    d.text((x+60,640-v),str(v),font=fs,fill="black",anchor="mb"); d.text((x+60,690),f"Q{i+1}",font=fs,fill="black",anchor="mm")
im.save(os.path.join(out,"chart.png"))
