from gates import *
import sys
def estimate(x):
    x=x.astype(float)
    return dict(mean=float(x.mean()),half=float(1.96*x.std(ddof=1)/np.sqrt(x.size)))
def evaluate(name):
    workloads={'mixed':(1,'four',60000),'low':(6,'four',12000),'wait':(7,'four',12000),'novel':(8,'four',18000),'high':(2,'four',15000),'reactive':(3,'four',15000),'scripts':(1,None,18000),'other':(3,None,12000),'unseen':(5,None,12000)}
    if name!=plus:workloads.update(direct=(1,plus,30000))
    jobs=[];order=[]
    for k,(kind,opp,count) in workloads.items():
        for j in range(count//3000):
            jobs.append((1,9800000+100*kind+j,4,3000,kind,[name]+([opp] if opp else [])))
            order.append(k)
    values=parallel(jobs)
    scores={k:np.concatenate([a for a,b in zip(values,order) if b==k])[:,:2].astype(float) for k in workloads}
    np.savez_compressed(f'{name}-test.npz',**scores)
    return scores
def summarize(name):
    results={}
    with np.load(plus+'-test.npz') as prev,np.load(name+'-test.npz') as curr:
        for key in curr.files:
            a=curr[key];gap=a[:,0]-a[:,1]
            r=dict(n=len(a),advisor=estimate(a[:,0]),opponent=estimate(a[:,1]),gap=estimate(gap))
            if key in prev.files:
                b=prev[key];diff=b[:,0]-b[:,1]
                r.update(before=estimate(b[:,0]),old_opp=estimate(b[:,1]),old_gap=estimate(diff),change=estimate(a[:,0]-b[:,0]),gap_change=estimate(gap-diff))
            results[key]=r
            print(key,*(round(v['mean']*100,2) for v in list(r.values())[1:]))
    write('holdout',results)
if __name__=='__main__':
    if sys.argv[1]=='baseline':evaluate(plus)
    else:
        model=read('selected')['name']
        evaluate(model);summarize(model)
