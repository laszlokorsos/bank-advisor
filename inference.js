// Graph shared across 2–12 seats. One row per rival, no padding.
const net=__WEIGHTS__;
function dense(x,k){
 const w=net.p[k],y=net.p[k+1].slice();
 for(let i=0;i<x.length;i++)for(let j=0;j<y.length;j++)y[j]+=x[i]*w[i][j];
 return k===8?y:y.map(z=>net.silu?z/(1+Math.exp(-Math.min(60,Math.max(-60,z)))):Math.max(0,z));
}
function backbone(rd,pot,scores,out){
 const n=scores.length,left=15-rd,scale=60*Math.sqrt(left+1);
 const mean=Array(32).fill(0),peak=Array(32).fill(-Infinity);
 let active=0;
 for(let i=1;i<n;i++){
  const g=scores[i]-scores[0], t=g-(out[i]?pot:0);
  const obs=[+!out[i],Math.asinh(g/scale),Math.asinh(t/scale),Math.sign(g),Math.sign(t),Math.asinh(t/pot),+(t===0)];
  active+=+!out[i];
  const h=dense(dense(obs.slice(0,net.dim),0),2);
  for(let j=0;j<32;j++){mean[j]+=h[j]/(n-1);peak[j]=Math.max(peak[j],h[j])}
 }
 const x=[Math.log(pot/100)*.5,Math.sqrt(left/14),(n-2)/10,active/(n-1),...mean,...peak];
 return dense(dense(dense(x,4),6),8);
}
const squash=x=>x/(1+Math.abs(x));
function stats(h=[]){
 const observed=h.filter(x=>x!=null),banked=observed.filter(x=>x>0),s=observed.length,b=banked.length;
 const meanLog=banked.reduce((v,p)=>v+Math.log(p/200),0);
 return [(b-.4*s)/(s+2),meanLog/(b+2),(banked.filter(x=>x<=160).length-.2*s)/(s+2),+(s===0)];
}
function predict(rd,pot,scores,out,rolls=3,history=[],traces=[],won=[],adapt=true){
 const [b,r]=backbone(rd,pot,scores,out),delta=b-r;
 const n=scores.length,cnt=n-1,left=15-rd,scale=60*Math.sqrt(left+1),risk=Math.min(Math.max(rolls-3,0)/8,2);
 const potlog=.5*Math.log(pot/100),late=1/(1+left),table=(n-2)/10;
 let inc=-(2**55),cash=inc,act=0,near=0,ties=0;
 let all=[0,0,0,0],top=[0,0,0];
 for(let i=1;i<n;i++){
  const gap=scores[i]-scores[0],h=stats(history[i]);
  all=all.map((x,j)=>x+h[j]/cnt);
  if(out[i]){cash=Math.max(cash,gap);continue}
  act++;near+=+(gap>=-pot);
  if(gap>inc){inc=gap;top=[0,0,0];ties=0}
  if(gap===inc){top=top.map((x,j)=>x+h[j]);ties++}
 }
 const def=cash-pot,best=Math.max(inc,def),lead=+(best<0),behind=+(best>0),solo=+(act===0);
 const x=[
  squash(delta*45),squash(delta*250),potlog,Math.sqrt(left/14),risk,table,act/cnt,late,
  solo,+(act<cnt),lead,behind,+(best===0),+(inc===0),+(cash===pot),near/cnt,
  squash(inc/scale),squash(def/scale),squash(best/scale),squash(inc/pot),
  squash(def/pot),squash(best/pot),squash(Math.max(cash,inc)/pot),squash(inc/12),
  squash(def/12),squash(best/12),squash((inc+pot)/scale),squash(cash/scale),
  +(inc<0),+(cash<0),+(inc+pot<0),+(left===0),
  ...all,...top.map(v=>v/Math.max(1,ties)),+(act===1),
  lead*potlog,lead*risk,solo*potlog,late*lead,late*behind,table*lead,
  squash((best+7)/7),squash((inc+7)/7)
 ];
 const [w,bias,v,c]=net.head;
 const hidden=bias.slice();
 for(let j=0;j<48;j++)for(let k=0;k<32;k++)hidden[k]+=w[j][k]*x[j];
 const margin=hidden.reduce((a,f,j)=>a+Math.max(f,0)*v[j],c[0]+.25*x[1]);
 const z=timing(x,margin,rd,pot,scores,out,rolls,history,traces);
 const [input,offset,proj,last]=net.timing;
 const layer=offset.slice();
 for(let j=0;j<96;j++)for(let k=0;k<64;k++)layer[k]+=input[j][k]*z[j];
 const early=Math.min(1,Math.max(0,(x[34]+.1)*4));
 const [g0,g1,g2,g3,g4]=net.gate;
 const offsetScore=g0+g1*early+g2*x[5]+g3*x[35];
 return layer.reduce((a,f,j)=>a+Math.max(f,0)*proj[j],last[0])+offsetScore+(net.mult+g4*(1-early))*margin+(adapt?earlyFactor(scores,out,history,traces,won)*correction(z,act):0);
}
function timing(x,margin,rd,pot,scores,out,rolls,history,traces){
 const low=-1e12,k=rolls-3,scale=100*Math.sqrt(16-rd);
 let best=low,cash=low,alive=0;
 for(let i=1;i<scores.length;i++){
  const gap=scores[i]-scores[0];
  if(out[i])cash=Math.max(cash,gap);
  else{best=Math.max(best,gap);alive++}
 }
 let highest=low,maybe=low,bank=low,none=1,near=0,danger=0,stay=0,wait=0,prop=0,highP=0,second=low;
 const top=Array(12).fill(0),mean=top.slice(),bound=x=>Math.min(1,Math.max(0,x));
 let ties=0;
 for(let i=1;i<scores.length;i++)if(!out[i]){
  const gap=scores[i]-scores[0],hist=(history[i]||[]).filter(v=>v!=null);
  const freq=(hist.filter(v=>v>0).length+.7)/(hist.length+2);
  let maxPot=0,minPot=2**45,maxK=-1,minK=200,accepted=0;
  for(const [passed,turn,amount] of (traces[i]||[])){
   if(passed){maxPot=Math.max(maxPot,passed);maxK=Math.max(maxK,turn-1)}
   if(amount){minPot=Math.min(minPot,amount);minK=Math.min(minK,turn);accepted++}
  }
  const ps=+(maxPot<minPot),ks=+(maxK<minK);
  const pbank=accepted&&ps?bound((pot-maxPot)/(minPot-maxPot)):0;
  const kbank=accepted&&ks?bound((k-maxK)/(minK-maxK)):0;
  const pred=(ps||ks)?(pbank+kbank)/(ps+ks):0;
  const u=[pred,pbank,kbank,+(ps&&accepted>0),+(ks&&accepted>0),accepted?squash((pot-minPot)/pot):0,
    squash((pot-maxPot)/pot),accepted?squash((k-minK)/3):0,squash((k-maxK)/3),freq,stats(hist)[1],+(accepted===0)];
  for(let j=0;j<12;j++){if(gap===best)top[j]+=u[j];mean[j]+=u[j]}
  if(gap===best)ties++;else second=Math.max(second,gap);
  if(pred<.95)highest=Math.max(highest,gap);
  if(pred<.5)maybe=Math.max(maybe,gap);else bank=Math.max(bank,gap);
  none*=pred;stay+=1-pred;near+=(gap>=-12)*(1-pred);danger+=(gap+pot>0)*(1-pred);wait+=(gap+pot>0)*pred;
  prop=Math.max(prop,pred);highP=Math.max(highP,(1-pred)*freq);
 }
 return [...x,...top.map(a=>a/Math.max(1,ties)),...mean.map(a=>a/Math.max(1,alive)),
  squash(margin*4),squash(margin*15),none,prop,squash(highest/scale),squash(maybe/scale),squash(bank/scale),
  +(highest<0),+(maybe<0),+(highest+pot<=0),squash(near),squash(danger),squash(wait),squash(stay),highP,squash(second/scale),
  squash((best+pot-cash)/scale),maybe===low&&cash===low?0:squash((maybe+pot-cash)/scale),squash((cash-pot)/50),squash((best+pot)/50),
  squash((best+2*pot)/scale),squash((cash-2*pot)/scale),+(cash>best+pot),+(best+pot>0)];
}
// Evidence from completed rounds and publicly logged banks only.
function earlyFactor(scores,out,history,traces,won){
 if(scores.length!==4)return 0;
 const [threshold,one,two,three]=net.edge.slice(32);
 let count=0;
 for(let i=1;i<4;i++){
  const past=(history[i]||[]).filter(v=>v!=null);
  let maxPot=0,minPot=Infinity,maxK=-1,minK=200;
  for(const [passed,k,amount] of (traces[i]||[])){
   if(passed){maxPot=Math.max(maxPot,passed);maxK=Math.max(maxK,k-1)}
   if(amount){minPot=Math.min(minPot,amount);minK=Math.min(minK,k)}
  }
  const seen=minPot<=threshold&&(past.some(p=>p>0&&p<=160)||maxPot<minPot||maxK<minK||past.filter(p=>p>0).length*2>=past.length);
  if(seen||(out[i]&&won[i]>0&&won[i]<=threshold))count++;
 }
 return [0,one,two,three][count];
}
function correction(x,m){
 const logp=squash(x[2]),late=x[7],lead=x[10],roll=x[4]-.5;
 const u=[+(m>2),+(m===2),+(m===1),+(m===0),logp,late,lead,roll,
  x[18],x[21],x[12],x[34]*3,x[32]*3,x[36]*2,x[37],x[48],
  lead*logp,lead*late,lead*roll,lead*x[20],x[39]*logp,x[39]*x[10],x[39]*x[19],x[39]*x[29],
  x[8]*logp,x[8]*x[10],x[8]*x[21],x[8]*late,x[27],x[20],x[19],x[7]*x[19]];
 return u.reduce((a,b,i)=>a+b*net.edge[i],0);
}
