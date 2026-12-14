// Game engine, observation builder, replay sampling and policy evaluation.
#include <cmath>
#include <cstdio>
#include <algorithm>
#include <cstdint>
#include <random>
#include <vector>
#include <array>
#include <cassert>
using namespace std;

constexpr int MAX=12,D=4+7*(MAX-1);
struct RNG{
    uint64_t state;
    uint32_t next(){
        uint64_t x=(state+=0x9E3779B97F4A7C15ull);
        x=(x^(x>>30))*0xBF58476D1CE4E5B9ull;
        x=(x^(x>>27))*0x94D049BB133111EBull;
        return (x^(x>>31))>>32;
    }
    int pick(int n){return uint64_t(next())*n>>32;}
    int die(){return 1+pick(6);}
};
#include "head.hpp"
#include "timing.hpp"
struct Game {
    Trace trace[MAX];
    int64_t passed[MAX]={};
    int when[MAX]={};
    #include "timing_inputs.hpp"
    History hist[MAX];
    int64_t won[MAX]={};
    #include "context.hpp"
    int n,left,k;
    int64_t pot,score[MAX]={};
    bool live[MAX];
    void observe(int seat,float* x) const {
        int active=0;
        float scale=60.f*sqrtf(left+1.f);
        x[0]=logf(pot/100.f)*.5f;x[1]=sqrtf(left/14.f);x[2]=(n-2)/10.f;
        float* f=x+4;
        for(int j=0;j<n;j++)if(j!=seat){
            active+=live[j];
            float gap=score[j]-score[seat],t=gap-(live[j]?0:pot);
            f[0]=live[j];f[1]=asinhf(gap/scale);f[2]=asinhf(t/scale);
            f[3]=(gap>0)-(gap<0);f[4]=(t>0)-(t<0);
            f[5]=asinhf(t/pot);f[6]=(t==0);f+=7;
        }
        x[3]=active/float(n-1);
    }
    bool rule(int seat,int code)const{
        if(code>0)return pot>=code;
        if(code>-40)return k>=-code;
        int64_t in=INT64_MIN/2,out=in;
        for(int j=0;j<n;++j)if(j!=seat){
            auto& a=live[j]?in:out;
            a=max(a,score[j]-score[seat]);
        }
        auto deficit=max(in,out-pot);
        switch(code){
            case -50:return !left?deficit<=0:pot>=(deficit>0?135+deficit/(left+1.f):85);
            case -51:return in<0 && out>=in && pot>out;
            case -52:return in<0 && out<pot && (pot>=350 || out>in);
            case -53:return in<0 && pot>out+min(150,30*left);
            case -54:return !left?(in<0&&out<pot):pot>=max<int64_t>(500,deficit+250);
            case -56:return pot>=max<int64_t>(95,245-10*k+deficit/3);
            case -57:return left<3?deficit<0:pot>=(deficit<0?135:415);
            case -58:return (k>=4&&in<0&&pot>out)||pot>=730;
            case -59:return k>=9||pot>max<int64_t>(260,deficit+105);
            case -60:return pot>=120+k*9;
            case -61:return (k>=3&&pot>=210)||pot>=480;
            case -62:return pot>=max<int64_t>(135,deficit+70+left*12);
            case -63:return pot>=((in<0)?185:505);
            case -64:return in<0&&out<pot&&(pot>=225||k>=7);
            case -65:return pot>=max(280,700-k*38);
            case -66:return pot>=(left>4?240:90)&&deficit<=0;
            case -67:return k>=11||pot>=640||(!left&&deficit<0);
            default:return in< -100000000 || pot>=850;
        }
    }
};

#include "correction.hpp"
#include "policy.hpp"
static int opponent(RNG& r,int kind){
    static constexpr int pool[]={40,60,80,100,120,150,180,220,300,400,500,650,800,1000,1200,-1,-2,-4,-6,-8,-10,-50,-50,-51,-52,-53,-54,-55};
    static constexpr int mix[]={40,60,80,100,120,150,180,220,300,400,-1,-2,-3,-4,-6,-8,-50,-50,-50,-50};
    static constexpr int high[]={275,350,425,475,575,675,775,875};
    static constexpr int varied[]={-51,-52,-53,-54,-55,175,325,750,-50,-7};
    if(kind==1)return mix[r.pick(size(mix))];
    if(kind==2)return high[r.pick(size(high))];
    if(kind==3)return varied[r.pick(size(varied))];
    if(kind==4){ // evaluation only
        static constexpr int novel[]={-5,-9,95,205,380,610,920,-56,-57,-58,-59};
        return novel[r.pick(size(novel))];
    }
    if(kind==5){
        // New strategies reserved for final evaluation
        static constexpr int test[]={-60,-61,-62,-63,-64,-65,-66,-67};
        return test[r.pick(size(test))];
    }
    if(kind==6){const int early[]={40,60,80,100,120,150,180,220,300,400};return early[r.pick(size(early))];}
    if(kind==7){const int waits[]={-1,-2,-3,-4,-6,-8};return waits[r.pick(size(waits))];}
    if(kind==8){const int novel[]={55,75,95,135,155,175,205,255,315,-2,-3,-5,-7,-9,-56,-57};return novel[r.pick(size(novel))];}
    if(kind==9)return -50;
    return pool[r.pick(size(pool))];
}
struct Table{
    uint64_t key;
    int codes[MAX];
    const vector<Policy>& nets;
    struct Branch{
        Game snapshot;
        RNG dice;
        bool moves[MAX];
        float row[M];
        int rate;
    };
    // Select before the dice are revealed. Two trajectories share future dice by round.
    float play(Game &a,RNG *sampler,vector<Branch>* buffer,Branch* fork=nullptr)const{
        int n=a.n;
        for(int rd=fork?14-a.left:0;rd<15;++rd){
            RNG dice{key^uint64_t(rd)};
            if(fork)dice=fork->dice;
            else{
                a.left=14-rd;a.k=a.pot=0;fill_n(a.live,n,true);fill_n(a.won,n,0);fill_n(a.passed,n,0);
                for(int i=0;i<3;i++){int v=dice.die()+dice.die();a.pot+=v==7?70:v;}
            }
            while(true){
                bool bank[MAX]={};
                if(fork){
                    copy_n(fork->moves,n,bank);bank[0]=!bank[0];fork=nullptr;
                }else{
                    float z[M],delta=0;
                    for(int j=0;j<n;j++)if(a.live[j]){
                        if(codes[j]<=-100){
                            auto &p=nets[-100-codes[j]];
                            float d=p.margin(a,j,(sampler&&j==0)?z:nullptr);
                            if(j==0)delta=d;
                            bank[j]=d>=0;
                            if(!p.head.empty()&&!a.left){
                                if(!p.refine.empty()&&a.n>=2){
                                    bool solo=true;
                                    for(int i=0;i<n;i++)if(i!=j&&a.live[i])solo=false;
                                    if(solo)bank[j]=zeroLoss(a,j)>0;
                                }
                                if(zeroLoss(a,j)!=0)bank[j]=zeroLoss(a,j)>0;
                            }
                        }else bank[j]=a.rule(j,codes[j]);
                    }
                    if(sampler&&a.live[0]){
                        bool close=fabsf(delta)<(nets[0].head.empty()?.006f:.16f);
                        int chance=5+29*close+15*(a.left<=3)+14*(a.pot>=250)+36*(z[50]>.4f||z[48]>.4f);
                        if(sampler->pick(1000)<chance){
                            auto &b=buffer->emplace_back();
                            b.snapshot=a;b.dice=dice;b.rate=chance;
                            copy_n(bank,n,b.moves);copy_n(z,M,b.row);
                        }
                    }
                }
                int rem=0;
                for(int j=0;j<n;j++){
                    if(a.live[j]){a.when[j]=a.k+!bank[j];if(!bank[j])a.passed[j]=a.pot;}
                    if(bank[j]){a.score[j]+=a.pot;a.live[j]=false;a.won[j]=a.pot;}
                    rem+=a.live[j];
                }
                if(!rem)break;
                int x=dice.die(),y=dice.die();
                if(x+y==7)break;
                a.pot=x==y?a.pot*2:a.pot+x+y;
                ++a.k;
            }
            for(int j=0;j<n;j++){a.hist[j].finish(a.won[j]);a.trace[j].finish(a.passed[j],a.when[j],a.won[j]);}
        }
        auto high=*max_element(a.score,a.score+n);
        return (a.score[0]==high)?1.f/count(a.score,a.score+n,high):0;
    }
    static int zeroLoss(const Game& a,int seat){
        // A banked score above our potential total rules out winning by banking.
#ifndef REPLAY_TRAINING
        bool sole=true,tie=false;
        for(int i=0;i<a.n;i++)if(i!=seat){
            if(a.live[i])sole=false;
            else if(a.score[i]>a.score[seat]+a.pot)return -1;
            else if(a.score[i]==a.score[seat]+a.pot)tie=true;
        }
        return sole&&!tie?1:0;
#else
        // Match archived collection on the rare case of both a banked tie and a higher bank.

        bool solo=true;
        for(int i=0;i<a.n;i++)if(i!=seat){
            if(a.live[i])solo=false;
            else if(a.score[i]>=a.score[seat]+a.pot) return a.score[i]>a.score[seat]+a.pot?-1:0;
        }
        return solo?1:0;
#endif
    }
};
int main(int argc,char** argv){
    if(argc<8)return 2;
    int mode=atoi(argv[1]),seed=atoi(argv[2]),games=atoi(argv[3]),n=atoi(argv[4]),kind=atoi(argv[5]);
    assert(n>=2&&n<=MAX);
    FILE* f=fopen(argv[6],"wb");assert(f);
    RNG policy{uint64_t(seed)*641+1},sampling{uint64_t(seed)*619+2};
    vector<Policy> nets;
    for(int arg=7;arg<argc;arg++)nets.emplace_back(argv[arg]);
    vector<Table::Branch> forks;
    for(int g=0;g<games;++g){
        Game a{};a.n=n;
        Table t{(uint64_t(seed)<<34)^(uint64_t(g)<<6),{},nets};
        int group=mode==1?kind:policy.pick(4);
        for(int j=0;j<n;++j)t.codes[j]=opponent(policy,group);
        t.codes[0]=-100;
        if(mode==1){
            if(nets.size()>1)t.codes[1]=-101;
        }else{
            if(n==4 && policy.pick(100)<46)t.codes[1]=-101; // specialist
            else if(policy.pick(100)<33)t.codes[1]=-101-(n==4)-policy.pick(nets.size()-1-(n==4));
            if(n>=4 && policy.pick(100)<10)t.codes[2]=-101-(n==4)-policy.pick(nets.size()-1-(n==4));
        }
        forks.clear();
        float result=t.play(a,mode==1?nullptr:&sampling,&forks);
        if(mode==1){
            auto high=*max_element(a.score,a.score+n);
            float share=1.f/count(a.score,a.score+n,high),p[MAX];
            for(int j=0;j<n;j++)p[j]=(a.score[j]==high)*share;
            assert(fwrite(p,sizeof(float),n,f)==size_t(n));
        }else{
            for(auto &b:forks){
                float other=t.play(b.snapshot,nullptr,nullptr,&b);
                float pay=(result-other)*(b.moves[0]?1:-1);
                float y[]={pay,float(b.rate)};
                assert(fwrite(b.row,4,M,f)==M);
                assert(fwrite(y,4,2,f)==2);
            }
        }
    }
    fclose(f);
    return 0;
}
