'use strict';
window.createSectorSim=function(config){
 const fixes=config.fixes,central=config.sectors.find(s=>s.id===config.central),neighbors=config.sectors.filter(s=>s!==central),[W,H]=config.bounds;
 const norm=h=>(h%360+360)%360,clamp=(v,d)=>Math.sign(v)*Math.min(Math.abs(v),d);
 const bearing=(a,p)=>norm(Math.atan2(p[0]-a.x,a.y-p[1])*180/Math.PI);
 function inside(x,y,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,ay]=poly[j],[bx,by]=poly[i];const dx=bx-ax,dy=by-ay,cross=(x-ax)*dy-(y-ay)*dx;if(Math.abs(cross)<1e-7&&(x-ax)*(x-bx)+(y-ay)*(y-by)<=1e-7)return true;if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;}return hit;}
 function sectorAt(x,y){return inside(x,y,central.polygon)?central.id:neighbors.find(s=>inside(x,y,s.polygon))?.id||null;}
 function point(p){return typeof p==='string'?fixes[p]:p;}
 function distance(a,p){return Math.hypot(a.x-p[0],a.y-p[1]);}
 function segments(a){let p=[a.x,a.y],out=[];if(a.nav==='route'){for(const k of a.remaining){const q=point(k);out.push([p,q]);p=q;}}else if(a.nav==='direct'&&a.fix){const q=fixes[a.fix];out.push([p,q]);p=q;const i=a.remaining.indexOf(a.fix);if(i>=0)for(const k of a.remaining.slice(i+1)){const q2=point(k);out.push([p,q2]);p=q2;}else{const h=bearing(a,q)*Math.PI/180;out.push([p,[p[0]+300*Math.sin(h),p[1]-300*Math.cos(h)]]);}}else{const h=a.th*Math.PI/180;out.push([p,[p[0]+300*Math.sin(h),p[1]-300*Math.cos(h)]]);}return out;}
 function nextExit(a){let was=sectorAt(a.x,a.y)===central.id,travel=0;for(const [p,q] of segments(a)){const len=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(len));for(let i=1;i<=n;i++){const t=i/n,s=sectorAt(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);if(was&&s!==central.id)return {sector:s,distance:travel+len*t};if(s===central.id)was=true;}travel+=len;}return null;}
 let aircraft=[],time=0,trailClock=0,events=[],spawned=new Set(),manualControl=false;
 function spawn(d){const [x,y]=d.position,remaining=[...config.routes[d.route]];if(d.assumed)remaining.shift();const a={...d,x,y,remaining,nav:'route',fix:null,dir:null,trail:[],out:false,th:0,h:0,tfl:d.fl,tias:d.ias,baseIAS:d.ias,baseGS:d.gs,lastRead:'',sector:sectorAt(x,y),frequency:d.assumed?central.frequency:null,radio:d.assumed?'contacted':'announced',identified:!!d.assumed,owner:d.assumed?central.id:sectorAt(x,y),entered:d.assumed||sectorAt(x,y)===central.id,transferTo:null,released:false,warning:null};a.h=a.th=bearing(a,point(remaining[0]));aircraft.push(a);spawned.add(d.id);}
 function due(){for(const d of config.traffic)if(d.at<=time&&!spawned.has(d.id))spawn(d);}
 function reset(){aircraft=[];time=0;trailClock=0;events=[];spawned=new Set();due();}
 function step(dt){time+=dt;trailClock+=dt;const mark=trailClock>=12;if(mark)trailClock%=12;due();
  for(const a of aircraft){if(a.out)continue;
   if(a.nav==='route'&&a.remaining.length){let q=point(a.remaining[0]);if(distance(a,q)<=Math.max(.5,a.gs*dt/3600)){a.remaining.shift();q=a.remaining.length?point(a.remaining[0]):null;}if(q)a.th=bearing(a,q);}
   if(a.nav==='direct'&&a.fix){const q=fixes[a.fix];if(distance(a,q)<=Math.max(.5,a.gs*dt/3600)){const i=a.remaining.indexOf(a.fix);a.fix=null;if(i>=0){a.remaining=a.remaining.slice(i+1);a.nav=a.remaining.length?'route':'heading';}else a.nav='heading';}else a.th=bearing(a,q);}
   let diff=(a.th-a.h+540)%360-180;if(a.dir==='right')diff=norm(a.th-a.h);if(a.dir==='left')diff=-norm(a.h-a.th);if(Math.abs(diff)<1e-6)a.dir=null;
   a.h=norm(a.h+clamp(diff,1.5*dt));a.fl+=clamp(a.tfl-a.fl,dt*.25);a.ias+=clamp(a.tias-a.ias,dt);a.gs=a.baseGS+(a.ias-a.baseIAS)*1.5;
   if(mark){a.trail.push([a.x,a.y]);if(a.trail.length>8)a.trail.shift();}const r=a.h*Math.PI/180;a.x+=Math.sin(r)*a.gs*dt/3600;a.y-=Math.cos(r)*a.gs*dt/3600;
   a.sector=sectorAt(a.x,a.y);if(a.sector===central.id)a.entered=true;
   if(a.x<0||a.x>W||a.y<0||a.y>H){a.out=true;a.radio='exited';a.frequency=null;if(a.owner===central.id)a.warning='Exited without completed control transfer';continue;}
   if(a.radio==='announced'&&(a.sector===central.id||distance(a,point(a.remaining[0]||[a.x,a.y]))<=12)){a.radio='queued';events.push({type:'contact',aircraft:a});}
   if(a.radio==='transferred'&&a.released&&a.sector!==central.id&&a.entered&&a.sector===a.transferTo)a.owner=a.transferTo;
   a.warning=a.entered&&a.sector!==central.id&&!a.identified?'Missed identification / sector exit':a.entered&&a.sector!==central.id&&a.owner===central.id?'Outside sector · control retained':a.sector===central.id&&!a.identified?'Not identified':a.sector===central.id&&a.owner!==central.id?'Not assumed':a.sector===central.id&&(a.fl<config.floor||a.fl>config.ceiling)?'Outside vertical limits':null;
  }
 }
 function canCall(a){return !a.out&&['announced','queued'].includes(a.radio)&&!(a.entered&&a.sector!==central.id);}
 function contact(a,manual=false){if(a.out||(!manual&&a.radio!=='queued')||!['announced','queued'].includes(a.radio))return false;if(!canCall(a)){a.radio='missed';a.warning='Missed initial contact';return false;}a.radio='contacted';a.frequency=central.frequency;return true;}
 function available(a){return !a.out&&a.radio==='contacted'&&a.frequency===central.frequency;}
 function assumed(a){return a.owner===central.id;}
 function canAssume(a){return manualControl&&available(a)&&!assumed(a)&&!(a.entered&&a.sector!==central.id);}
 function assume(a){if(!canAssume(a))return false;a.owner=central.id;return true;}
 function canRelease(a){return manualControl&&!a.out&&a.radio==='transferred'&&assumed(a)&&!a.released&&!!a.transferTo;}
 function release(a){if(!canRelease(a))return false;a.released=true;if(a.sector===a.transferTo&&a.entered)a.owner=a.transferTo;return true;}
 function transferCheck(a,id){if(!available(a)||!a.identified||a.owner!==central.id)return 'Aircraft not identified and under central control';if(!a.entered)return 'Aircraft has not entered the central sector';const target=a.sector!==central.id?{sector:a.sector,distance:0}:nextExit(a);if(!target||target.sector!==id)return 'Requested sector does not match predicted exit';if(target.distance>18)return 'Too early for transfer (more than 18 NM to predicted exit)';return null;}
 function beginTransfer(a,id){if(transferCheck(a,id))return false;a.radio='transferring';a.transferTo=id;a.released=false;return true;}
 function finishTransfer(a,success){if(a.out||a.radio!=='transferring')return false;if(!success){a.radio='contacted';a.transferTo=null;return false;}a.radio='transferred';a.frequency=neighbors.find(s=>s.id===a.transferTo).frequency;a.released=!manualControl;if(a.released&&a.sector===a.transferTo&&a.entered)a.owner=a.transferTo;return true;}
 function apply(r){if(!r.ok||!available(r.aircraft))return false;const a=r.aircraft;if(manualControl&&!assumed(a)&&r.ops.some(o=>o.kind!=='identify'))return false;
  for(const op of r.ops){if(op.kind==='identify'){a.identified=true;if(!manualControl)a.owner=central.id;}else if(op.kind==='heading'){a.nav=op.fix?'direct':'heading';a.fix=op.fix||null;a.dir=op.dir||null;a.th=a.fix?bearing(a,fixes[a.fix]):op.value;}else if(op.kind==='resume'){a.nav='route';a.fix=null;a.dir=null;if(a.remaining.length)a.th=bearing(a,point(a.remaining[0]));}else if(op.kind==='level')a.tfl=op.value;else if(op.kind==='speed')a.tias=op.value;}
  if(r.read)a.lastRead=r.read;return true;
 }
 function conflicts(){const list=aircraft.filter(a=>!a.out),pairs=[];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j];if((a.owner===central.id||b.owner===central.id||a.sector===central.id||b.sector===central.id)&&Math.hypot(a.x-b.x,a.y-b.y)<5&&Math.abs(a.fl-b.fl)<10)pairs.push([a.id,b.id]);}return pairs;}
 reset();return {config,central,neighbors,fixes,sectorAt,nextExit,available,canCall,contact,assumed,canAssume,assume,canRelease,release,setManualControl(value){manualControl=!!value;},get manualControl(){return manualControl},transferCheck,beginTransfer,finishTransfer,apply,conflicts,reset,step,drainEvents(){const r=events;events=[];return r;},get aircraft(){return aircraft},get time(){return time},get scheduled(){return config.traffic.length-spawned.size}};
};