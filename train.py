from study import *
os.environ['BANK_SIM']='./edge'
raw=Path('weights/context-8.bin').read_bytes()
def save(tag,w):
    Path('weights/'+tag+'.bin').write_bytes(raw+np.array(w,'f').tobytes())
def load(tag):
    return np.frombuffer(Path('weights/'+tag+'.bin').read_bytes()[len(raw):],dtype='f').copy()
def score(a):
    sp,orig,mixed=a
    return (.56*(sp[:,0]-.30*sp[:,1]).mean()+.20*(orig[:,0]-.10*orig[:,1]).mean()+.24*mixed[:,0].mean())
def optimize():
    t0=time.time()
    rng=np.random.default_rng(128)
    center=np.zeros(32)
    center[:3]=[-.025,-.1,-.22]
    v=m=0
    for i in range(56):
        pairs=10
        # Orthogonal paired directions
        noise=np.linalg.qr(rng.normal(size=(32,pairs)))[0].T*np.sqrt(32)
        points=center+np.vstack([noise,-noise])*.046*(1-.68*i/56)
        jobs=[]
        for j,w in enumerate(points):
            tag=f'temp-{j}'
            save(tag,w)
            for c,(other,count) in enumerate([(['four'],330),([plus],135),([],140)]):
                jobs.append((1,9100000+i*10+c,4,count,1,[tag]+other))
        trials=parallel(jobs)
        results=np.array([score(trials[j:j+3]) for j in range(0,len(trials),3)])
        grad=noise.T@(results[:pairs]-results[pairs:])/pairs
        m=.72*m+.28*grad;v=.93*v+.07*grad**2
        center=.998*center+.028*(1-.7*i/56)*m/np.sqrt(v+1e-8)
        save(f't{1+i}',center)
        print(i+1,round(float(results.mean()),4),round(float(results.max()),4),round(time.time()-t0,1),flush=True)
if __name__=='__main__':optimize()
