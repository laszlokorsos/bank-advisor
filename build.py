from pathlib import Path
from league import *
def load(tag):
    with np.load('weights/'+tag+'.npz') as z:return [z['arr_'+str(i)] for i in range(4)]
import json,sys
sys.path.insert(0,'ui')
from artwork import artwork
def build(name):
    full=Path(f'weights/{name}.bin').read_bytes()
    name='context-8'
    m=Network.load(f'weights/{base}.npz')
    with np.load('weights/'+name+'.npz') as ck:mult=float(np.float32(ck['mult']))
    raw=Path('weights/'+name+'.bin').read_bytes()
    gate=np.frombuffer(raw[-20:],dtype='f').tolist() if name.startswith('context-') else [0]*5
    params=dict(edge=np.frombuffer(full[len(raw):],'f').tolist(),gate=gate,timing=[w.tolist() for w in load(name)],mult=mult,head=[w.tolist() for w in load('late-t0--0.09-0')],dim=m.dim,silu=m.silu,p=[w.tolist() for w in m.p])
    ui=Path('ui')
    js=Path('inference.js').read_text().replace('__WEIGHTS__',json.dumps(params,separators=(',',':')))
    text=(ui/'app.html').read_text().replace('/*STYLE*/',(ui/'style.css').read_text()).replace('<!--DICE-->',artwork()).replace('/*MODEL*/',js).replace('/*APP*/',(ui/'app.js').read_text())
    Path('public').mkdir(exist_ok=True)
    Path('public/index.html').write_text(text)
if __name__=='__main__':build(read('selected')['name'])
