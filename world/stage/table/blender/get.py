# Fetches the CC0 models and textures of Poly Haven for build.py:  python3 -I get.py WORK/dl
import json,os,sys,urllib.request as u
out=sys.argv[1]
def g(url,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    open(p,'wb').write(u.urlopen(u.Request(url,headers={'User-Agent':'asset-fetch/1.0'})).read())
for a in ['painted_wooden_chair_02','hamburger_buns']:
    f=json.load(u.urlopen(u.Request('https://api.polyhaven.com/files/'+a,headers={'User-Agent':'asset-fetch/1.0'})))
    q=f['gltf']['2k']['gltf']; g(q['url'],f'{out}/{a}/{a}.gltf')
    for k,v in q['include'].items():
        assert '..' not in k; g(v['url'],f'{out}/{a}/{k}')
for t in ['painted_plaster_wall', 'wood_floor_worn', 'kitchen_wood', 'poly_wool_herringbone', 'brown_leather']:
    f=json.load(u.urlopen(u.Request('https://api.polyhaven.com/files/'+t,headers={'User-Agent':'asset-fetch/1.0'})))
    ks=[k for k in f if k.lower() in('diffuse','diff','rough','nor_gl','col_01','col_1','color')]
    for k in ks: g(f[k]['2k']['jpg']['url'],f'{out}/{t}/{k}.jpg')
