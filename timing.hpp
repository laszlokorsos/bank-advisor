constexpr int M=96,L=64;
struct Trace{
    int64_t maxPot=0,minPot=1LL<<45;
    int maxK=-1,minK=200,accepted=0;
    void finish(int64_t lastPot,int k,int64_t bank){
        if(lastPot){maxPot=max(lastPot,maxPot);maxK=max(maxK,k-1);}
        if(bank){minPot=min(minPot,bank);minK=min(minK,k);accepted++;}
    }
};
