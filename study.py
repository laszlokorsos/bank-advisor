from league import *
plus='context-8'
def modify(name,shift):
    src=Path('weights/context-8.bin').read_bytes()
    gate=np.frombuffer(src[-20:],dtype='f').copy()
    gate[:len(shift)]+=shift
    Path('weights/'+name+'.bin').write_bytes(src[:-20]+gate.tobytes())
def sweep():
    vals=[0,-.04,-.08,-.12,-.18,-.25,-.32,-.45,-.6,.05,.12,.20]
    items=[]
    for i,b in enumerate(vals):
        nm=f'offset{i}'
        modify(nm,[b])
        for other in ['four',plus,None]:
            items.append((1,9000000,4,2400,1,[nm]+([other] if other else [])))
    a=np.array(parallel(items)).reshape(len(vals),3,-1,4).mean(2)
    for val,x in zip(vals,a):print(val,x[:,:2].round(3).ravel(),flush=True)
    write('sweep',dict(zip(vals,a.tolist())))
if __name__=='__main__':sweep()
