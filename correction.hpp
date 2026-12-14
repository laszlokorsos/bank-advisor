constexpr int C=32;
// Correction after estimating whether other players typically take small pots.
inline float variation(const Game &g,int seat,const float* z,const float* coef){
    const float logp=squash(z[2]),late=z[7],lead=z[10],roll=z[4]-.5f;
    int m=0;
    for(int i=0;i<g.n;i++)if(i!=seat&&g.live[i])m++;
    float u[C]={
        float(m>2),float(m==2),float(m==1),float(m==0),logp,late,lead,roll,
        z[18],z[21],z[12],z[34]*3,z[32]*3,z[36]*2,z[37],z[48],
        lead*logp,lead*late,lead*roll,lead*z[20],z[39]*logp,z[39]*z[10],z[39]*z[19],z[39]*z[29],
        z[8]*logp,z[8]*z[10],z[8]*z[21],z[8]*late,z[27],z[20],z[19],z[7]*z[19]
    };
    float adj=0;for(int i=0;i<C;i++)adj+=u[i]*coef[i];
    return adj;
}
// Observe only completed rounds and publicly banked scores. No opponent IDs.
inline float factor(const Game& g,int seat,const float* opt){
    if(g.n!=4)return 0;
    int count=0,now=0;
    for(int j=0;j<g.n;j++)if(j!=seat){
        auto &t=g.trace[j];auto &h=g.hist[j];
        bool seen=t.minPot<=opt[0] && (h.early>0||t.maxPot<t.minPot||t.maxK<t.minK||h.banks*2>=h.seen);
        bool current=!g.live[j]&&g.won[j]>0&&g.won[j]<=opt[0];
        count+=seen||current;
        now+=current;
    }
    if(count==0)return 0;
    if(count==1)return opt[1];
    return count==3?opt[3]:opt[2];
}
