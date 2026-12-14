// Public context. History only includes completed rounds.
constexpr int F=48,H=32;
struct History{
    int seen=0,banks=0,early=0;
    double logsum=0;
    void finish(long long pot){
        seen++;
        if(pot){banks++;early+=pot<=160;logsum+=log(double(pot)/200);}
    }
    float rate()const{return (banks-.4f*seen)/(seen+2);}
    float style()const{return logsum/(banks+2);}
    float quick()const{return (early-.2f*seen)/(seen+2);}
};
inline float squash(float x){return x/(1+fabsf(x));}
