'use strict';
window.createSectorSim=function(config){
 const original=JSON.parse(JSON.stringify(config));let settings=null,generator=null,nextFlight=null,nextBackground=null,admissionRetry=0,backgroundRetry=0,stats=null,conflictPairs=new Set();
 const fixes=config.fixes,central=config.sectors.find(s=>s.id===config.central),neighbors=config.sectors.filter(s=>s!==central),[W,H]=config.bounds;
 const norm=h=>(h%360+360)%360,clamp=(v,d)=>Math.sign(v)*Math.min(Math.abs(v),d);
 const bearing=(a,p)=>norm(Math.atan2(p[0]-a.x,a.y-p[1])*180/Math.PI);
 function inside(x,y,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,ay]=poly[j],[bx,by]=poly[i];const dx=bx-ax,dy=by-ay,cross=(x-ax)*dy-(y-ay)*dx;if(Math.abs(cross)<1e-7&&(x-ax)*(x-bx)+(y-ay)*(y-by)<=1e-7)return true;if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;}return hit;}
 function sectorAt(x,y){return inside(x,y,central.polygon)?central.id:neighbors.find(s=>inside(x,y,s.polygon))?.id||null;}
 function point(p){return typeof p==='string'?fixes[p]:p;}
 function distance(a,p){return Math.hypot(a.x-p[0],a.y-p[1]);}
 function segments(a){let p=[a.x,a.y],out=[];if(a.nav==='route'){for(const k of a.remaining){const q=point(k);out.push([p,q]);p=q;}}else if(a.nav==='direct'&&a.fix){const q=fixes[a.fix];out.push([p,q]);p=q;const i=a.remaining.indexOf(a.fix);if(i>=0)for(const k of a.remaining.slice(i+1)){const q2=point(k);out.push([p,q2]);p=q2;}else{const h=bearing(a,q)*Math.PI/180;out.push([p,[p[0]+300*Math.sin(h),p[1]-300*Math.cos(h)]]);}}else{const h=a.th*Math.PI/180;out.push([p,[p[0]+300*Math.sin(h),p[1]-300*Math.cos(h)]]);}return out;}
 function nextExit(a){if(a.background)return null;let was=sectorAt(a.x,a.y)===central.id,travel=0;for(const [p,q] of segments(a)){const len=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(len));for(let i=1;i<=n;i++){const t=i/n,s=sectorAt(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);if(was&&s!==central.id)return {sector:s,distance:travel+len*t};if(s===central.id)was=true;}travel+=len;}return null;}
 let aircraft=[],time=0,trailClock=0,events=[],spawned=new Set(),manualControl=false;
 function makeAircraft(d){const [x,y]=d.position,remaining=[...config.routes[d.route]];if(d.assumed)remaining.shift();const a={...d,x,y,remaining,nav:'route',fix:null,dir:null,trail:[],out:false,th:0,h:0,tfl:d.targetFL??d.fl,tias:d.ias,baseIAS:d.ias,baseGS:d.gs,lastRead:'',sector:sectorAt(x,y),frequency:d.assumed?central.frequency:null,radio:d.background?'background':d.assumed?'contacted':'announced',identified:!!d.assumed,owner:d.assumed?central.id:sectorAt(x,y),entered:d.assumed||sectorAt(x,y)===central.id,transferTo:null,released:false,warning:null,enteredAt:d.assumed?0:null,controlAt:d.assumed?0:null,assumedCounted:!!d.assumed,requestDone:{},request:null,distanceIn:0,plannedIn:0,transitDone:false,profileDeferred:!!(generator&&!d.assumed&&!d.background&&Math.abs((d.targetFL??d.fl)-d.fl)>.1)};a.h=a.th=bearing(a,point(remaining[0]));return a;}
 function spawn(d){const a=makeAircraft(d);a.plannedIn=plannedDistance(a);aircraft.push(a);spawned.add(d.id);if(d.assumed)stats.assumed++;if(d.background)stats.backgroundSpawned++;}
 // The same kinematics drive the real exercise and the hidden upstream admission check.
 function advance(a,dt){
   if(a.nav==='route'&&a.remaining.length){let q=point(a.remaining[0]);if(distance(a,q)<=Math.max(.5,a.gs*dt/3600)){a.remaining.shift();q=a.remaining.length?point(a.remaining[0]):null;}if(q)a.th=bearing(a,q);}
   if(a.nav==='direct'&&a.fix){const q=fixes[a.fix];if(distance(a,q)<=Math.max(.5,a.gs*dt/3600)){const i=a.remaining.indexOf(a.fix);a.fix=null;if(i>=0){a.remaining=a.remaining.slice(i+1);a.nav=a.remaining.length?'route':'heading';}else a.nav='heading';}else a.th=bearing(a,q);}
   let diff=(a.th-a.h+540)%360-180;if(a.dir==='right')diff=norm(a.th-a.h);if(a.dir==='left')diff=-norm(a.h-a.th);if(Math.abs(diff)<1e-6)a.dir=null;
   a.h=norm(a.h+clamp(diff,1.5*dt));if(a.profileDeferred&&distance(a,point(config.routes[a.route][0]))<=15)a.profileDeferred=false;if(!a.profileDeferred)a.fl+=clamp(a.tfl-a.fl,dt*.25);a.ias+=clamp(a.tias-a.ias,dt);a.gs=a.baseGS+(a.ias-a.baseIAS)*1.5;
   const r=a.h*Math.PI/180;a.x+=Math.sin(r)*a.gs*dt/3600;a.y-=Math.cos(r)*a.gs*dt/3600;
 }
 const openingSeconds=120;
 const cloneMotion=a=>({...a,remaining:[...a.remaining]});
 const beyondDisplay=a=>a.x<0||a.x>W||a.y<0||a.y>H;
 function safeOpening(d){
 const a=makeAircraft(d),others=aircraft.filter(b=>!b.out).map(cloneMotion);
 if(a.sector!==central.id)return false;
 for(let t=0;t<=openingSeconds;t++){
 if(!a.out)for(const b of others){if(!b.out&&Math.abs(a.fl-b.fl)<12&&Math.hypot(a.x-b.x,a.y-b.y)<6)return false;}
 if(t===openingSeconds)break;
 for(const b of [a,...others])if(!b.out){advance(b,1);if(beyondDisplay(b))b.out=true;}
 }
 return true;
 }
 // Adjacent-sector admission only: do not generate an inbound flight on a
 // trajectory that already infringes the boundary area under current clearances.
 // Use a buffer over the 5 NM / 10 FL exercise minima for sampling uncertainty.
 function safeAdmission(d){
  const inbound=makeAircraft(d),others=aircraft.filter(a=>!a.out).map(cloneMotion);
  // Check full external transit for background flights; for Central arrivals,
  // check through boundary crossing and 20 seconds inside. Use actual route length.
  const horizon=d.background?Math.ceil(Math.hypot(W,H)*3600/inbound.gs)+30:Math.ceil(distance(inbound,point(config.routes[d.route][0]))*3600/inbound.gs)+90;
  let enteredFor=0;
  for(let t=0;t<=horizon;t++){
   const insideNow=sectorAt(inbound.x,inbound.y)===central.id;
   for(const a of others){if(!a.out&&Math.abs(a.fl-inbound.fl)<12&&Math.hypot(a.x-inbound.x,a.y-inbound.y)<6)return false;}
   if(d.background&&insideNow)return false;if(!d.background&&insideNow){if(++enteredFor>20&&time+t>=openingSeconds)return true;}else enteredFor=0;
   if(t===horizon)break;
   advance(inbound,1);if(beyondDisplay(inbound))return !!d.background;
   for(const a of others)if(!a.out){advance(a,1);if(beyondDisplay(a))a.out=true;}
  }
  return false; // no timely, separated entry predicted
 }
 function plannedDistance(a){const r=config.routes[a.route].filter(k=>typeof k==='string').map(point);if(a.assumed)r[0]=[a.x,a.y];let d=0;for(let i=1;i<r.length;i++)d+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);return d;}
 function due(){if(generator){let batch=0;while(nextFlight&&nextFlight.at<=time&&time>=admissionRetry&&batch++<16){if(!safeAdmission(nextFlight)){if(!nextFlight.admissionDelayed){nextFlight.admissionDelayed=true;stats.admissionDelays++;}admissionRetry=time+10;break;}stats.admissionDelaySeconds+=Math.max(0,time-nextFlight.at);spawn(nextFlight);nextFlight=generator.next();admissionRetry=time;}if(nextBackground&&nextBackground.at<=time&&time>=backgroundRetry){if(!safeAdmission(nextBackground)){if(!nextBackground.admissionDelayed){nextBackground.admissionDelayed=true;stats.backgroundDelays++;}backgroundRetry=time+10;}else{spawn(nextBackground);nextBackground=generator.nextBackground();backgroundRetry=time;}}}else for(const d of config.traffic)if(d.at<=time&&!spawned.has(d.id))spawn(d);}
 function reset(){aircraft=[];time=0;trailClock=0;events=[];spawned=new Set();admissionRetry=0;backgroundRetry=0;conflictPairs=new Set();stats={initialAdjusted:0,initialOmitted:0,backgroundSpawned:0,backgroundExited:0,backgroundDelays:0,admissionDelays:0,admissionDelaySeconds:0,entries:0,assumed:0,transferred:0,exited:0,sectorExits:0,peak:0,occupancySeconds:0,lossEvents:0,lossPairSeconds:0,missedIdentification:0,missedHandover:0,transmissions:0,clearances:0,requests:0,requestRepeats:0,granted:0,denied:0,actualDistance:0,plannedDistance:0,completedTransits:0};generator=settings?TrafficGenerator.create(original,settings):null;for(const k of Object.keys(config.routes))delete config.routes[k];Object.assign(config.routes,generator?generator.routes:original.routes);config.roster=generator?TrafficGenerator.roster:original.traffic;config.traffic=generator?generator.initial:original.traffic;nextFlight=generator?generator.next():null;nextBackground=generator?generator.nextBackground():null;if(generator)for(const d of generator.initial){let placed=false;for(const candidate of generator.openingCandidates(d)){if(!safeOpening(candidate))continue;spawn(candidate);if(candidate!==d)stats.initialAdjusted++;placed=true;break;}if(!placed)stats.initialOmitted++;}due();stats.peak=aircraft.filter(a=>a.sector===central.id&&!a.out).length;}
 function configure(s){settings=s?TrafficGenerator.validate(s):null;reset();}
 function countAssumption(a){if(a.identified&&assumed(a)&&!a.assumedCounted){a.assumedCounted=true;a.controlAt=time;stats.assumed++;}}
 function requestEligible(a){return !!(a&&!a.out&&available(a)&&a.identified&&assumed(a)&&a.sector===central.id&&a.enteredAt!==null&&a.controlAt!==null&&time-Math.max(a.enteredAt,a.controlAt)>=60);}
 function requestValid(a,r){if(!requestEligible(a)||!r||a.request!==r)return false;const e=nextExit(a);if(!e||e.distance<=25)return false;if(r.kind==='level')return Math.abs(a.fl-a.tfl)<.1&&Math.abs(a.fl-r.value)>=10;if(r.kind==='direct')return a.nav==='route'&&directSaving(a,r.value)>2;return false;}
 function directSaving(a,fix){const i=a.remaining.indexOf(fix);if(i<1)return 0;let p=[a.x,a.y],d=0;for(const k of a.remaining.slice(0,i+1)){const q=point(k);d+=Math.hypot(q[0]-p[0],q[1]-p[1]);p=q;}return d-distance(a,fixes[fix]);}
 function requestTick(a){if(!a.requestPlan||!requestEligible(a))return;if(a.request){const r=a.request;if(time>r.expires||!available(a)){a.request=null;}else{if(r.sent&&!r.acknowledged&&!r.queued&&time>=r.repeatAt){if(!requestValid(a,r)){a.request=null;return;}r.queued=true;events.push({type:'request',aircraft:a,request:r});}return;}}const e=nextExit(a);if(!e||e.distance<=25)return;const elapsed=time-Math.max(a.enteredAt,a.controlAt);for(const kind of ['level','direct']){const p=a.requestPlan[kind];if(!p||a.requestDone[kind]||elapsed<p.delay)continue;let value;if(kind==='level'){if(Math.abs(a.fl-a.tfl)>.1)continue;value=Math.max(250,Math.min(450,Math.round(a.fl/10)*10+p.delta));if(Math.abs(value-a.fl)<10)value=Math.round(a.fl/10)*10-p.delta;if(value<250||value>450||Math.abs(value-a.fl)<10){a.requestDone[kind]=true;continue;}}else{value=config.routes[a.route].filter(k=>typeof k==='string').at(-1);if(a.nav!=='route'||directSaving(a,value)<=2){a.requestDone[kind]=true;continue;}}a.requestDone[kind]=true;const r={kind,value,sent:false,acknowledged:false,queued:true,repeatAt:Infinity,expires:time+180};a.request=r;events.push({type:'request',aircraft:a,request:r});break;}}
 function sendRequest(a,r){if(a.request!==r||!r.queued||r.acknowledged)return false;r.queued=false;if(!requestValid(a,r)||time>r.expires){a.request=null;return false;}if(r.sent)stats.requestRepeats++;else stats.requests++;r.sent=true;r.repeatAt=time+60;r.expires=Infinity;return true;}
 function resolveRequest(a,ops){const r=a.request;if(!r||!r.sent)return;const relevant=ops.find(o=>r.kind==='level'?o.kind==='level':o.kind==='heading'||o.kind==='resume');if(relevant){if(r.kind==='level'?relevant.value===r.value:relevant.fix===r.value)stats.granted++;a.request=null;}}
 function respondRequest(a,action){if(!a.request?.sent||!available(a))return false;if(action==='unable'){stats.denied++;a.request=null;}else{a.request.acknowledged=true;a.request.queued=false;a.request.repeatAt=Infinity;a.request.expires=time+180;}return true;}
 function recordRadio(clearance=false){stats.transmissions++;if(clearance)stats.clearances++;}
 function summary(){return {...stats,average:time?stats.occupancySeconds/time:stats.peak,entryRate:time?stats.entries*3600/time:0,time,exercise:settings?TrafficGenerator.identity(settings,manualControl):'TUTORIAL',settings:settings?{...settings}:null};}
 function step(dt){time+=dt;trailClock+=dt;const mark=trailClock>=12;if(mark)trailClock%=12;due();
  for(const a of aircraft){if(a.out)continue;
   const oldSector=a.sector,oldX=a.x,oldY=a.y;
   if(mark){a.trail.push([a.x,a.y]);if(a.trail.length>8)a.trail.shift();}
   advance(a,dt);
   a.sector=sectorAt(a.x,a.y);if(a.background){a.owner=a.sector;if(beyondDisplay(a)){a.out=true;a.radio='exited';stats.backgroundExited++;}continue;}if(a.sector===central.id&&!a.entered){a.entered=true;a.enteredAt=time;stats.entries++;}if(oldSector===central.id)a.distanceIn+=Math.hypot(a.x-oldX,a.y-oldY);if(oldSector===central.id&&a.sector!==central.id&&!a.transitDone){a.transitDone=true;stats.sectorExits++;if(!a.identified||!a.assumedCounted)stats.missedIdentification++;if(a.radio!=='transferred'||!a.released||a.transferTo!==a.sector)stats.missedHandover++;stats.actualDistance+=a.distanceIn;stats.plannedDistance+=a.plannedIn;stats.completedTransits++;a.request=null;}
   if(a.x<0||a.x>W||a.y<0||a.y>H){a.out=true;stats.exited++;a.radio='exited';a.frequency=null;if(a.owner===central.id)a.warning='Exited without completed control transfer';continue;}
   if(a.radio==='announced'&&(a.sector===central.id||distance(a,point(a.remaining[0]||[a.x,a.y]))<=12)){a.radio='queued';events.push({type:'contact',aircraft:a});}
   if(a.radio==='transferred'&&a.released&&a.sector!==central.id&&a.entered&&a.sector===a.transferTo)a.owner=a.transferTo;
   requestTick(a);if(a.request&&(!available(a)||time>a.request.expires))a.request=null;
   a.warning=a.entered&&a.sector!==central.id&&!a.identified?'Missed identification / sector exit':a.entered&&a.sector!==central.id&&a.owner===central.id?'Outside sector · control retained':a.sector===central.id&&!a.identified?'Not identified':a.sector===central.id&&a.owner!==central.id?'Not assumed':a.sector===central.id&&(a.fl<config.floor||a.fl>config.ceiling)?'Outside vertical limits':null;
  }
  const occ=aircraft.filter(a=>!a.out&&a.sector===central.id).length;stats.peak=Math.max(stats.peak,occ);stats.occupancySeconds+=occ*dt;const pairs=new Set(conflicts().map(p=>p.slice().sort().join('/')));for(const k of pairs)if(!conflictPairs.has(k))stats.lossEvents++;stats.lossPairSeconds+=pairs.size*dt;conflictPairs=pairs;if(generator)aircraft=aircraft.filter(a=>!a.out);
 }
 function canCall(a){return !a.out&&!a.background&&['announced','queued'].includes(a.radio)&&!(a.entered&&a.sector!==central.id)&&(!generator||a.sector===central.id||distance(a,point(config.routes[a.route][0]))<=12.001);}
 function contact(a,manual=false){if(a.out||(!manual&&a.radio!=='queued')||!['announced','queued'].includes(a.radio))return false;if(!canCall(a)){a.radio='missed';a.warning='Missed initial contact';return false;}a.radio='contacted';a.frequency=central.frequency;return true;}
 function available(a){return !a.out&&!a.background&&a.radio==='contacted'&&a.frequency===central.frequency;}
 function assumed(a){return a.owner===central.id;}
 function canAssume(a){return manualControl&&available(a)&&!assumed(a)&&!(a.entered&&a.sector!==central.id);}
 function assume(a){if(!canAssume(a))return false;a.owner=central.id;countAssumption(a);return true;}
 function canRelease(a){return manualControl&&!a.out&&a.radio==='transferred'&&assumed(a)&&!a.released&&!!a.transferTo;}
 function release(a){if(!canRelease(a))return false;a.released=true;if(a.sector===a.transferTo&&a.entered)a.owner=a.transferTo;return true;}
 function transferCheck(a,id){if(!available(a)||!a.identified||a.owner!==central.id)return 'Aircraft not identified and under central control';if(!a.entered)return 'Aircraft has not entered the central sector';const target=a.sector!==central.id?{sector:a.sector,distance:0}:nextExit(a);if(!target||target.sector!==id)return 'Requested sector does not match predicted exit';if(target.distance>18)return 'Too early for transfer (more than 18 NM to predicted exit)';return null;}
 function beginTransfer(a,id){if(transferCheck(a,id))return false;a.radio='transferring';a.transferTo=id;a.released=false;return true;}
 function finishTransfer(a,success){if(a.out||a.radio!=='transferring')return false;if(!success){a.radio='contacted';a.transferTo=null;return false;}a.radio='transferred';stats.transferred++;a.request=null;a.frequency=neighbors.find(s=>s.id===a.transferTo).frequency;a.released=!manualControl;if(a.released&&a.sector===a.transferTo&&a.entered)a.owner=a.transferTo;return true;}
 function apply(r){if(!r.ok||!available(r.aircraft))return false;const a=r.aircraft;if(manualControl&&!assumed(a)&&r.ops.some(o=>o.kind!=='identify'))return false;
  for(const op of r.ops){if(op.kind==='identify'){a.identified=true;if(!manualControl)a.owner=central.id;}else if(op.kind==='heading'){a.nav=op.fix?'direct':'heading';a.fix=op.fix||null;a.dir=op.dir||null;a.th=a.fix?bearing(a,fixes[a.fix]):op.value;}else if(op.kind==='resume'){a.nav='route';a.fix=null;a.dir=null;if(a.remaining.length)a.th=bearing(a,point(a.remaining[0]));}else if(op.kind==='level'){a.profileDeferred=false;a.tfl=op.value;}else if(op.kind==='speed')a.tias=op.value;}
  countAssumption(a);resolveRequest(a,r.ops);if(r.read)a.lastRead=r.read;return true;
 }
 function conflicts(){const list=aircraft.filter(a=>!a.out),pairs=[];for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j];if((a.owner===central.id||b.owner===central.id||a.sector===central.id||b.sector===central.id)&&Math.hypot(a.x-b.x,a.y-b.y)<5&&Math.abs(a.fl-b.fl)<10)pairs.push([a.id,b.id]);}return pairs;}
 reset();return {config,central,neighbors,fixes,configure,summary,safeAdmission,recordRadio,sendRequest,respondRequest,get settings(){return settings},get limit(){return generator?.limit??Infinity},sectorAt,nextExit,available,canCall,contact,assumed,canAssume,assume,canRelease,release,setManualControl(value){manualControl=!!value;},get manualControl(){return manualControl},transferCheck,beginTransfer,finishTransfer,apply,conflicts,reset,step,drainEvents(){const r=events;events=[];return r;},get aircraft(){return aircraft},get time(){return time},get scheduled(){return generator?(nextFlight?'dynamic':'complete'):config.traffic.length-spawned.size}};
};