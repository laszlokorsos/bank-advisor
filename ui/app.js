"use strict";
const $=id=>document.getElementById(id);
const paths={
 plus:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18',arrow:'M4 12h16m-6-6 6 6-6 6',right:'m9 6 6 6-6 6',
 undo:'M4 4v7h7M4 11a8 8 0 1 1 2 7',
 history:'M3 5v6h6M3 11a9 9 0 1 1 2.5 7.3M12 7v5l3 2',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9v.3',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9.3 9a2.8 2.8 0 1 1 4 2.6Q12 12 12 14m0 3v.1',
 users:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3a4 4 0 0 1 0 8m2 4a4 4 0 0 1 4 4v2',
 edit:'m15 5 4 4M4 16 17 3a2.8 2.8 0 0 1 4 4L8 20l-5 1Z',
 crown:'M3 6l5 4 4-7 4 7 5-4-2 11H5ZM6 21h12',
 stars:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Zm9-2v6m-3-3h6m-3 13v4m-2-2h4',
 die:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.3m7.5 8h.3m-4-4h.3',
 dice:'M4 10h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2v-8q0-2 2-2Zm3-3 1-4q.4-2 2.4-1.4L21 5q1.7.6 1 2.6L19 17q-.5 1.6-2 .9M6 14h.2M10 18h.2M14.5 7.2h.2M18 10h.2',
 coin:'M3 6a7 3 0 1 1 14 0 7 3 0 1 1-14 0M3 6v4q0 3 7 3M3 10v4q0 3 5 3M17 6v3m5 6.5a6 6 0 1 1-12 0 6 6 0 1 1 12 0M16 13v5',
 check:'m4 12 5 5L20 6',save:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-15 0 3.5 3.5L17 9',
 flag:'M5 22V4q4-3 8-1t8 0v10q-4 2-8 0t-8 1'
};
function svg(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'}
function icon(k){return '<i>'+svg(k)+'</i>'}
document.querySelectorAll('i[data-i]').forEach(i=>i.innerHTML=svg(i.dataset.i));
function face(n){
 const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1];
 return '<svg class="face" viewBox="0 0 36 36" aria-hidden="true" fill="currentColor">'+dots.map(i=>'<circle cx="'+(8+10*(i%3))+'" cy="'+(8+10*Math.floor(i/3))+'" r="'+(n===1?4.1:3.35)+'"/>').join('')+'</svg>';
}
const fmt=n=>n.toLocaleString('en-US');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const opening={rd:1,pot:0,rolls:0,names:['You','Player 2','Player 3','Player 4'],scores:[0,0,0,0],out:[false,false,false,false],ended:'',won:[0,0,0,0],adapt:true};
const storeKey='bank-advisor-v1';
function first(s,text){return [{s,event:{text,side:'Roll '+s.rolls,icon:'flag'}}]}
let timeline=first(opening,'Game started'),storage=true,choice=[0,0];
try{
 const raw=JSON.parse(localStorage.getItem(storeKey));
 if(Array.isArray(raw)&&raw.length&&raw.at(-1).s?.scores?.length>=2&&raw.at(-1).s.scores.length<=12)timeline=raw;
}catch(e){storage=false}
const current=()=>timeline.at(-1).s;
function initAnalytics(){
 if(!['https://bank.korsos.com','https://bank-advisor.vercel.app'].includes(location.origin))return;
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
 try{
  if(localStorage.getItem('va-disable'))return;
  window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
  // One page. Never forward query strings or URL fragments.
  window.va('beforeSend',event=>({...event,url:location.origin+'/'}));
  const script=document.createElement('script');
  script.async=true;
  script.src='/_vercel/insights/script.js';
  document.head.appendChild(script);
  return true;
 }catch{return false}
}
const analyticsEnabled=initAnalytics();
function trackProgress(s){
 if(!analyticsEnabled||!s.rolls)return;
 // The first row survives undo and reload, and is replaced on New game.
 const seen=timeline[0].milestones??=[];
 function once(name){
  if(seen.includes(name))return;
  seen.push(name);
  try{window.va('event',{name,data:{players:s.names.length}})}catch{}
 }
 once('Game Started');
 if(s.rolls>=3&&!s.ended&&!s.out[0])once('Recommendation Shown');
 if(s.rd===15&&s.ended)once('Game Completed');
}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify(timeline));storage=true}catch(e){storage=false}
}
function commit(s,event){
 timeline.push({s,event});trackProgress(s);save();choice=[0,0];render();$('status').textContent=event.text;
}
function undo(){
 if(timeline.length>1){timeline.pop();save();choice=[0,0];render();$('status').textContent='Last action undone'}
}
// Use the same rules for the proposed pot and the recorded result.
function rollResult(s,a,b){
 const sum=a+b;
 if(s.rolls<3){
  const points=sum===7?70:sum;
  return {pot:s.pot+points,text:sum===7?'Opening seven · +70':'Safe roll · +'+points};
 }
 if(sum===7)return {pot:0,text:'Seven · Bust',bust:true};
 if(a===b)return {pot:s.pot*2,text:'Doubles · ×2',double:true};
 return {pot:s.pot+sum,text:'Roll · +'+sum};
}
function record(){
 const s=structuredClone(current());
 if(!choice[0]||!choice[1]||s.ended)return;
 const roll=rollResult(s,...choice);
 if(s.rolls>=3){
   s.passed??=s.names.map(()=>0);
   s.out.forEach((o,i)=>{if(!o)s.passed[i]=s.pot});
 }
 s.rolls++;
 s.pot=roll.pot;
 if(roll.bust)s.ended='bust';
 commit(s,{text:roll.text,dice:choice,side:'Pot '+fmt(s.pot)});
}
function bank(i){
 const s=structuredClone(current());
 if(s.ended||s.out[i]||s.rolls<3)return;
 s.turn??=s.names.map(()=>null);s.turn[i]=s.rolls-3;
 s.out[i]=true;s.scores[i]+=s.pot;s.won[i]=s.pot;
 if(s.out.every(Boolean))s.ended='all';
 commit(s,{text:s.names[i]+' banked '+fmt(s.pot),side:fmt(s.scores[i])+' pts',icon:'coin'});
}
function advance(){
 const s=structuredClone(current());
 if(!s.ended||s.rd===15)return;
 s.history=s.names.map((_,i)=>[...(s.history?.[i]||[]),s.won[i]]);
 s.traces=s.names.map((_,i)=>{
   const prev=s.traces?.[i]||[],k=s.out[i]?s.turn?.[i]:s.rolls-3;
   return k==null||s.won[i]==null?prev:[...prev,[s.passed?.[i]||0,k,s.won[i]]];
 });
 s.turn=null;s.passed=null;
 s.rd++;s.pot=0;s.rolls=0;s.out.fill(false);s.won.fill(0);s.ended='';
 commit(s,{text:'Round started',icon:'flag',side:'Safe rolls'});
}
function result(s){
 const best=Math.max(...s.scores);
 const leaders=s.names.filter((n,i)=>s.scores[i]===best);
 if(leaders.length>3)return leaders.length+' players tie at '+fmt(best)+' points';
 if(leaders.length>1)return leaders.join(' & ')+' tie at '+fmt(best);
 return leaders[0]+(leaders[0].toLowerCase()==='you'?' win':' wins')+' with '+fmt(best)+' points';
}
function advice(s){
 if(s.ended){
  if(s.rd===15)return ['Final result','Game over',result(s), 'gold'];
  return ['Round '+s.rd+' complete',s.ended==='all'?'All banked':'Bust',s.ended==='all'?'Everyone secured their points.':'Only banked points carry over.',s.ended==='all'?'mint':'#ff9bae'];
 }
 if(s.out[0])return ['Your status','Banked','Your total is '+fmt(s.scores[0])+'. Keep logging rolls.', 'gold'];
 if(s.rolls<3)return ['Safe roll '+(s.rolls+1)+' of 3','Roll','Banking opens after roll 3.','mint'];
 const q=predict(s.rd,s.pot,s.scores,s.out,s.rolls,s.history,s.traces,s.won,s.adapt);
 const total=s.scores[0]+s.pot, best=Math.max(...s.scores.slice(1)),gap=total-best;
 const leader=s.names[s.scores.indexOf(best,1)];
 let action=q>=0?'Bank':'Roll';
 const margin=gap===0?'tied with ':fmt(Math.abs(gap))+(gap>0?' ahead of ':' behind ');
 let why='Banking gives you '+fmt(total)+', '+margin+leader+'.';
 const certain=s.rd===15&&(s.out.slice(1).every(Boolean)||s.out.some((v,i)=>v&&s.scores[i]>total));
 if(certain){
   action=gap>0?'Bank':'Roll';
   why=gap===0?'Banking ties. Five out of six rolls put you ahead.':gap>0?'Bank now to win with '+fmt(total)+' points.':'A banked player has more than '+fmt(total)+'. Rolling keeps you in the game.';
 }
 return [certain?'Final round':'AI recommendation',action,why,action==='Bank'?'gold':'mint',q];
}
function selectDie(i,n){choice[i]=choice[i]===n?0:n;updateDice()}
function lastRoll(s){
 if(!s.rolls)return;
 for(let i=timeline.length-1;i>=0;i--){
  const row=timeline[i];
  if(row.s.rd!==s.rd||row.s.rolls!==s.rolls||row.s.pot!==s.pot)break;
  if(row.event.dice)return row.event.dice;
 }
}
function updateDice(){
 for(let i=0;i<2;i++){
  const group=$('die'+(i+1));
  group.parentElement.classList.toggle('next',!choice[i]&&!!choice[1-i]);
  Array.from(group.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',choice[i]===j+1));
 }
 const [x,y]=choice,s=current();
 const button=$('log'),ready=x&&y&&!s.ended;
 button.disabled=!ready;
 button.classList.remove('bust');
 if(ready){
  const roll=rollResult(s,x,y);
  button.classList.toggle('bust',!!roll.bust);
  button.innerHTML=roll.bust?'Log seven · Bust':(roll.double?'Log doubles':'Log +'+fmt(roll.pot-s.pot))+icon('arrow')+'Pot '+fmt(roll.pot);
 }else button.textContent=x||y?'Choose die '+(x?2:1):'Log roll';
}
function entry(row){
 const {event:e,s}=row;
 const glyph=e.dice?'<div class="pair">'+e.dice.map(face).join('')+'</div>':icon(e.icon);
 return '<div class="event"><small>Round '+s.rd+'</small>'+glyph+esc(e.text)+'<span>'+esc(e.side||'')+'</span></div>';
}
function render(){
 const s=current(),fin=s.ended&&s.rd===15;
 $('round').textContent=s.rd;$('rolls').textContent=s.rolls;
 const dice=lastRoll(s);
 $('last').hidden=!dice;
 if(dice){
  $('last').innerHTML=dice.map(face).join('');
  $('last').setAttribute('aria-label','Last roll: '+dice.join(' and '));
 }
 $('track').innerHTML=Array.from({length:15},(_,i)=>'<b class="'+(i+1<s.rd?'done':i+1===s.rd?'current':'')+'"></b>').join('');
 $('undo').disabled=timeline.length===1;
 const [label,rec,why,tone]=advice(s);
 $('label').textContent=label;$('advice').textContent=rec;$('advice').classList.toggle('small',rec.length>5);
 document.querySelector('.decision').style.setProperty('--tone',tone[0]==='#'?tone:'var(--'+tone+')');
 $('reason').textContent=why;$('pot').textContent=fmt(s.pot);
 $('pot').style.setProperty('--digits',String(s.pot).length);
 $('pot').classList.toggle('wide',s.pot>=1000000);
 $('risk').textContent=s.ended?'Round over':s.rolls<3?'No bust risk':'1 in 6 bust risk';
 $('risk').classList.toggle('risky',s.rolls>=3&&!s.ended);
 $('phase').textContent=s.rolls<3?'7 adds 70':'Doubles ×2';
 $('enter').textContent=s.ended?(fin?'Game recap':'Round recap'):'Enter roll';
 $('summary').hidden=!s.ended;$('picker').hidden=!!s.ended;
 if(s.ended){
  const delta=s.won[0],gap=s.scores[0]-Math.max(...s.scores.slice(1));
  const standing=gap===0?'Tied for first':fmt(Math.abs(gap))+(gap>0?' ahead':' behind');
  $('phase').textContent=fin?'15 rounds':s.out.filter(Boolean).length+' of '+s.names.length+' banked';
  document.querySelector('#summary h3').textContent=fin||delta==null?'Your score: '+fmt(s.scores[0]):delta?'You banked '+fmt(delta)+' points':'You scored 0 this round';
  document.querySelector('#summary p').textContent=(fin||delta==null?'':'Your total is '+fmt(s.scores[0])+' · ')+standing;
  $('advance').innerHTML=(fin?'New game':'Start round '+(s.rd+1))+icon('arrow');
 }
 updateDice();
 const colors=['#bea5ff','#76c3ff','#ffc375','#f399c7'];
 const seats=$('seats');seats.replaceChildren();
 const order=s.names.map((_,i)=>i);
 $('people').textContent=order.length;
 $('rosterTitle').textContent=fin?'Standings':'Players';
 $('format').textContent=order.length+' players · 15 rounds';
 document.querySelector('main').classList.toggle('large',order.length>4);
 if(fin)order.sort((a,b)=>s.scores[b]-s.scores[a]);
 for(let i of order){
  const row=document.createElement('div');row.className='seat';
  const leader=s.scores[i]===Math.max(...s.scores)&&!s.scores.every(p=>p===s.scores[0]);
  const rank=1+s.scores.filter(p=>p>s.scores[i]).length;
  const initial=s.names[i]==='Player '+(i+1)?String(i+1):Array.from(s.names[i])[0].toUpperCase();
  const you=i===0&&s.names[0].toLowerCase()!=='you'?'<small>You</small>':'';
  const badge=fin?'#'+rank:you||esc(initial);
  const gain=!fin&&s.out[i]&&s.won[i]>0?'<small class="gain">+'+fmt(s.won[i])+'</small>':'';
  row.innerHTML='<div class="avatar" style="color:'+colors[i%colors.length]+'">'+badge+'</div><div class="seatname"><span>'+esc(s.names[i])+'</span>'+(fin?you:'')+(leader?icon('crown'):'')+'</div><div class="points"><span class="score">'+fmt(s.scores[i])+'</span>'+gain+'</div>';
  row.title=s.names[i]+' · '+fmt(s.scores[i])+' points';
  if(!fin&&(s.out[i]||s.ended)){
    row.innerHTML+=s.out[i]?'<span class="locked">'+icon('check')+'Banked</span>':'<span class="locked out">Busted</span>';
  }else if(!fin&&s.rolls>=3){
    const b=document.createElement('button');b.type='button';b.textContent='Bank';
    b.setAttribute('aria-label','Bank for '+s.names[i]);b.title='Add '+fmt(s.pot)+' points for '+s.names[i];
    b.onclick=()=>bank(i);row.appendChild(b);
  }
  seats.appendChild(row);
 }
 $('latest').innerHTML=timeline.slice(-3).reverse().map(entry).join('');
 $('full').hidden=timeline.length<=3;
 document.querySelector('.activity').hidden=timeline.length===1;
 $('save').innerHTML=storage?icon('save')+'Saved on this device':'Storage unavailable · session only';
}
function dialog(title,body,submit){
 $('head').textContent=title;$('body').innerHTML=body;
 $('form').onsubmit=e=>{e.preventDefault();if(submit)submit()};
 $('dialog').showModal();$('dialog').scrollTop=0;
}
function explain(){
 const s=current(),[label,rec,why,tone,q]=advice(s);
 let content='<h3>'+rec+'</h3><p>'+esc(why)+'</p>';
 if(q!=null){
  content+='<div class="odds"><h3>If you roll again</h3><div class="oddsBar" aria-hidden="true"></div>'+
   '<div>Regular roll <b>Add 3–11</b><span>4 in 6</span></div>'+
   '<div>Doubles <b>Pot '+fmt(s.pot*2)+'</b><span>1 in 6</span></div>'+
   '<div>Seven <b>Round ends</b><span>1 in 6</span></div></div>';
  if(label!=='Final round')content+='<p>The model aims for first place. It weighs the pot, the standings, who is still in and how many rounds remain.</p>';
  if(s.names.length===4&&s.adapt&&label!=='Final round'){
   const adjusted=earlyFactor(s.scores,s.out,s.history||[],s.traces||[],s.won);
   content+='<p>'+(adjusted?'Early banking detected. The advisor has adjusted this decision using the banks you’ve logged.':'Using the standard model for this decision.')+'</p>';
  }
  if(s.history?.slice(1).some(h=>h.some(v=>v!=null))){
   content+='<h3>Opponent history</h3><table><thead><tr><th>Player</th><th>Banked</th><th>Avg. pot</th></tr></thead><tbody>';
   s.names.slice(1).forEach((name,i)=>{
    const h=(s.history[i+1]||[]).filter(x=>x!=null),banks=h.filter(v=>v>0);
    content+='<tr><td>'+esc(name)+'</td><td>'+(h.length?banks.length+' of '+h.length:'—')+'</td><td>'+(banks.length?fmt(Math.round(banks.reduce((a,b)=>a+b,0)/banks.length)):'—')+'</td></tr>';
   });
   content+='</tbody></table><p>Only completed rounds with known outcomes count. The advisor compares the largest pot each opponent passed up with the smallest pot they banked. It also checks whether they tend to wait a fixed number of rolls.</p>';
  }
 }else if(s.out[0]&&!s.ended)content+='<p>Log remaining rolls and banks until the round ends. Advice resumes when you can decide again.</p>';
 else if(!s.ended)content+='<p>Banking becomes available after three safe rolls. You’ll see the model’s recommendation then.</p>';
 dialog('Decision details',content);
}
function setup(fresh){
 const s=current();
 let body='<p>'+(fresh?'Set up 2–12 players for 15 rounds. Starting over replaces the saved game.':'Include points already banked in each score.')+'</p>';
 const num=(label,key,val,min,max)=>'<label>'+label+'<input id="'+key+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" required value="'+val+'"></label>';
 if(!fresh)body+='<div class="fields">'+num('Round','er',s.rd,1,15)+num('Rolls so far','en',s.rolls,0,10000)+num('Pot','ep',s.pot,0,999999999)+'</div>';
 body+='<div class="count"><label for="count">Players at the table</label><div><button type="button" id="less" aria-label="Remove last player">−</button><select id="count" aria-label="Number of players">'+Array.from({length:11},(_,i)=>'<option'+(i+2===s.names.length?' selected':'')+'>'+(i+2)+'</option>').join('')+'</select><button type="button" id="more" aria-label="Add player">+</button></div></div>';
 body+='<div class="fields columns" aria-hidden="true"><span class="name">Name</span>'+(!fresh?'<span>Score</span><span class="check">Banked</span>':'')+'</div>';
 Array.from({length:12},(_,i)=>s.names[i]||('Player '+(i+1))).forEach((name,i)=>{
  const seat=i?'Player '+(i+1):'Your';
  body+='<div class="fields roster"><label class="name"><small>'+(i?i+1:'You')+'</small><input aria-label="'+seat+' name" required maxlength="18" id="name'+i+'" value="'+esc(name)+'"></label>';
  if(!fresh)body+=num('<span class="sr">'+seat+' score</span>','score'+i,s.scores[i]??0,0,999999999)+'<label class="check"><input aria-label="'+seat+' banked" id="out'+i+'" type="checkbox" '+(s.out[i]?'checked':'')+'></label>';
  body+='</div>';
 });
 body+='<label class="adapt" id="adaptive"><input type="checkbox" id="adapt" '+(s.adapt?'checked':'')+'><span>Adapt to early banking<small>Use opponents’ past banks to adjust advice.</small></span></label>';
 body+='<div class="submitBar"><div id="err" role="alert"></div><button class="primary">'+(fresh?'Start new game':'Save changes')+'</button></div>';
 dialog(fresh?'New game':'Edit game',body,()=>{
   const ids=Array.from({length:+$('count').value},(_,i)=>i),names=ids.map(i=>$('name'+i).value.trim());
   const error=t=>$('err').textContent=t;
   if(names.some(n=>!n)||new Set(names.map(n=>n.toLowerCase())).size!==ids.length)return error('Give each player a different name.');
   const v={names,adapt:$('adapt').checked,rd:fresh?1:+$('er').value,rolls:fresh?0:+$('en').value,pot:fresh?0:+$('ep').value,
      scores:ids.map(i=>fresh?0:+$('score'+i).value),out:ids.map(i=>!fresh&&$('out'+i).checked),won:ids.map(()=>0),ended:''};
   if(!fresh&&s.rd===v.rd){
     v.traces=names.map((name,i)=>s.names[i]===name?s.traces?.[i]||[]:[]);
     v.passed=names.map((name,i)=>s.names[i]===name&&s.out[i]===v.out[i]&&s.rolls===v.rolls&&s.pot===v.pot?s.passed?.[i]||0:0);
     v.turn=names.map((name,i)=>s.names[i]===name&&s.out[i]&&v.out[i]&&s.scores[i]===v.scores[i]?s.turn?.[i]??null:null);
     v.history=names.map((name,i)=>s.names[i]===name?s.history?.[i]||[]:[]);
     v.won=names.map((name,i)=>v.out[i]?(name===s.names[i]&&s.out[i]&&v.scores[i]===s.scores[i]?s.won[i]:null):0);
   }else v.won=v.out.map(o=>o?null:0);
   if(v.rolls<3&&v.out.some(Boolean))return error('Players can bank after the third roll.');
   if(!v.rolls&&v.pot!==0)return error('Start a round with a pot of zero.');
   if(v.rolls>0&&v.pot<2*Math.min(v.rolls,3)&&!(v.rolls>3&&v.pot===0))return error('Check the pot and number of rolls.');
   if(v.out.every(Boolean))v.ended='all';
   else if(v.rolls>3&&v.pot===0)v.ended='bust';
   if(fresh){
     timeline=first(v,'Game started');choice=[0,0];save();render();
   }else commit(v,{text:'Game updated',icon:'edit',side:'Pot '+fmt(v.pot)});
   $('dialog').close();
 });
 function resize(){
  const count=+$('count').value;
   $('adaptive').hidden=count!==4;
  document.querySelectorAll('.roster').forEach((row,i)=>{
   row.hidden=i>=count;
   row.querySelectorAll('input').forEach(input=>input.disabled=row.hidden);
  });
  $('less').disabled=count<=2;$('more').disabled=count>=12;
 }
 $('count').onchange=resize;
 $('body').querySelectorAll('input:not([type=checkbox])').forEach(input=>{
  input.addEventListener('focus',()=>input.select());
 });
 $('less').onclick=()=>{$('count').value=+$('count').value-1;resize()};
 $('more').onclick=()=>{$('count').value=+$('count').value+1;resize()};
 resize();
}
for(let i=0;i<2;i++)for(let n=1;n<=6;n++){
 const b=document.createElement('button');b.innerHTML=face(n);b.setAttribute('aria-label','Die '+(i+1)+', '+n);b.onclick=()=>selectDie(i,n);$('die'+(i+1)).appendChild(b);
}
$('new').onclick=()=>setup(true);$('edit').onclick=()=>setup(false);
$('close').onclick=()=>$('dialog').close();
$('undo').onclick=undo;$('log').onclick=record;$('info').onclick=explain;
$('advance').onclick=()=>current().rd===15?setup(true):advance();
$('full').onclick=()=>dialog('Game log',timeline.slice().reverse().map(entry).join(''));
$('help').onclick=()=>dialog('How to play','<h3>Follow your physical dice</h3><p>Choose New game to set 2–12 players, or Edit game to change the current table. Reducing the count removes players from the end of the list.</p><p>Choose one face in each row. Check the preview, then tap the log button. The last pair appears beside the roll count. On a keyboard, type both numbers and press Enter. Use Undo or press Z to reverse the last move.</p><h3>First three rolls</h3><p>Add the dice to the shared pot. A seven adds 70, and doubles count at face value.</p><h3>Bank or roll</h3><p>After three rolls, check the recommendation before anyone announces a decision. Tap Bank beside every player who cashes out. Each receives the full pot and sits out until the next round. The pot stays in play for everyone else.</p><p>Once you mark a player banked, the advisor treats them as already out. For simultaneous decisions, use the call shown before you start marking banks.</p><h3>Risk phase</h3><p>Doubles double the pot. A seven ends the round, and unbanked players get zero. Any other roll adds its sum. You can keep logging rolls after banking.</p><h3>Finish</h3><p>Play 15 rounds. Highest total wins. Names, scores and rolls stay in this browser. Tap the recommendation label to see the odds for your next roll and review past banks. Starting a new game or editing the round number clears opponent history. Editing a name resets that seat’s history.</p>'+(analyticsEnabled?'<h3>Privacy</h3><p>Vercel counts visits and game milestones on this site. Each milestone includes only the player count. Enable Global Privacy Control or Do Not Track in your browser to opt out.</p>':''));
document.addEventListener('keydown',e=>{
 if($('dialog').open||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if(e.key.toLowerCase()==='z'){undo();return}
 if(current().ended)return;
 if(/^[1-6]$/.test(e.key)){
  e.preventDefault();if(choice[0]&&choice[1])choice=[0,0];
  selectDie(choice[0]?1:0,+e.key);
  if(choice[0]&&choice[1])$('log').focus();
 }else if(e.key==='Escape'){choice=[0,0];updateDice()}
});
save();render();
