"""Create the original, deterministic Soulspire architectural illustrations."""
from pathlib import Path
import random

OUT = Path(__file__).resolve().parents[1] / 'client/public/assets'
random.seed(42)

def polygon(points, fill, extra=''):
    return f'<polygon points="{points}" fill="{fill}" {extra}/>'

def line(x1, y1, x2, y2, color, width=1, opacity=1):
    return f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke="{color}" stroke-width="{width}" opacity="{opacity}"/>'

def tower(cx, top, width, height, detail=True):
    parts = []
    left, right = cx - width * .58, cx + width * .42
    shoulder = top + height * .16
    bottom = top + height
    ridge = cx + width * .08
    parts.append(polygon(f'{left},{shoulder} {ridge},{shoulder-height*.035} {ridge},{bottom} {left},{bottom}', 'url(#face)'))
    parts.append(polygon(f'{ridge},{shoulder-height*.035} {right},{shoulder} {right},{bottom} {ridge},{bottom}', 'url(#side)'))
    # Stepped crown and needle.
    for level in range(5):
        y = shoulder - level * height * .027
        scale = 1 - level * .15
        l, r = cx - width * .48 * scale, cx + width * .35 * scale
        parts.append(polygon(f'{l},{y} {ridge},{y-height*.025} {r},{y} {r},{y+height*.016} {ridge},{y-height*.008} {l},{y+height*.016}', 'url(#trim)'))
    parts.append(polygon(f'{cx-width*.12},{top+height*.04} {ridge},{top-height*.045} {cx+width*.13},{top+height*.04}', '#bd9460'))
    parts.append(line(ridge, top-height*.075, ridge, shoulder, '#e6bf78', 1.6))
    rows = 32 if detail else 13
    for face_l, face_r, cols, side in [(left, ridge, 10 if detail else 4, False), (ridge, right, 5 if detail else 3, True)]:
        span = face_r - face_l
        for col in range(cols + 1):
            x = face_l + span * col / cols
            parts.append(line(x, shoulder, x, bottom, '#a78c67', 1.3 if detail else .7, .45 if side else .65))
        for row in range(rows):
            y = shoulder + (bottom - shoulder) * row / rows
            step = (bottom - shoulder) / rows
            parts.append(line(face_l, y, face_r, y, '#a78c67', .85, .32))
            for col in range(cols):
                if random.random() < .27:
                    continue
                x = face_l + span * (col + .23) / cols
                ww = span * .48 / cols
                color = random.choice(['#d8ae6d', '#a97d4a', '#efce8e', '#508b83', '#5a7779'])
                parts.append(f'<rect x="{x:.1f}" y="{y+step*.22:.1f}" width="{ww:.1f}" height="{step*.53:.1f}" fill="{color}" opacity="{random.uniform(.32,.85):.2f}"/>')
    parts.append(line(ridge, shoulder-height*.035, ridge, bottom, '#e4bd7c', 2, .8))
    return ''.join(parts)

defs = '''<defs>
<linearGradient id="sky" x2="0.85" y2="1"><stop stop-color="#101b2c"/><stop offset=".48" stop-color="#315354"/><stop offset=".78" stop-color="#bd875c"/><stop offset="1" stop-color="#151e29"/></linearGradient>
<linearGradient id="face"><stop stop-color="#172b33"/><stop offset=".7" stop-color="#34484a"/><stop offset="1" stop-color="#263238"/></linearGradient>
<linearGradient id="side"><stop stop-color="#293b3e"/><stop offset="1" stop-color="#111d29"/></linearGradient>
<linearGradient id="trim" x2="1" y2="1"><stop stop-color="#e1bd80"/><stop offset="1" stop-color="#554735"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#f1cc86" stop-opacity=".65"/><stop offset="1" stop-color="#d1995c" stop-opacity="0"/></radialGradient>
<linearGradient id="fog" x2="0" y2="1"><stop stop-color="#56716d" stop-opacity="0"/><stop offset="1" stop-color="#111c28"/></linearGradient>
</defs>'''
parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">', defs,
         '<path fill="url(#sky)" d="M0 0h1600v900H0z"/>',
         '<circle cx="1110" cy="285" r="330" fill="url(#halo)"/>',
         '<circle cx="1110" cy="285" r="133" fill="#d5ab71" opacity=".55"/>']
for radius in [143, 151, 170, 192, 230]:
    parts.append(f'<circle cx="1110" cy="285" r="{radius}" fill="none" stroke="#e9c68a" opacity=".22"/>')
for _ in range(190):
    x, y = random.randrange(1600), random.randrange(570)
    parts.append(f'<circle cx="{x}" cy="{y}" r="{random.choice([.6,.8,1.2])}" fill="#e5c18b" opacity=".55"/>')
for y in range(390, 670, 13):
    parts.append(f'<path d="M0 {y} Q400 {y-24} 800 {y+9} T1600 {y-8}" fill="none" stroke="#e1ae78" opacity=".09"/>')
for x in range(-20, 1650, 62):
    h = random.randrange(85, 245)
    parts.append(tower(x, 790-h, random.randrange(45, 80), h, False))
for x, y, w, h in [(690,480,135,360),(1480,420,150,420),(835,390,150,465)]:
    parts.append(tower(x,y,w,h))
parts.append(tower(1130, 120, 335, 770))
parts.append(tower(1380, 515, 145, 375))
parts.append('<path d="M0 720h1600v180H0z" fill="url(#fog)"/>')
parts.append('</svg>')
(OUT / 'soulspire-city.svg').write_text(''.join(parts), encoding='utf-8')

parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 1100">', defs]
parts.append(tower(210, 60, 350, 1050))
parts.append('</svg>')
(OUT / 'soulspire-tower.svg').write_text(''.join(parts), encoding='utf-8')
