"""Finish the rendered terminal as a compact, painterly game environment."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
import math
import random

root=Path(__file__).resolve().parents[1]
src=Image.open(root/'tools/.terminal-render.png').convert('RGB')
src=ImageEnhance.Color(src).enhance(1.2)
src=ImageEnhance.Contrast(src).enhance(1.12)
w,h=src.size

# Soft bloom around the bright lanterns and spectral glass.
light=src.point(lambda x: max(0, min(255, (x-135)*2.1)))
for radius, strength in [(22,.38),(7,.22)]:
    bloom=light.filter(ImageFilter.GaussianBlur(radius))
    src=Image.blend(src,ImageChops.screen(src,bloom),strength)

# Hand-painted pigment variation following the architecture's contours.
flat=src.filter(ImageFilter.MedianFilter(3)).quantize(colors=160).convert('RGB')
base=Image.blend(src,flat,.32)
sample=base.filter(ImageFilter.GaussianBlur(1.2))
pix=sample.load()
gray=sample.convert('L').load()
result=base.convert('RGBA')
random.seed(92)
for count,lo,hi,alpha in [(35000,5,12,74),(65000,2,6,85),(35000,1,3,58)]:
    layer=Image.new('RGBA',(w,h))
    d=ImageDraw.Draw(layer)
    for i in range(count):
        x,y=random.randrange(2,w-2),random.randrange(2,h-2)
        gx=int(gray[x+1,y])-int(gray[x-1,y])
        gy=int(gray[x,y+1])-int(gray[x,y-1])
        angle=math.atan2(gy,gx)+math.pi/2 if abs(gx)+abs(gy)>7 else random.uniform(-.6,.6)
        length=random.uniform(lo,hi)
        width=length*random.uniform(.16,.38)
        ux,uy=math.cos(angle)*length,math.sin(angle)*length
        vx,vy=-math.sin(angle)*width,math.cos(angle)*width
        jitter=random.randint(-10,10)
        col=tuple(max(0,min(255,c+jitter)) for c in pix[x,y])+(alpha,)
        d.polygon([(x-ux,y-uy),(x-ux*.4+vx,y-uy*.4+vy),(x+ux*.8+vx*.5,y+uy*.8+vy*.5),
                   (x+ux,y+uy),(x+ux*.3-vx,y+uy*.3-vy),(x-ux*.8-vx*.5,y-uy*.8-vy*.5)],fill=col)
    result=Image.alpha_composite(result,layer)
result=result.convert('RGB')
# Darken the edges gently to concentrate the light on the portal.
mask=Image.new('L',(w,h))
mask.putdata([int(255*min(.32, max(0, ((x/w-.5)**2*2+(y/h-.48)**2*1.3)-.08)))
              for y in range(h) for x in range(w)])
result=Image.composite(Image.new('RGB',(w,h),(8,18,24)),result,mask)
result.save(root/'client/public/assets/terminal-scene.webp','WEBP',quality=93,method=6)
