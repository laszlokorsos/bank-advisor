from gates import *
def evaluate(nm):
    setups=[(1,'four',10000),(1,plus,4500),(1,None,4500),(2,'four',3500),(3,'four',4000),(3,None,3500),(5,None,3500)]
    jobs=[]
    for i,(kind,opp,ct) in enumerate(setups):
        for j in range(2):jobs.append((1,9500000+kind*10+j,4,ct//2,kind,[nm]+([opp] if opp else [])))
    res=parallel(jobs)
    avg=np.stack([np.concatenate(res[i:i+2]).mean(0)[:2] for i in range(0,len(res),2)])
    print(nm,avg[:,0].round(4),avg[:2,1].round(4),flush=True)
    return avg.tolist()
if __name__=='__main__':
    for t in ['t7','t49','t56']:
        build_gate(t,[260,.32,.86,0],t+'a')
    noms=[plus,'gt7-1','gt7-2','gt7-3','gt56-2','gt49-4','t7a','t49a','t56a']
    results={}
    for nm in noms:
        results[nm]=evaluate(nm)
        write('selection',results)
    winner=max(noms,key=lambda nm:results[nm][0][0])
    write('selected',dict(name=winner))
