"""Génère les icônes à partir du logo officiel (icons/logo-source.jpg, fond #12203A).
Usage : python3 tools/make_icons.py web      -> icons/*.png (site, PWA)
        python3 tools/make_icons.py android  -> remplace les icônes du projet android/ (Capacitor)"""
import sys,os
from PIL import Image
BG=(18,32,58)
src=Image.open(os.path.join(os.path.dirname(__file__),'..','icons','logo-source.jpg')).convert('RGB')
def square(n,fill):
    """Logo centré dans un carré n×n ; fill = part de la hauteur occupée par le logo."""
    h=int(n*fill); w=int(src.width*h/src.height)
    logo=src.resize((w,h),Image.LANCZOS)
    im=Image.new('RGB',(n,n),BG); im.paste(logo,((n-w)//2,(n-h)//2)); return im
mode=sys.argv[1] if len(sys.argv)>1 else 'web'
if mode=='web':
    for n in (192,512):
        square(n,.86).save(f'icons/{n}.png',optimize=True)
        square(n,.60).save(f'icons/maskable-{n}.png',optimize=True)
else:
    res='android/app/src/main/res'
    fg={'mdpi':108,'hdpi':162,'xhdpi':216,'xxhdpi':324,'xxxhdpi':432}
    lg={'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}
    for d,n in fg.items():
        p=f'{res}/mipmap-{d}/ic_launcher_foreground.png'
        if os.path.exists(p): square(n,.50).save(p)
    for d,n in lg.items():
        for name in ('ic_launcher.png','ic_launcher_round.png'):
            p=f'{res}/mipmap-{d}/{name}'
            if os.path.exists(p): square(n,.80).save(p)
    bgxml=f'{res}/values/ic_launcher_background.xml'
    open(bgxml,'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#12203A</color>\n</resources>\n')
    print('icônes Android remplacées')
