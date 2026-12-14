from setnet import *
from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
import time,json,subprocess
base='7r-33-s4'
sizes=range(2,13)
def write(name,data):Path(name+'.json').write_text(json.dumps(data,indent=2)+'\n')
def read(name):return json.loads(Path(name+'.json').read_text())
def run(args):
    mode,seed,n,games,group,names=args
    with TemporaryDirectory() as d:
        out=Path(d)/'batch'
        subprocess.run(list(map(str,[os.environ.get('BANK_SIM','./edge'),mode,seed,games,n,group,out]+['weights/'+name+'.bin' for name in names])),check=True)
        rows=np.fromfile(out,'f').reshape(-1,n if mode==1 else 98)
        if mode==1:assert np.allclose(rows.sum(1),1)
        assert np.all(np.isfinite(rows))
        return rows
def parallel(args):
    with ThreadPoolExecutor(4) as pool:return list(pool.map(run,args))
