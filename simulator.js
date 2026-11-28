'use strict';
function createSim(){
const fixes={ALFA:[45,32],BRAVO:[145,32],CHARLIE:[150,95],DELTA:[45,95],ECHO:[100,65]};
const start=()=>[
{id:'DLH123',telephony:'Lufthansa',type:'A320',locale:'de-DE',x:20,y:75,h:90,fl:330,ias:280,gs:430},
{id:'KLM456',telephony:'KLM',type:'B738',locale:'nl-NL',x:100,y:15,h:180,fl:340,ias:270,gs:420},
{id:'BAW789',telephony:'Speedbird',type:'A319',locale:'en-GB',x:180,y:94,h:270,fl:350,ias:290,gs:440}
].map(a=>({...a,th:a.h,tfl:a.fl,tias:a.ias,baseIAS:a.ias,baseGS:a.gs,dir:null,fix:null,trail:[],out:false,lastRead:''}));
let aircraft=start(), time=0, trailClock=0;
const clamp=(v,d)=>Math.sign(v)*Math.min(Math.abs(v),d);
const norm=h=>(h%360+360)%360;
const bearing=(a,f)=>norm(Math.atan2(f[0]-a.x,a.y-f[1])*180/Math.PI);
function step(dt){
 time+=dt;trailClock+=dt;const mark=trailClock>=12;if(mark)trailClock%=12;
 for(const a of aircraft){if(a.out)continue;
 if(a.fix){const f=fixes[a.fix];if(Math.hypot(f[0]-a.x,f[1]-a.y)<.8)a.fix=null;else a.th=bearing(a,f);}
 let diff=(a.th-a.h+540)%360-180;
 if(a.dir==='right')diff=norm(a.th-a.h);if(a.dir==='left')diff=-norm(a.h-a.th);
 if(Math.abs(diff)<1e-6)a.dir=null;
 a.h=norm(a.h+clamp(diff,1.5*dt));a.fl+=clamp(a.tfl-a.fl,dt*15/60);a.ias+=clamp(a.tias-a.ias,dt);
 a.gs=a.baseGS+(a.ias-a.baseIAS)*1.5;const r=a.h*Math.PI/180;
 if(mark){a.trail.push([a.x,a.y]);if(a.trail.length>8)a.trail.shift();}
 a.x+=Math.sin(r)*a.gs*dt/3600;a.y-=Math.cos(r)*a.gs*dt/3600;
 if(a.x<0||a.x>200||a.y<0||a.y>130)a.out=true;
 }
}
function apply(result){if(!result.ok)return false;const a=result.aircraft;
 for(const op of result.ops){if(op.kind==='heading'){a.fix=op.fix||null;a.dir=op.dir||null;a.th=a.fix?bearing(a,fixes[a.fix]):op.value;}
 if(op.kind==='level')a.tfl=op.value;if(op.kind==='speed')a.tias=op.value;}
 a.lastRead=result.read;return true;
}
function conflicts(){let pairs=[];for(let i=0;i<aircraft.length;i++)for(let j=i+1;j<aircraft.length;j++){let a=aircraft[i],b=aircraft[j];if(!a.out&&!b.out&&Math.hypot(a.x-b.x,a.y-b.y)<5&&Math.abs(a.fl-b.fl)<10)pairs.push([a.id,b.id]);}return pairs;}
return {fixes,get aircraft(){return aircraft},get time(){return time},step,apply,conflicts,reset(){aircraft=start();time=0;trailClock=0;}};
}
window.Sim=createSim();
