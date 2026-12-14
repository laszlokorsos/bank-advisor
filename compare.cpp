#define main simulation_main
#include "sim.cpp"
#undef main
int main(int argc,char** argv){
    Policy net(argv[1]);
    int n,round,k;long long pot;
    while(scanf("%d %d %lld %d",&n,&round,&pot,&k)==4){
        Game g{};g.n=n;g.left=15-round;g.pot=pot;g.k=k;
        for(int i=0;i<n;i++){
            int score,banked,count;int got=scanf("%d %d %d",&score,&banked,&count);
            assert(got==3);g.score[i]=score;g.live[i]=!banked;
            for(int j=0;j<count;j++){
                int v;assert(scanf("%d",&v)==1);if(v>=0)g.hist[i].finish(v);
            }
            int m;assert(scanf("%d",&m)==1);
            for(int j=0;j<m;j++){
                int p,w,b;assert(scanf("%d %d %d",&p,&w,&b)==3);
                g.trace[i].finish(p,w,b);
            }
        }
        for(int i=0;i<n;i++){
            int won;assert(scanf("%d",&won)==1);g.won[i]=won;
        }
        float z[M];
        float d=net.margin(g,0,z);
        for(float a:z)printf("%.9g ",a);
        printf("%.9g %d\n",d,round==15?Table::zeroLoss(g,0):0);
    }
}
