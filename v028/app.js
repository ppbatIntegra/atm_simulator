'use strict';
(async()=>{const response=await fetch('./scenario.json?v=028');if(!response.ok)throw Error('Scenario load: '+response.status);window.Sim=createSectorSim(await response.json());window.PilotDialogue=createSectorDialogue(Sim);const $=id=>document.getElementById(id), radar=$('radar'), status=$('status'),ptt=$('ptt'),run=$('run');let running=false,last=performance.now(),pending=null,generation=0,lastRead=null,localReadyLang=null,localQuality=null,preparing=false,keyHeld=null,radioQueue=[],nextRadio=0,lastDraw=0;const ns='http://www.w3.org/2000/svg';radar.setAttribute('viewBox','0 0 '+Sim.config.bounds.join(' '));$('radioTitle').textContent=Sim.central.name+' · '+Sim.central.frequency;$('scopeInfo').textContent='N ↑ · '+Sim.config.bounds.join(' × ')+' NM · FL'+Sim.config.floor+'–'+Sim.config.ceiling;
function el(tag,attrs={},str){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(str!=null)n.textContent=str;radar.append(n);return n;}
const paint=a=>a.warning?'#ff986c':a.radio==='transferred'||a.radio==='transferring'?'#e8c279':a.identified?'#87e8ae':a.radio==='contacted'?'#76c5f5':'#e6e9eb';
const state=a=>a.out?'EXITED':a.radio==='transferred'?'TRANSFERRED':a.radio==='transferring'?'TRANSFER PENDING':a.identified?'ASSUMED':a.radio==='contacted'?'IDENTIFY':a.radio==='missed'?'MISSED CONTACT':'INBOUND';
function draw(){
 radar.replaceChildren();const [W,H]=Sim.config.bounds;
 for(let x=0;x<=W;x+=10)el('line',{x1:x,x2:x,y1:0,y2:H,stroke:'#20353d','stroke-width':.22});
 for(let y=0;y<=H;y+=10)el('line',{x1:0,x2:W,y1:y,y2:y,stroke:'#20353d','stroke-width':.22});
 for(const sec of Sim.config.sectors){const central=sec.id===Sim.central.id;el('polygon',{points:sec.polygon.map(p=>p.join(',')).join(' '),fill:central?'#12333f':'none','fill-opacity':.6,stroke:central?'#9bbdcc':'#506b78','stroke-width':central?.65:.35,'stroke-dasharray':central?'none':'2 2'});const [x,y]=sec.label;el('text',{x,y,fill:'#839eac','font-size':central?4:3,'text-anchor':'middle'},sec.id);el('text',{x,y:y+4,fill:'#839eac','font-size':3,'text-anchor':'middle'},sec.frequency);}
 for(const route of Object.values(Sim.config.routes)){const points=route.map(p=>typeof p==='string'?Sim.fixes[p]:p);el('polyline',{points:points.map(p=>p.join(',')).join(' '),stroke:'#49636e','stroke-width':.35,'stroke-dasharray':'2 2',fill:'none'});}
 for(const [name,[x,y]] of Object.entries(Sim.fixes)){el('path',{d:'M'+x+' '+(y-1.6)+'l-1.6 3.2h3.2z',stroke:'#7899a1',fill:'none','stroke-width':.35});el('text',{x:x+2,y:y-1,fill:'#91aeb5','font-size':2.6,'font-family':'monospace'},name);}
 const conflicts=Sim.conflicts(),bad=new Set(conflicts.flat()),warnings=Sim.aircraft.filter(a=>a.warning).map(a=>a.id+' '+a.warning);
 $('alert').textContent=[conflicts.length?'LOSS OF SEPARATION: '+conflicts.map(p=>p.join('/')).join(', '):'',...warnings].filter(Boolean).join(' · ');
 const traffic=$('traffic');traffic.replaceChildren();const inbound=[],outbound=[];let assumed=0,waiting=0,transferred=0,exited=0;
 for(const a of Sim.aircraft){if(a.out){exited++;continue;}const e=Sim.nextExit(a),target=a.sector!==Sim.central.id&&a.entered?a.sector:e?.sector||'—',dist=a.sector!==Sim.central.id&&a.entered?0:e?.distance;
  const c=bad.has(a.id)?'#ff986c':paint(a),r=a.h*Math.PI/180;
  for(const [x,y] of a.trail)el('circle',{cx:x,cy:y,r:.45,fill:c,opacity:.45});
  el('line',{x1:a.x,y1:a.y,x2:a.x+Math.sin(r)*a.gs/60,y2:a.y-Math.cos(r)*a.gs/60,stroke:c,'stroke-width':.45});
  el('path',{d:'M'+a.x+' '+(a.y-1.2)+'l1.2 1.2 -1.2 1.2 -1.2 -1.2z',fill:c});
  const tx=a.x>150?a.x-34:a.x+4,ty=a.y<10?a.y+8:a.y-4;
  el('line',{x1:a.x,y1:a.y,x2:tx,y2:ty,stroke:c,'stroke-width':.25});
  for(const [i,t] of [a.id+' '+a.type,Math.round(a.fl)+'→'+a.tfl+' '+Math.round(a.ias),target+' '+(a.radio==='transferred'?'XFR':a.identified?'CTL':a.radio==='contacted'?'ID?':'IN')].entries())el('text',{x:tx,y:ty+i*3.2,fill:c,'font-family':'monospace','font-size':2.75},t);
  const d=document.createElement('div');d.className='traffic-row';const label=document.createElement('strong');label.style.color=c;label.textContent=a.id+' '+state(a)+' ';d.append(label,'FL'+Math.round(a.fl)+' → '+a.tfl+' · IAS '+Math.round(a.ias)+' · '+(a.sector||'—')+' · CTL '+(a.owner||'—')+' · '+(a.frequency||'upstream')+(a.warning?' · '+a.warning:''));traffic.append(d);
  if(a.radio==='transferred'||a.radio==='transferring')transferred++;else if(a.identified)assumed++;else waiting++;
  if(!a.identified&&a.radio!=='transferred')inbound.push(a.id+' ('+state(a)+')');
  if(a.identified&&a.radio==='contacted'&&dist!=null&&dist<=18&&a.entered)outbound.push(a.id+' → '+target+' '+Math.round(dist)+' NM');
 }
 $('clock').textContent=new Date(Math.floor(Sim.time)*1000).toISOString().slice(11,19);
 $('counts').textContent=assumed+' assumed · '+waiting+' inbound · '+transferred+' transferred/pending · '+exited+' exited · '+Sim.scheduled+' scheduled';
 $('flow').textContent='Inbound: '+(inbound.join(', ')||'none')+' | Ready for transfer: '+(outbound.join(', ')||'none');
}
function log(who,msg,kind=''){const d=document.createElement('div');d.className='entry '+kind;const b=document.createElement('b');b.textContent=who+': ';d.append(b,msg);$('log').append(d);$('log').scrollTop=$('log').scrollHeight;}
const whisper=()=>['medium','small'].includes($('recognitionMode').value);
const active=()=>preparing||Radio.busy||Radio.listening||LocalASR.phase!=='idle';
function controls(){
 const local=whisper(),p=LocalASR.phase,busy=active(),recording=local?p==='recording':Radio.listening;
 for(const id of ['recognitionLang','recognitionMode','backend','pttKey','prepareLocal'])$(id).disabled=busy;
 $('recognitionLang').disabled=busy||local;$('backend').disabled=busy||!local;
 run.disabled=!running&&(preparing||p==='preparing');
 $('releaseModel').disabled=Radio.busy||(!local&&!preparing&&!Radio.listening);
 $('radioCheck').disabled=busy;$('replay').disabled=!lastRead||busy;
 ptt.disabled=Radio.busy||preparing||(local?(p!=='idle'&&p!=='recording')||!LocalASR.ready:!Radio.supported);
 ptt.setAttribute('aria-pressed',String(recording));ptt.textContent=recording?'■ Finish transmission':Radio.busy?'RX · Pilot transmitting':p==='processing'?'Processing…':p==='starting'?'Opening microphone…':'● Transmit';
 $('clearance').disabled=busy;$('command').querySelector('button').disabled=busy;
 $('heardLine').hidden=!$('diag').checked;$('latency').hidden=!$('diag').checked;
}
function playReadback(text,aircraft,after=()=>{}){status.textContent='Pilot transmitting';const g=generation;Radio.speak(text,aircraft,error=>{if(g===generation){after(error);status.textContent=error||'Frequency clear';if(error)log('AUDIO',error,'error');nextRadio=performance.now()+800;controls();draw();}});controls();}
function pumpRadio(now){
 if(!running||active()||keyHeld||now<nextRadio)return;
 while(radioQueue.length){const a=radioQueue.shift().aircraft;if(!Sim.contact(a))continue;
  const text=Sim.central.name+', '+PilotDialogue.call(a)+', flight level '+Phraseology.level(Math.round(a.fl));
  log(a.id,text,'pilot');lastRead={text,aircraft:a};playReadback(text,a);return;
 }
}
function command(t){
 if(!t.trim())return;log('ATC',t);
 const r=PilotDialogue.process(t,Sim.aircraft,Sim.fixes);
 if(r.kind==='initial-call'&&r.ok){if(Sim.contact(r.aircraft,true)){radioQueue=radioQueue.filter(e=>e.aircraft!==r.aircraft);log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);log('SYSTEM',r.aircraft.id+' contacted; awaiting identification.');}else log('SYSTEM','Inbound aircraft no longer available for initial contact.','error');}
 else if(r.kind==='transfer'&&r.ok){if(Sim.beginTransfer(r.aircraft,r.target)){log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft,error=>{const done=Sim.finishTransfer(r.aircraft,!error);log('SYSTEM',done?r.aircraft.id+' switched to '+r.aircraft.frequency+'; control transfers at sector exit.':'Frequency transfer not completed; repeat instruction.',done?'':'error');});}else log('SYSTEM','Transfer conditions changed; repeat instruction.','error');}
 else {if(r.ok&&r.kind!=='repeat')Sim.apply(r);else if(!r.ok)log('SYSTEM',r.error,'error');
  if(r.kind==='identified'||r.kind==='identified-clearance')log('SYSTEM',r.aircraft.id+' identified; control assumed under simulated coordination.');
  if(r.read){log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);}
  else status.textContent=r.ok?'Aircraft identified — frequency clear':'No readback — no unique active callsign on frequency';
 }
 nextRadio=performance.now()+800;controls();draw();
}
$('radioCheck').onclick=()=>{Radio.init();playReadback('Lufthansa one two three, readability five.',Sim.aircraft[0]);};
$('replay').onclick=()=>{if(lastRead){Radio.init();playReadback(lastRead.text,lastRead.aircraft);}};
function handleVoice(candidates,timing){
 const top=candidates[0]?.transcript||'';
 $('heard').textContent=top;$('latency').textContent=timing?'Inference '+timing.inferenceMs+' ms · Finish to result '+timing.elapsedMs+' ms · '+timing.device:'Chrome recognition';
 if(!top.trim()){status.textContent='No speech recognised — no clearance applied';return;}
 log('HEARD',top);
 // Never execute a lower-ranked hypothesis. A conflicting valid alternative is surfaced, not silently chosen.
 const primary=PilotDialogue.inspect(top,Sim.aircraft,Sim.fixes);
 if(primary.ok&&candidates.length>1){
  const sig=r=>r.aircraft.id+'|'+JSON.stringify(r.ops)+'|'+r.kind+'|'+(r.target||'');
  const conflict=candidates.slice(1).map(c=>PilotDialogue.inspect(c.transcript,Sim.aircraft,Sim.fixes)).some(r=>r.ok&&sig(r)!==sig(primary));
  if(conflict){$('clearance').value=top;log('REVIEW','Conflicting recognition alternatives; nothing applied.','error');status.textContent='Review transcript or transmit again.';controls();return;}
 }
 command(top);
}
function vocabulary(){const hints=new Map();const add=(phrase,boost)=>hints.set(phrase,Math.max(hints.get(phrase)||0,boost));for(const a of Sim.aircraft.filter(a=>Sim.available(a)||Sim.canCall(a))){const call=a.telephony+' '+Phraseology.number(a.id.slice(3));add(a.telephony,3);add(call,3);add(Phraseology.voice(call),2);add(a.telephony+' '+a.id.slice(3),2);}for(const fix of Object.keys(Sim.fixes))add(fix,2);for(const p of ['turn left heading','turn right heading','fly heading','climb to flight level','descend to flight level','maintain flight level','reduce speed','increase speed','maintain present speed','proceed direct','report heading','report flight level','say again','niner','knots','identified','radar contact','Central Control','radio check','report flight level','contact East Control','contact West Control','contact North Control','contact South Control','decimal','resume own navigation'])add(p,2);return [...hints].map(([phrase,boost])=>({phrase,boost}));}
function resetRecognition(){generation++;pending=null;keyHeld=null;preparing=false;Radio.cancel();LocalASR.release();localReadyLang=null;localQuality=null;controls();}
async function prepareEngine(){
 if(active())return;const mode=$('recognitionMode').value;
 if(whisper()){if(!LocalASR.supported){status.textContent='Local recording unavailable; choose Chrome or typed instructions.';return;}LocalASR.prepare(mode,$('backend').value,t=>status.textContent=t,controls);return;}
 if(mode==='standard'){status.textContent=Radio.supported?'Chrome standard ready (may use online recognition).':'Chrome recognition unavailable.';return;}
 preparing=true;controls();const g=generation,lang=$('recognitionLang').value;
 try{const ready=await Radio.prepareLocal(lang,t=>{if(g===generation)status.textContent=t;});if(g!==generation)return;localReadyLang=ready?lang:null;localQuality=ready?.quality||null;}
 catch(e){if(g===generation)status.textContent=e.message;}finally{if(g===generation){preparing=false;controls();}}
}
$('prepareLocal').onclick=prepareEngine;
for(const id of ['recognitionMode','backend','recognitionLang'])$(id).onchange=()=>{resetRecognition();prepareEngine();};
$('releaseModel').onclick=()=>{resetRecognition();status.textContent='Recognition cancelled; model released. Prepare again if using local ASR.';};
$('diag').onchange=controls;
function startTransmission(){
 if(active())return;Radio.init();pending=null;$('heard').textContent='';$('latency').textContent='';const g=generation;
 if(whisper()){if(!LocalASR.ready){status.textContent='Model not ready — click Retry / prepare engine.';return;}LocalASR.start({status:t=>{if(g===generation)status.textContent=t;},change:controls,result:(text,timing)=>{if(g===generation)handleVoice([{transcript:text}],timing);}});return;}
 const local=$('recognitionMode').value==='local';if(local&&localReadyLang!==$('recognitionLang').value){status.textContent='Language pack not ready — click Retry / prepare engine.';return;}
 Radio.listen({lang:$('recognitionLang').value,continuous:true,local,quality:localQuality,hints:local?vocabulary():[],result:c=>{if(g===generation)pending=c;},preview:t=>{if(g===generation)$('heard').textContent=t;},status:t=>{if(g===generation)status.textContent=t;},end:info=>{if(g!==generation)return;controls();if(pending){const c=pending;pending=null;handleVoice(c);}else if(!info.failed){status.textContent='No final speech recognised — try again';log('RECOGNITION','No final transcript received','error');}else log('RECOGNITION',status.textContent,'error');}});controls();
}
function stopTransmission(){if(whisper()){const wasStarting=LocalASR.phase==='starting';LocalASR.stop();if(wasStarting){status.textContent='Microphone opening cancelled; hold PTT until microphone active.';controls();}}else if(Radio.listening){status.textContent='Finishing transmission…';Radio.stop();controls();}}
ptt.onclick=()=>{if(keyHeld)return;if(Radio.listening||LocalASR.phase==='recording')stopTransmission();else startTransmission();};
// Reserve the configured PTT key before checking repeat or radio availability.
// Keep text entry and native select controls usable; a focused button must not steal PTT.
const typingTarget=e=>!!e.target?.closest?.('textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),[contenteditable]:not([contenteditable="false"])');
const pttKeyMatches=e=>e.code===$('pttKey').value&&$('pttKey').value!=='off';
window.addEventListener('keydown',e=>{
 if(!pttKeyMatches(e)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||typingTarget(e))return;
 e.preventDefault();
 if(e.repeat||keyHeld||active())return;
 keyHeld=e.code;startTransmission();
},true);
window.addEventListener('keyup',e=>{
 if(e.code===keyHeld){e.preventDefault();keyHeld=null;stopTransmission();return;}
 if(pttKeyMatches(e)&&!typingTarget(e)&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)e.preventDefault();
},true);
window.addEventListener('blur',()=>{if(keyHeld){keyHeld=null;stopTransmission();}});
$('command').onsubmit=e=>{e.preventDefault();if(active())return;Radio.init();const t=$('clearance').value;$('clearance').value='';command(t);};
run.onclick=()=>{Radio.init();running=!running;run.textContent=running?'Pause':'Start';};
$('reset').onclick=()=>{resetRecognition();lastRead=null;PilotDialogue.clear();$('heard').textContent='';$('latency').textContent='';running=false;radioQueue=[];nextRadio=0;Sim.reset();run.textContent='Start';$('log').replaceChildren();status.textContent='Exercise reset; preparing recognition…';controls();draw();prepareEngine();};
$('audio').onchange=e=>Radio.setMode(e.target.value);$('clearLog').onclick=()=>$('log').replaceChildren();
window.addEventListener('pagehide',()=>{generation++;LocalASR.release();Radio.cancel();});
function tick(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(running){Sim.step(dt*Number($('rate').value));radioQueue.push(...Sim.drainEvents());if(now-lastDraw>=200){draw();lastDraw=now;}pumpRadio(now);}requestAnimationFrame(tick);}draw();controls();requestAnimationFrame(tick);prepareEngine();
})().catch(e=>{document.getElementById('status').textContent='Simulator setup failed: '+e.message;console.error(e);});