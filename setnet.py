"""Permutation-invariant Double DQN, shared by all table sizes."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['MKL_NUM_THREADS']='1'
import numpy as np
from pathlib import Path
import copy,struct

def features(round_no,pot,scores,banked):
    n=len(scores)
    if not 2<=n<=12 or not 1<=round_no<=15 or len(banked)!=n or banked[0] or pot<=0:
        raise ValueError("Expected 2–12 scores, round 1–15, an active first seat and a positive pot.")
    left=15-round_no
    gap=np.array(scores[1:])-scores[0]
    active=~np.asarray(banked[1:],bool)
    after=gap-pot*(~active)
    scale=60*np.sqrt(left+1)
    glob=[np.log(pot/100)*.5,np.sqrt(left/14),(n-2)/10,active.mean()]
    f=np.stack([active,np.arcsinh(gap/scale),np.arcsinh(after/scale),np.sign(gap),np.sign(after),np.arcsinh(after/pot),after==0],1)
    return np.r_[glob,f.ravel()].astype('f')[None,:]

class Network:
    def __init__(self,dim=3,silu=False,seed=1):
        self.dim,self.silu=dim,silu
        self.p=[]
        for i,(a,b) in enumerate([(dim,32),(32,32),(68,128),(128,64),(64,2)]):
            rng=np.random.default_rng(seed*10+i)
            w=rng.standard_normal((a,b))*np.sqrt(2/a)
            if b==2:w*=.03
            self.p.extend([w.astype('f'),np.full(b,.2 if b==2 else 0,dtype='f')])
    def save(self,path):
        np.savez(path,*self.p,dim=self.dim,silu=self.silu)
    def export(self,path):
        with open(path,'wb') as f:
            f.write(struct.pack('ii',self.dim,self.silu))
            for w in self.p:w.tofile(f)
    @classmethod
    def load(cls,path):
        with np.load(path) as z:
            model=cls(int(z['dim']),bool(z['silu']))
            for i,w in enumerate(model.p):w[:]=z['arr_'+str(i)]
        return model
    def forward(self,state,cache=None):
        b=len(state)
        x=state[:,4:].reshape(-1,7)[:,:self.dim]
        for i in range(0,8,2):
            z=x@self.p[i]+self.p[i+1]
            if self.silu:
                s=1/(1+np.exp(-np.clip(z,-60,60)))
                h=z*s
                if cache is not None:cache.append((x,s+h*(1-s)))
            else:
                h=np.maximum(z,0)
                if cache is not None:cache.append((x,h>0))
            x=h
            if i==2:
                sets=x.reshape(b,-1,32)
                peak=sets.max(1)
                x=np.concatenate((state[:,:4],sets.mean(1),peak),1)
                if cache is not None:cache.append((sets,peak))
        if cache is not None:cache.append(x)
        return x@self.p[-2]+self.p[-1]
    def backward(self,d,cache):
        x=cache.pop()
        g=[None]*10
        g[8],g[9]=x.T@d,d.sum(0)
        d=d@self.p[8].T
        for i in (6,4,2,0):
            if i==2:
                sets,peak=cache.pop()
                mask=(sets==peak[:,None,:]).astype('f')
                distributed=d[:,36:]/mask.sum(1)
                d=(mask*distributed[:,None,:]+d[:,None,4:36]/sets.shape[1]).reshape(-1,32)
            x,grad=cache.pop()
            d*=grad
            g[i],g[i+1]=x.T@d,d.sum(0)
            if i:d=d@self.p[i].T
        return g

class Trainer:
    def __init__(self,net):
        self.net=net
        self.target=copy.deepcopy(net)
        self.m=[np.zeros_like(w) for w in net.p]
        self.v=[np.zeros_like(w) for w in net.p]
        self.t=0
    def update(self,batch,lr):
        size=(batch.shape[1]-3)//2
        x=batch[:,:size]
        nx=batch[:,size:2*size]
        i=np.arange(len(x))
        a=batch[:,-3].astype(int)
        na=self.net.forward(nx).argmax(1)
        y=batch[:,-2]+(1-batch[:,-1])*self.target.forward(nx)[i,na].clip(0,1)
        cache=[]
        q=self.net.forward(x,cache)
        err=q[i,a]-y
        d=np.zeros_like(q)
        d[i,a]=np.clip(err,-1,1)/len(i)
        g=self.net.backward(d,cache)
        scale=1/max(1,np.sqrt(sum(np.vdot(w,w) for w in g)))
        self.t+=1
        alpha=np.float32(lr*np.sqrt(1-.999**self.t)/(1-.9**self.t))
        for w,grad,m,v,target in zip(self.net.p,g,self.m,self.v,self.target.p):
            grad*=scale
            m*=.9
            m+=.1*grad
            v*=.999
            v+=.001*grad*grad
            if w.ndim==2:w*=np.float32(1-lr*1e-4)
            w-=alpha*m/(np.sqrt(v)+1e-8)
            target+=.05*(w-target)
        return np.mean(err**2)

def replay(path,n):
    return np.memmap(path,mode='r',dtype=np.float32).reshape(-1,2*(4+7*(n-1))+3)
