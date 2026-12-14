from train import *
os.environ['BANK_SIM']='./edge'
def assess(nm,c=1500,seed=9300000):
    tables=[(1,'four'),(1,plus),(1,None),(2,'four'),(3,'four'),(3,None)]
    rows=parallel([(1,seed+kind,4,c if i==0 else c//2,kind,[nm]+([other] if other else [])) for i,(kind,other) in enumerate(tables)])
    vals=np.array([a[:,:2].mean(0) for a in rows])
    print(nm,vals[:,0].round(3),'opp',vals[:2,1].round(3),flush=True)
    return vals.tolist()
def build_gate(tag,opt,nm):
    save(nm,np.r_[load(tag),opt])
if __name__=='__main__':
    results={plus:assess(plus)}
    for t in ['t7','t28','t49','t56']:
        for i,params in enumerate([(260,0,1,0),(260,.5,1,0),(260,.2,.62,0),(180,.45,.85,.2),(250,.18,.85,0),(255,0,1.3,0)]):
            nm=f'g{t}-{i}'
            build_gate(t,params,nm)
            results[nm]=assess(nm)
            write('gate',results)
