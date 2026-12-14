from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
import math

ROOT=Path(__file__).parent
S=2; W=640; N=96; FPS=24
CREAM='#FFF9F1'; MAROON='#7A1F2B'; RUST='#FFA682'; INK='#49302C'
def font(n,bold=False):
    return ImageFont.truetype('C:/Windows/Fonts/'+('arialbd.ttf' if bold else 'arial.ttf'),n*S)
def canvas(): return Image.new('RGBA',(W*S,W*S))
def rr(im,box,fill,r=12,outline=None,width=1):
    ImageDraw.Draw(im).rounded_rectangle(tuple(int(x*S) for x in box),radius=r*S,fill=fill,outline=outline,width=width*S)
def line(im,pts,fill,width=3): ImageDraw.Draw(im).line([(int(x*S),int(y*S)) for x,y in pts],fill=fill,width=width*S,joint='curve')
def ellipse(im,box,fill,outline=None,width=1): ImageDraw.Draw(im).ellipse(tuple(int(x*S) for x in box),fill=fill,outline=outline,width=width*S)
def text(im,xy,txt,size=18,fill=INK,bold=False): ImageDraw.Draw(im).text((int(xy[0]*S),int(xy[1]*S)),txt,font=font(size,bold),fill=fill)
def shadow(obj,blur=10,offset=(0,12)):
    sh=Image.new('RGBA',obj.size,(36,13,15,0)); sh.putalpha(obj.getchannel('A').point(lambda a:int(a*.23)).filter(ImageFilter.GaussianBlur(blur*S)))
    out=canvas();out.alpha_composite(sh,(offset[0]*S,offset[1]*S));out.alpha_composite(obj);return out
def ease(x): x=max(0,min(1,x));return x*x*(3-2*x)
def phase(t):
    if t<.3:return ease(t/.3)
    if t<.78:return 1
    return 1-ease((t-.78)/.22)
def report(t):
    im=canvas(); p=phase(t); top=128; bottom=220+280*p
    rr(im,(167,top,466,bottom),CREAM,7, '#D5BFA9',2)
    line(im,[(181,top+4),(451,top+4)],'#FFFFFF',3)
    content=canvas();text(content,(194,165),'WEEKLY REPORT',19,MAROON,True)
    text(content,(194,196),'Your business, at a glance',12,'#806C61')
    for i,w in enumerate([203,174]):rr(content,(194,229+i*14,194+w,233+i*14),'#DECEC0',2)
    line(content,[(197,393),(197,280)],'#D6C2AE',2);line(content,[(197,393),(432,393)],'#D6C2AE',2)
    for i,h in enumerate([44,67,85,114]):
        grow=ease((p-.25-i*.08)/.4);x=216+i*53
        rr(content,(x,393-h*grow,x+30,393),MAROON if i<3 else RUST,4)
    if p>.8:
        text(content,(197,434),'READY TO REVIEW',14,MAROON,True)
        ellipse(content,(407,431,434,458),MAROON);line(content,[(414,444),(420,450),(429,439)],CREAM,3)
    mask=Image.new('L',im.size);ImageDraw.Draw(mask).rectangle((0,top*S,W*S,int((bottom-15)*S)),fill=255)
    content.putalpha(Image.composite(content.getchannel('A'),Image.new('L',im.size),mask));im.alpha_composite(content)
    # Paper roll: curved ivory edge with warm dimensional shading.
    for j in range(28):
        c=int(215+35*math.sin(math.pi*j/28));line(im,[(163,bottom-14+j),(470,bottom-14+j)],(c,min(249,c+5),min(241,c+1),255),2)
    ellipse(im,(153,bottom-14,178,bottom+14),'#D5BBA2');ellipse(im,(157,bottom-10,172,bottom+10),CREAM)
    ellipse(im,(458,bottom-14,482,bottom+14),'#E5D1BC');ellipse(im,(464,bottom-8,476,bottom+8),'#B59679')
    return shadow(im.rotate(-7,resample=Image.Resampling.BICUBIC,center=(320*S,320*S)))
def research(t):
    im=canvas()
    for x,y in [(151,165),(142,153),(130,140)]:rr(im,(x,y,x+300,y+346),'#E4D3C0' if x!=130 else CREAM,8,'#CBB49B',2)
    text(im,(159,168),'RESEARCH NOTES',18,MAROON,True)
    for row in range(10):
        y=218+row*23;length=[208,174,225,191][row%4]
        if row==4:rr(im,(153,y-5,386,y+12),RUST,3)
        rr(im,(159,y,159+length,y+5),'#8C776C' if row==4 else '#D1BFAF',2)
    # Brass magnifier moves in an elliptical scanning path.
    a=2*math.pi*t; cx=327+47*math.cos(a);cy=303+32*math.sin(a)
    line(im,[(cx+59,cy+59),(cx+127,cy+140)],'#4A251F',26)
    line(im,[(cx+59,cy+59),(cx+127,cy+140)],'#AB7948',19)
    line(im,[(cx+65,cy+62),(cx+130,cy+137)],'#E4BC82',4)
    ellipse(im,(cx-85,cy-85,cx+85,cy+85),'#765032')
    ellipse(im,(cx-81,cy-83,cx+81,cy+79),'#E7C28B')
    ellipse(im,(cx-74,cy-74,cx+74,cy+74),'#A57A49')
    ellipse(im,(cx-65,cy-65,cx+65,cy+65),'#FFF5E7')
    for j in range(4): rr(im,(cx-46,cy-30+j*19,cx+45-(j%2)*17,cy-23+j*19),RUST if j==2 else '#BBA18C',3)
    arc=ImageDraw.Draw(im);arc.arc(tuple(int(z*S) for z in (cx-78,cy-80,cx+78,cy+76)),195,290,fill='#FFF1D2',width=4*S)
    line(im,[(cx-39,cy-48),(cx-53,cy-26)],'#FFFFFF',5)
    return shadow(im)
def contact(im,x,y,checked=False):
    rr(im,(x,y,x+142,y+174),CREAM,12,'#D5B99B',2)
    ellipse(im,(x+47,y+25,x+95,y+73),'#DBC7B4')
    ellipse(im,(x+58,y+33,x+84,y+59),MAROON)
    rr(im,(x+48,y+60,x+94,y+79),MAROON,11)
    rr(im,(x+25,y+99,x+117,y+105),'#B69B86',3)
    rr(im,(x+37,y+115,x+105,y+119),'#DFCEBF',2)
    if checked:
        ellipse(im,(x+106,y-12,x+151,y+33),MAROON,'#FFE2BB',2)
        line(im,[(x+117,y+9),(x+126,y+18),(x+141,y-1)],CREAM,4)
def tray(t):
    im=canvas();p=phase(t)
    # Upright brass sorting tray with cards dropping into individual slots.
    rr(im,(123,317,514,472),'#87603D',22,'#E1BB81',3)
    rr(im,(139,332,496,401),'#3D241F',9)
    for i in range(3):
        q=ease((p-i*.18)/.55); x=133+i*104;y=115+q*(205+i*8)
        layer=canvas();contact(layer,x,y,False)
        ImageDraw.Draw(layer).rectangle((0,486*S,W*S,W*S),fill=(0,0,0,0))
        im.alpha_composite(layer)
    # Front wall masks bottoms of inserted cards.
    for y in range(411,486):
        u=(y-411)/75; c=154+int(30*math.sin(u*math.pi))
        line(im,[(119,y),(520,y)],(c,int(c*.72),int(c*.44),255),2)
    rr(im,(119,403,521,424),'#DDB67C',9,'#F9DCAB',2)
    line(im,[(127,430),(513,430)],'#8C5D38',2)
    rr(im,(233,442,408,473),'#5F3D29',6,'#E8C99A',1)
    text(im,(253,450),'LEADS SORTED',13,CREAM,True)
    if p>.83:
        ellipse(im,(306,287,350,331),MAROON,'#FFE2BB',2)
        line(im,[(316,308),(325,317),(340,298)],CREAM,4)
    return shadow(im)

if __name__=='__main__':
    previews=[]
    for name,fn in [('01-unrolling-report',report),('02-research-magnifier',research),('03-lead-sorting-tray',tray)]:
        frames=[fn(i/N).resize((W,W),Image.Resampling.LANCZOS) for i in range(N)]
        durations=[42 if i%3 else 41 for i in range(N)]
        frames[0].save(ROOT/(name+'.webp'),save_all=True,append_images=frames[1:],duration=durations,loop=0,lossless=True,method=4)
        frames[0].save(ROOT/(name+'.apng'),format='PNG',save_all=True,append_images=frames[1:],duration=durations,loop=0,disposal=0,blend=0)
        frames[60].save(ROOT/(name+'.png'))
        assert frames[60].getpixel((0,0))[3]==0
        bg=Image.new('RGBA',(W,W),'#241716');bg.alpha_composite(frames[60]);previews.append(bg.convert('RGB'))
        print('Saved',name,flush=True)
    sheet=Image.new('RGB',(W*3,W),'#241716')
    for i,im in enumerate(previews):sheet.paste(im,(i*W,0))
    sheet.save(ROOT/'preview.jpg',quality=94)
