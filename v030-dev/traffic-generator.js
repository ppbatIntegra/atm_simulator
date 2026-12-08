'use strict';
window.TrafficGenerator=(()=>{
 const version='GEN-4';
 // ICAO operator codes, configured spoken designators and representative types.
 const roster=[
 ['DLH','Lufthansa','A320 B738 A321'],['KLM','KLM','B738 A321 E195'],['BAW','Speedbird','A319 A320 A321'],['AFR','Air France','A220 A320 A321'],['SAS','Scandinavian','A320 A321'],['THY','Turkish','B738 A321'],['IBE','Iberia','A320 A321'],['AUA','Austrian','A320 E195'],['SWR','Swiss','A220 A320'],['FIN','Finnair','A319 A320 A321'],['LOT','LOT','E195 B738'],['TAP','Air Portugal','A320 A321'],['RYR','Ryanair','B738'],['EZY','Easy','A319 A320 A321'],['EJU','Alpine','A320 A321'],['EIN','Shamrock','A320 A321'],['UAE','Emirates','B77W A388'],['QTR','Qatari','B77W A359'],['ETD','Etihad','B789 A359'],['WZZ','Wizzair','A320 A321'],['VLG','Vueling','A320 A321'],['AEE','Aegean','A320 A321'],['BEL','Beeline','A319 A320'],['EWG','Eurowings','A319 A320'],['NAX','Nor Shuttle','B738'],['ICE','Iceair','B752 B38M'],['AAL','American','B789 B77W'],['UAL','United','B789 B77W'],['DAL','Delta','A333 A359'],['ACA','Air Canada','B789 B77W'],['SIA','Singapore','A359 B77W'],['JAL','Japan Air','B789 B77W'],['ANA','All Nippon','B789 B77W'],['KAL','Korean Air','B789 B77W']];
 const presets={beginner:{rate:8,initial:2,vertical:0,complexity:'low',levelRequests:10,directRequests:15},familiar:{rate:15,initial:3,vertical:10,complexity:'low',levelRequests:20,directRequests:20},intermediate:{rate:25,initial:5,vertical:20,complexity:'moderate',levelRequests:25,directRequests:30},advanced:{rate:40,initial:8,vertical:30,complexity:'high',levelRequests:35,directRequests:40},high:{rate:55,initial:10,vertical:40,complexity:'high',levelRequests:45,directRequests:50}};
 const defaults={rate:20,initial:3,vertical:20,complexity:'moderate',duration:30,seed:'12345',levelRequests:25,directRequests:30,backgroundRate:0};
 function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
 function rng(seed){let x=hash(seed);return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
 const bounded=(x,lo,hi,d)=>Number.isFinite(Number(x))&&x!==''?Math.max(lo,Math.min(hi,Math.round(Number(x)))):d;
 function validate(s={}){return {rate:bounded(s.rate,5,60,20),initial:bounded(s.initial,0,15,3),vertical:bounded(s.vertical,0,60,20),complexity:['low','moderate','high'].includes(s.complexity)?s.complexity:'moderate',duration:['15','30','60','continuous'].includes(String(s.duration))?String(s.duration):'30',seed:String(s.seed??defaults.seed).trim().slice(0,80)||defaults.seed,levelRequests:bounded(s.levelRequests,0,100,25),directRequests:bounded(s.directRequests,0,100,30),backgroundRate:bounded(s.backgroundRate,0,40,0)};}
 function identity(s,manual=false){return 'GEN4-'+hash(JSON.stringify(validate(s))+'|'+(manual?'manual':'auto')).toString(16).padStart(8,'0').toUpperCase();}
 const boundary={ALFA:'W',JULIET:'W',DELTA:'W',BRAVO:'E',KILO:'E',CHARLIE:'E',FOXTROT:'N',HOTEL:'N',GOLF:'S',INDIA:'S'};
 const outward={W:[-1,0],E:[1,0],N:[0,-1],S:[0,1]};
 function routes(base){const out=JSON.parse(JSON.stringify(base.routes));const add=(id,points)=>{const end=base.fixes[points.at(-1)],v=outward[boundary[points.at(-1)]];out[id]=[...points,[v[0]<0?-1:v[0]>0?201:end[0],v[1]<0?-1:v[1]>0?131:end[1]]];};
  add('WM',['JULIET','KILO']);add('WL',['DELTA','CHARLIE']);add('NE',['FOXTROT','BRAVO']);add('NW',['HOTEL','ALFA']);add('SE',['GOLF','CHARLIE']);add('SW',['INDIA','DELTA']);add('WN',['ALFA','ECHO','HOTEL']);add('WS',['DELTA','ECHO','GOLF']);add('ES',['BRAVO','ECHO','INDIA']);add('EN',['CHARLIE','ECHO','FOXTROT']);add('NWE',['HOTEL','ECHO','DELTA']);add('SWE',['GOLF','ECHO','ALFA']);return out;
 }
 const low=['WE','WM','WL'],moderate=[...low,'EW','NS','SN','WSE','ENW','NE','SW'],high=[...moderate,'NW','SE','WN','WS','ES','EN','NWE','SWE'];
 function create(base,settings){
  const s=validate(settings),rand=rng(s.seed),rts=routes(base),pool=s.complexity==='low'?low:s.complexity==='high'?high:moderate;
  const pick=a=>a[Math.floor(rand()*a.length)];
  // Independent seeded permutations per airline. Both traffic streams draw
  // across 100–999, with disjoint reserved subsets and no identifier reuse.
  // Number assignment consumes neither trajectory RNG nor background RNG.
  const numbers=new Map(),centralCursor=new Map(),backgroundCursor=new Map();
  for(const [code] of roster){const nr=rng(s.seed+'|callsign|'+code),p=Array.from({length:900},(_,i)=>100+i);for(let i=p.length-1;i>0;i--){const j=Math.floor(nr()*(i+1));[p[i],p[j]]=[p[j],p[i]];}numbers.set(code,p);}
  function allocate(preferred,background=false){const cursor=background?backgroundCursor:centralCursor,capacity=background?100:800,offset=background?800:0;for(let i=0;i<roster.length;i++){const op=roster[(roster.indexOf(preferred)+i)%roster.length],code=op[0],n=cursor.get(code)||0;if(n>=capacity)continue;cursor.set(code,n+1);return {op,id:code+numbers.get(code)[offset+n]};}return null;}
  const limit=s.duration==='continuous'?Infinity:Number(s.duration)*60,interval=3600/s.rate;
  const initial=[],levels=s.complexity==='low'?[310,330,350,370,390]:s.complexity==='moderate'?[300,310,320,330,340,350,360,370,380,390]:[310,320,330,340,350,360,370];
  function flight(at,assumed=false){
   const allocation=allocate(pick(roster));if(!allocation)return null;const {op,id}=allocation;
   const route=pick(pool),r=rts[route],entry=base.fixes[r[0]],v=outward[boundary[r[0]]],gs=410+Math.floor(rand()*7)*5,ias=260+Math.floor(rand()*7)*5;
   let fl=pick(levels),targetFL=fl;if(rand()*100<s.vertical){const candidates=[fl-60,fl-40,fl+40,fl+60].filter(v=>v>=250&&v<=450);targetFL=pick(candidates);}
   // Start evolving flights within 15 NM of entry, with a pre-existing clearance. Planned profile is seeded.
   const [W,H]=base.bounds,position=[v[0]<0?.5:v[0]>0?W-.5:entry[0],v[1]<0?.5:v[1]>0?H-.5:entry[1]];
   const plan={level:rand()*100<s.levelRequests?{delay:60+Math.floor(rand()*180),delta:pick([-40,-20,20,40])}:null,direct:rand()*100<s.directRequests?{delay:60+Math.floor(rand()*150)}:null};
   const d={id,telephony:op[1],type:pick(op[2].split(' ')),fl,ias,gs,targetFL,route,position,at,assumed,requestPlan:plan};
   if(assumed){const q=base.fixes[r[1]],fraction=.15+rand()*.65;d.position=[entry[0]+(q[0]-entry[0])*fraction,entry[1]+(q[1]-entry[1])*fraction];let tries=0;while(initial.some(a=>Math.abs(a.fl-d.fl)<10&&Math.hypot(a.position[0]-d.position[0],a.position[1]-d.position[1])<7)&&tries++<30){d.fl=pick(levels);d.targetFL=d.fl;const f=.1+rand()*.8;d.position=[entry[0]+(q[0]-entry[0])*f,entry[1]+(q[1]-entry[1])*f];}if(initial.some(a=>Math.abs(a.fl-d.fl)<10&&Math.hypot(a.position[0]-d.position[0],a.position[1]-d.position[1])<5)){for(let l=250;l<=450;l+=10)if(!initial.some(a=>Math.abs(a.fl-l)<10&&Math.hypot(a.position[0]-d.position[0],a.position[1]-d.position[1])<5)){d.fl=d.targetFL=l;break;}}initial.push(d);}
   return d;
  }
  for(let i=0;i<s.initial;i++)flight(0,true);
  // Schedule nominal boundary arrivals, then work backwards to edge appearance.
  // A small pre-positioned pipeline at t=0 avoids a long empty start.
  let arrival=125,serialArrival=0;const queue=[];
  function prepare(){if(arrival>=limit)return false;const nominal=arrival;arrival+=interval*(.8+.4*rand());const d=flight(0);if(!d)return false;const q=base.fixes[rts[d.route][0]],lead=Math.hypot(d.position[0]-q[0],d.position[1]-q[1])*3600/d.gs;d.nominalEntry=nominal;d.at=nominal-lead;d.order=serialArrival++;queue.push(d);return true;}
  function next(){if(!queue.length&&!prepare())return null;queue.sort((a,b)=>a.at-b.at||a.order-b.order);while(arrival-550<queue[0].at&&prepare())queue.sort((a,b)=>a.at-b.at||a.order-b.order);const d=queue.shift();if(d.at<0){const elapsed=-d.at,q=base.fixes[rts[d.route][0]],f=Math.min(.99,elapsed*d.gs/3600/Math.hypot(q[0]-d.position[0],q[1]-d.position[1]));d.position=d.position.map((v,i)=>v+(q[i]-v)*f);const remaining=Math.hypot(d.position[0]-q[0],d.position[1]-q[1]);d.fl+=Math.sign(d.targetFL-d.fl)*Math.min(Math.abs(d.targetFL-d.fl),Math.max(0,15-remaining)*3600/d.gs*.25);d.at=0;}return d;}
  // Separate RNG: background option must not change the planned Central stream.
  const br=rng(s.seed+'|background'),bp=a=>a[Math.floor(br()*a.length)];let bgAt=0;
  const [W,H]=base.bounds;
  const lanes=[[[.5,12],[W+1,12]],[[W-.5,22],[-1,22]],[[.5,H-12],[W+1,H-12]],[[W-.5,H-22],[-1,H-22]],[[18,.5],[18,H+1]],[[35,H-.5],[35,-1]],[[W-18,.5],[W-18,H+1]],[[W-35,H-.5],[W-35,-1]]];
  for(let i=0;i<lanes.length;i++)rts['BG_'+i]=[lanes[i][1]];
  function nextBackground(){if(!s.backgroundRate||bgAt>=limit)return null;const allocation=allocate(bp(roster),true);if(!allocation)return null;const {op,id}=allocation;const lane=Math.floor(br()*lanes.length),fl=bp([250,270,290,310,330,350,370,390,410,430]),at=bgAt;bgAt+=3600/s.backgroundRate*(.8+.4*br());return {id,telephony:op[1],type:bp(op[2].split(' ')),fl,targetFL:fl,ias:280,gs:420+Math.floor(br()*5)*5,route:'BG_'+lane,position:[...lanes[lane][0]],at,assumed:false,background:true};}
  function* openingCandidates(d){
 yield d;
 const pr=rng(s.seed+'|opening|'+d.id),start=base.fixes[rts[d.route][0]],end=base.fixes[rts[d.route][1]],delta=d.targetFL-d.fl;
 for(let i=0;i<240;i++){const fraction=.08+.84*pr(),position=start.map((v,j)=>v+(end[j]-v)*fraction),fl=i<24?d.fl:250+10*Math.floor(pr()*21),targetFL=i<120?fl+delta:fl;if(targetFL<250||targetFL>450)continue;yield {...d,position,fl,targetFL};}
 for(let fl=250;fl<=450;fl+=10)for(let k=1;k<=9;k++){const fraction=k/10;yield {...d,fl,targetFL:fl,position:start.map((v,j)=>v+(end[j]-v)*fraction)};}
 }
 return {settings:s,initial,routes:rts,next,nextBackground,openingCandidates,limit,version,id:identity(s)};
 }
 return {version,roster:roster.map(([code,telephony,types])=>({code,telephony,types})),defaults,presets,validate,identity,create};
})();