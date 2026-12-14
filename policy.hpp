// Compiled CPU inference for the set policy, and the archived four-seat model.
struct Policy {
    int dim,silu;
    vector<float> head,refine,gate,extraScore,options;
    vector<float> params;
    Policy(const char* path){
        FILE* f=fopen(path,"rb");assert(f);
        size_t num=fread(&dim,sizeof(int),1,f);assert(num==1);
        num=fread(&silu,sizeof(int),1,f);assert(num==1);
        assert(dim==26||dim==2||dim==3||dim==7);
        params.resize(dim==26?27*64+65*64+65*2:(dim+1)*32+33*32+69*128+129*64+65*2);
        num=fread(params.data(),4,params.size(),f);assert(num==params.size());
        float extra[(F+1)*H+H+1];
        num=fread(extra,4,size(extra),f);
        if(num){assert(num==size(extra));head.assign(extra,extra+num);}
        float extra2[(M+1)*L+L+2];num=fread(extra2,4,size(extra2),f);
        if(num){assert(num==size(extra2));refine.assign(extra2,extra2+num);}
        float opt[5];
        num=fread(opt,4,5,f);if(num){assert(num==5);gate.assign(opt,opt+5);}
        float coef[C];num=fread(coef,4,C,f);
        if(num){assert(num==C);extraScore.assign(coef,coef+C);}
        float args[4];num=fread(args,4,4,f);
        if(num){assert(num==4);options.assign(args,args+4);}
        fclose(f);
    }
    template<int N> void linear(const float* &w,const float* x,int inputs,float* out)const{
        copy_n(w+inputs*N,N,out);
        for(int i=0;i<inputs;i++) {
            if(x[i]!=0)for(int j=0;j<N;j++)out[j]+=x[i]*w[j];
            w+=N;
        }
        w+=N;
        if constexpr(N>2){
            if(silu)for(int j=0;j<N;j++)out[j]/=(1+expf(-min(60.f,max(-60.f,out[j]))));
            else for(int j=0;j<N;j++)out[j]=max(0.f,out[j]);
        }
    }
    void predict(const float* x,int n,float* q)const{
        float pool[68],hidden[128],h[64];
        const float* w=params.data();
        copy_n(x,4,pool);fill_n(pool+4,32,0.f);fill_n(pool+36,32,-1e30f);
        for(int r=0;r<n-1;++r){
            float a[32],b[32];
            w=params.data();
            linear<32>(w,x+4+7*r,dim,a);
            linear<32>(w,a,32,b);
            for(int j=0;j<32;j++){
                pool[4+j]+=b[j];pool[36+j]=max(pool[36+j],b[j]);
            }
        }
        for(int j=4;j<36;j++)pool[j]/=(n-1);
        linear<128>(w,pool,68,hidden);
        linear<64>(w,hidden,128,h);
        linear<2>(w,h,64,q);
    }
    float margin(const Game& a,int seat,float *row=nullptr)const{
        float x[D],q[2];a.observe(seat,x);
        if(dim==26){
            assert(a.n==4);
            float raw[26]={x[0],min(a.k/8.f,2.f),x[1],float(a.left==0),1/sqrtf(a.left+1.f)};
            int ids[3]={0,1,2};
            stable_sort(ids,ids+3,[&](int i,int j){return x[6+7*i]>x[6+7*j];});
            for(int j=0;j<3;j++)copy_n(x+4+7*ids[j],7,raw+5+7*j);
            float u[64],v[64];const float* w=params.data();
            linear<64>(w,raw,26,u);linear<64>(w,u,64,v);linear<2>(w,v,64,q);
        }else predict(x,a.n,q);
        float d=q[0]-q[1];
        if(head.empty()&&!row)return d;
        bool collect=row;float ctx[M];if(!row)row=ctx;
        a.context(seat,d,row);
        if(head.empty())return d;
        const float* w=head.data();float h[H];
        linear<H>(w,row,F,h);
        float val=w[H]+.25f*row[1];
        for(int i=0;i<H;i++)val+=h[i]*w[i];
        if(collect||!refine.empty())a.timing(seat,row,val);
        if(refine.empty())return val;
        const float* t=refine.data();float act[L];
        linear<L>(t,row,M,act);
        float adj=t[L];
        for(int i=0;i<L;i++)adj+=act[i]*t[i];
        if(gate.empty())return adj+t[L+1]*val;
        float early=clamp((row[34]+.10f)*4.f,0.f,1.f);
        float noInfo=clamp(row[35],0.f,1.f);
        float shift=gate[0]+gate[1]*early+gate[2]*row[5]+gate[3]*noInfo;
        float mix=t[L+1]+gate[4]*(1-early);
        return adj+shift+mix*val+(extraScore.empty()?0.f:variation(a,seat,row,extraScore.data())*(options.empty()?1.f:factor(a,seat,options.data())));
    }
};
