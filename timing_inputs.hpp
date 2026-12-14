void timing(int seat,float *x,float margin)const{
    auto f=x+F;
    float low=-1.e12f;
    float best=low,cash=low;
    int alive=0;
    for(int i=0;i<n;i++)if(i!=seat){
        float gap=score[i]-score[seat];
        if(live[i]){best=max(best,gap);alive++;}
        else cash=max(cash,gap);
    }
    float scale=100*sqrtf(left+1);
    float highest=low,highestMaybe=low,highestBank=low;
    float chanceNone=1,near=0,danger=0,rolls=0,wait=0,prop=0,highP=0,second=low;
    float top[12]={},mean[12]={};int ties=0;
    for(int i=0;i<n;i++)if(i!=seat&&live[i]){
        float gap=score[i]-score[seat];
        auto &h=hist[i];auto &t=trace[i];
        bool ps=t.maxPot<t.minPot,ks=t.maxK<t.minK;
        float pbank=t.accepted?(ps?clamp(float(pot-t.maxPot)/(t.minPot-t.maxPot),0.f,1.f):0.f):0.f;
        float kbank=t.accepted?(ks?clamp(float(k-t.maxK)/(t.minK-t.maxK),0.f,1.f):0.f):0.f;
        float pred=(ps||ks)?(pbank+kbank)/(ps+ks):0;
        float freq=(h.banks+.7f)/(h.seen+2);
        float u[12]={pred,pbank,kbank,float(ps&&t.accepted),float(ks&&t.accepted),
         t.accepted?squash(float(pot-t.minPot)/pot):0,squash(float(pot-t.maxPot)/pot),
         t.accepted?squash(float(k-t.minK)/3):0,squash(float(k-t.maxK)/3),
         freq,h.style(),float(t.accepted==0)};
        for(int j=0;j<12;j++){
            if(gap==best)top[j]+=u[j];
            mean[j]+=u[j];
        }
        if(gap==best)ties++;
        else second=max(second,gap);
        if(pred<.95f)highest=max(highest,gap);
        if(pred<.5f)highestMaybe=max(highestMaybe,gap);
        if(pred>=.5f)highestBank=max(highestBank,gap);
        chanceNone*=pred;rolls+=1-pred;
        near+=(gap>=-12)*(1-pred);
        danger+=(gap+pot>0)*(1-pred);
        wait+=(gap+pot>0)*pred;
        prop=max(prop,pred);
        highP=max(highP,(1-pred)*freq);
    }
    for(int j=0;j<12;j++){f[j]=top[j]/max(1,ties);f[12+j]=mean[j]/max(1,alive);}
    float y[24]={squash(margin*4),squash(margin*15),chanceNone,prop,
        squash(highest/scale),squash(highestMaybe/scale),squash(highestBank/scale),
        float(highest<0),float(highestMaybe<0),float(highest+pot<=0),
        squash(near),squash(danger),squash(wait),squash(rolls),highP,squash(second/scale),
        squash((best+pot-cash)/scale),squash((highestMaybe+pot-cash)/scale),
        squash((cash-pot)/50),squash((best+pot)/50),squash((best+2*pot)/scale),
        squash((cash-2*pot)/scale),float(cash>best+pot),float(best+pot>0)};
    copy_n(y,24,f+24);
}
