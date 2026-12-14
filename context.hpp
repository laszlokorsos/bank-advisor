// Margin is Bank minus Roll. Positive means bank.
void context(int seat,float delta,float* z)const{
    const int64_t low=-(1LL<<55);
    int64_t in=low,out=low;
    int act=0,near=0;
    float rate=0,typ=0,fast=0,missing=0,toprate=0,toptyp=0,topfast=0,ties=0;
    for(int j=0;j<n;j++)if(j!=seat){
        int64_t gap=score[j]-score[seat];
        auto &h=hist[j];
        missing+=h.seen==0;
        rate+=h.rate();typ+=h.style();fast+=h.quick();
        if(live[j]){
            act++;near+=gap>=-pot;
            if(gap>in){in=gap;toprate=toptyp=topfast=ties=0;}
            if(gap==in){toprate+=h.rate();toptyp+=h.style();topfast+=h.quick();ties++;}
        }else out=max(out,gap);
    }
    float cnt=n-1,scale=60.f*sqrtf(left+1),risk=min(k/8.f,2.f);
    float potlog=.5f*logf(pot/100.f);
    float inc=in,def=out-pot,best=max(inc,def);
    float lead=best<0,behind=best>0,solo=act==0,any=act<n-1;
    float safe=out<0,late=1.f/(1+left);
    float table=(n-2)/10.f;
    float a[F]={
        squash(delta*45),squash(delta*250),potlog,sqrtf(left/14.f),risk,table,act/cnt,late,
        solo,any,lead,behind,float(best==0),float(in==0),float(out==pot),float(near)/cnt,
        squash(inc/scale),squash(def/scale),squash(best/scale),squash(inc/pot),
        squash(def/pot),squash(best/pot),squash(float(max(out,in))/pot),squash(inc/12),
        squash(def/12),squash(best/12),squash((inc+pot)/scale),squash(float(out)/scale),
        float(in<0),safe,float(inc+pot<0),float(left==0),
        rate/cnt,typ/cnt,fast/cnt,missing/cnt,
        toprate/max(1.f,ties),toptyp/max(1.f,ties),topfast/max(1.f,ties),float(act==1),
        lead*potlog,lead*risk,solo*potlog,late*lead,late*behind,table*lead,
        squash((best+7)/7),squash((inc+7)/7)
    };
    copy_n(a,F,z);
}
