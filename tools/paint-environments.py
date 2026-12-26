"""Create painterly, high-resolution scene variants from the project artwork."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
import math
import random

assets = Path(__file__).resolve().parents[1] / 'client/public/assets'
random.seed(31)

def paint(source, size):
    base = ImageOps.fit(source, size, method=Image.Resampling.LANCZOS)
    base = ImageEnhance.Color(base).enhance(1.3)
    base = ImageEnhance.Contrast(base).enhance(1.1)
    flat = base.filter(ImageFilter.MedianFilter(3)).quantize(colors=192).convert('RGB')
    base = Image.blend(base, flat, .38)
    sample = base.filter(ImageFilter.GaussianBlur(1.3))
    pixels = sample.load()
    gray = sample.convert('L').load()
    w,h = size
    result = base.convert('RGBA')
    for count, lo, hi, opacity in [(32000,5,12,86),(55000,2,6,92),(32000,1,3,65)]:
        layer=Image.new('RGBA',size)
        draw=ImageDraw.Draw(layer)
        for _ in range(count):
            x,y=random.randrange(2,w-2),random.randrange(2,h-2)
            gx=int(gray[x+1,y])-int(gray[x-1,y])
            gy=int(gray[x,y+1])-int(gray[x,y-1])
            angle=math.atan2(gy,gx)+math.pi/2 if abs(gx)+abs(gy)>8 else random.uniform(-.45,.45)
            length=random.uniform(lo,hi)
            width=length*random.uniform(.18,.42)
            ux,uy=math.cos(angle)*length,math.sin(angle)*length
            vx,vy=-math.sin(angle)*width,math.cos(angle)*width
            col=pixels[x,y]
            jitter=random.randint(-9,9)
            color=tuple(max(0,min(255,c+jitter)) for c in col)+(opacity,)
            draw.polygon([(x-ux,y-uy),(x-ux*.45+vx,y-uy*.45+vy),
                (x+ux*.8+vx*.5,y+uy*.8+vy*.5),(x+ux,y+uy),
                (x+ux*.3-vx,y+uy*.3-vy),(x-ux*.8-vx*.5,y-uy*.8-vy*.5)],fill=color)
        result=Image.alpha_composite(result,layer)
    return result.convert('RGB')

original=Image.open(assets/'hero-monolith.jpg').convert('RGB')
home=original.crop((280,20,1344,740))
paint(home,(1600,900)).save(assets/'city-key-art.webp','WEBP',quality=93,method=6)
