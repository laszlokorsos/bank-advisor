from league import *
def check():
    rng=np.random.default_rng(1)
    rows=[];cases=[]
    for n in sizes:
        for i in range(180):
            rd=int(rng.integers(1,16))
            scores=rng.integers(0,3200,n).tolist()
            pot=int(rng.integers(10,2300))
            rolls=int(rng.integers(3,24))
            out=(rng.random(n)<.4).tolist();out[0]=False
            if i%5==0:scores[1]=scores[0]
            history=[rng.choice([0,0,0,40,95,160,400,650,1000,-1],rd-1).tolist() for _ in scores]
            if i%7==1:history=[[] for _ in scores]
            won=[min(pot,110) if b and i%2 else 0 for b in out]
            args=[n,rd,pot,rolls-3]
            traces=[]
            for s,b,h in zip(scores,out,history):
                track=[]
                for v in h:
                    if v<0:continue
                    turn=int(rng.integers(1,10))
                    track.append([max(v-10,6) if v else 68,turn,v])
                traces.append(track)
                args.extend([s,int(b),len(h),*h,len(track)])
                for entry in track:args.extend(entry)
            args.extend(won)
            rows.append(' '.join(map(str,args)))
            hist=[[v if v>=0 else None for v in h] for h in history]
            cases.append([rd,pot,scores,out,rolls,hist,traces,won])
    obs=np.fromstring(subprocess.check_output(['./compare','weights/'+read('selected')['name']+'.bin'],input='\n'.join(rows),text=True),sep=' ').reshape(-1,98)
    script=Path('public/index.html').read_text().split('<script>')[1].split('const $=')[0]
    script=script.replace(' const [input,offset',' globalThis.lastZ=z;const [input,offset')
    script+='''\nconst cases='''+json.dumps(cases)+''';
    console.log(JSON.stringify(cases.map(([r,p,s,o,k,h,t,w])=>{
     const reverse=a=>[a[0],...a.slice(1).reverse()];
     return [predict(r,p,s,o,k,h,t,w),...lastZ,predict(r,p,reverse(s),reverse(o),k,reverse(h),reverse(t),reverse(w))];
    })));'''
    js=np.array(json.loads(subprocess.check_output(['node'],input=script,text=True)))
    np.testing.assert_allclose(js[:,0],js[:,-1],atol=1e-10)
    np.testing.assert_allclose(js[:,1:-1],obs[:,:96],atol=4e-5)
    np.testing.assert_allclose(js[:,0],obs[:,96],atol=4e-5)
    assert ((js[:,0]>=0)==(obs[:,96]>=0)).all()
    print('Matched margins and decisions on',len(js),'states across 11 table sizes, including reversed seats.')
if __name__=='__main__':check()
