'use strict';
(()=>{const $=id=>document.getElementById(id), radar=$('radar'), status=$('status'),ptt=$('ptt'),run=$('run');let running=false,last=performance.now(),pending=null,generation=0,lastRead=null,localReadyLang=null,localQuality=null,preparing=false,keyHeld=null;const ns='http://www.w3.org/2000/svg';
function el(tag,attrs={},str){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(str!=null)n.textContent=str;radar.append(n);return n;}
function draw(){radar.replaceChildren();for(let x=0;x<=200;x+=10)el('line',{x1:x,x2:x,y1:0,y2:130,stroke:'#20353d','stroke-width':.22});for(let y=0;y<=130;y+=10)el('line',{x1:0,x2:200,y1:y,y2:y,stroke:'#20353d','stroke-width':.22});
for(const [name,[x,y]] of Object.entries(Sim.fixes)){el('path',{d:'M'+x+' '+(y-1.6)+'l-1.6 3.2h3.2z',stroke:'#7899a1',fill:'none','stroke-width':.35});el('text',{x:x+2,y:y-1,fill:'#91aeb5','font-size':2.8,'font-family':'monospace'},name);}
const conflict=Sim.conflicts(),bad=new Set(conflict.flat());$('alert').textContent=conflict.length?'LOSS OF SEPARATION: '+conflict.map(p=>p.join('/')).join(', '):'';
for(const a of Sim.aircraft){if(a.out)continue;const c=bad.has(a.id)?'#ff986c':'#87e8ae',r=a.h*Math.PI/180;for(const [x,y] of a.trail)el('circle',{cx:x,cy:y,r:.45,fill:c,opacity:.45});el('line',{x1:a.x,y1:a.y,x2:a.x+Math.sin(r)*a.gs/60,y2:a.y-Math.cos(r)*a.gs/60,stroke:c,'stroke-width':.45});el('path',{d:'M'+a.x+' '+(a.y-1.2)+'l1.2 1.2 -1.2 1.2 -1.2 -1.2z',fill:c});const tx=a.x>150?a.x-33:a.x+4,ty=a.y<10?a.y+8:a.y-4;el('line',{x1:a.x,y1:a.y,x2:tx,y2:ty,stroke:c,'stroke-width':.25});for(const [i,t] of [a.id+' '+a.type,Math.round(a.fl)+' '+(a.tfl>Math.round(a.fl)?'↑':a.tfl<Math.round(a.fl)?'↓':'=')+' '+a.tfl+' '+Math.round(a.ias)].entries())el('text',{x:tx,y:ty+i*3.4,fill:c,'font-family':'monospace','font-size':3},t);}
$('clock').textContent=new Date(Math.floor(Sim.time)*1000).toISOString().slice(11,19);const traffic=$('traffic');traffic.replaceChildren();for(const a of Sim.aircraft){const d=document.createElement('div');d.className='traffic-row';const b=document.createElement('strong');b.textContent=a.id+' ';d.append(b, a.out?'OUT OF SECTOR': 'FL'+Math.round(a.fl)+' → '+a.tfl+' · HDG '+String(Math.round(a.h)%360||360).padStart(3,'0')+' · IAS '+Math.round(a.ias));traffic.append(d);}}
function log(who,msg,kind=''){const d=document.createElement('div');d.className='entry '+kind;const b=document.createElement('b');b.textContent=who+': ';d.append(b,msg);$('log').append(d);$('log').scrollTop=$('log').scrollHeight;}
const whisper=()=>['medium','small'].includes($('recognitionMode').value);
const active=()=>preparing||Radio.busy||Radio.listening||LocalASR.phase!=='idle';
function controls(){
 const local=whisper(),p=LocalASR.phase,busy=active(),recording=local?p==='recording':Radio.listening;
 for(const id of ['recognitionLang','recognitionMode','backend','pttKey','prepareLocal'])$(id).disabled=busy;
 $('recognitionLang').disabled=busy||local;$('backend').disabled=busy||!local;
 $('releaseModel').disabled=Radio.busy||(!local&&!preparing&&!Radio.listening);
 $('radioCheck').disabled=busy;$('replay').disabled=!lastRead||busy;
 ptt.disabled=Radio.busy||preparing||(local?(p!=='idle'&&p!=='recording')||!LocalASR.ready:!Radio.supported);
 ptt.setAttribute('aria-pressed',String(recording));ptt.textContent=recording?'■ Finish transmission':Radio.busy?'RX · Pilot transmitting':p==='processing'?'Processing…':p==='starting'?'Opening microphone…':'● Transmit';
 $('clearance').disabled=busy;$('command').querySelector('button').disabled=busy;
 $('heardLine').hidden=!$('diag').checked;$('latency').hidden=!$('diag').checked;
}
function playReadback(text,aircraft){status.textContent='Pilot transmitting';const g=generation;Radio.speak(text,aircraft,error=>{if(g===generation){status.textContent=error||'Frequency clear';if(error)log('AUDIO',error,'error');controls();}});controls();}
function command(t){
 if(!t.trim())return;log('ATC',t);
 const r=PilotDialogue.process(t,Sim.aircraft,Sim.fixes);
 if(r.ok&&r.kind!=='repeat')Sim.apply(r);
 else if(!r.ok)log('SYSTEM',r.error,'error');
 if(r.read){log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);}
 else status.textContent='No readback — no unique active callsign';
 controls();draw();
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
  const sig=r=>r.aircraft.id+'|'+JSON.stringify(r.ops)+'|'+r.kind;
  const conflict=candidates.slice(1).map(c=>PilotDialogue.inspect(c.transcript,Sim.aircraft,Sim.fixes)).some(r=>r.ok&&sig(r)!==sig(primary));
  if(conflict){$('clearance').value=top;log('REVIEW','Conflicting recognition alternatives; nothing applied.','error');status.textContent='Review transcript or transmit again.';controls();return;}
 }
 command(top);
}
function vocabulary(){const hints=new Map();const add=(phrase,boost)=>hints.set(phrase,Math.max(hints.get(phrase)||0,boost));for(const a of Sim.aircraft.filter(a=>!a.out)){const call=a.telephony+' '+Phraseology.number(a.id.slice(3));add(a.telephony,3);add(call,3);add(Phraseology.voice(call),2);add(a.telephony+' '+a.id.slice(3),2);}for(const fix of Object.keys(Sim.fixes))add(fix,2);for(const p of ['turn left heading','turn right heading','fly heading','climb to flight level','descend to flight level','maintain flight level','reduce speed','increase speed','maintain present speed','proceed direct','report heading','report flight level','say again','niner','knots'])add(p,2);return [...hints].map(([phrase,boost])=>({phrase,boost}));}
function resetRecognition(){generation++;pending=null;keyHeld=null;preparing=false;Radio.cancel();LocalASR.release();localReadyLang=null;localQuality=null;controls();}
$('prepareLocal').onclick=async()=>{
 if(active())return;Radio.init();const mode=$('recognitionMode').value;
 if(whisper()){if(!LocalASR.supported){status.textContent='Local recording unavailable; choose Chrome or typed instructions.';return;}LocalASR.prepare(mode,$('backend').value,t=>status.textContent=t,controls);return;}
 if(mode==='standard'){status.textContent=Radio.supported?'Chrome standard ready (may use online recognition).':'Chrome recognition unavailable.';return;}
 preparing=true;controls();const g=generation,lang=$('recognitionLang').value;
 try{const ready=await Radio.prepareLocal(lang,t=>{if(g===generation)status.textContent=t;});if(g!==generation)return;localReadyLang=ready?lang:null;localQuality=ready?.quality||null;}
 catch(e){if(g===generation)status.textContent=e.message;}finally{if(g===generation){preparing=false;controls();}}
};
for(const id of ['recognitionMode','backend','recognitionLang'])$(id).onchange=()=>{resetRecognition();status.textContent=whisper()?'Prepare selected Whisper model.':$('recognitionMode').value==='local'?'Prepare local language pack.':'Chrome standard selected.';};
$('releaseModel').onclick=()=>{resetRecognition();status.textContent='Recognition cancelled; model released. Prepare again if using local ASR.';};
$('diag').onchange=controls;
function startTransmission(){
 if(active())return;Radio.init();pending=null;$('heard').textContent='';$('latency').textContent='';const g=generation;
 if(whisper()){if(!LocalASR.ready){status.textContent='Prepare selected Whisper model first.';return;}LocalASR.start({status:t=>{if(g===generation)status.textContent=t;},change:controls,result:(text,timing)=>{if(g===generation)handleVoice([{transcript:text}],timing);}});return;}
 const local=$('recognitionMode').value==='local';if(local&&localReadyLang!==$('recognitionLang').value){status.textContent='Prepare local language pack first.';return;}
 Radio.listen({lang:$('recognitionLang').value,continuous:true,local,quality:localQuality,hints:local?vocabulary():[],result:c=>{if(g===generation)pending=c;},preview:t=>{if(g===generation)$('heard').textContent=t;},status:t=>{if(g===generation)status.textContent=t;},end:info=>{if(g!==generation)return;controls();if(pending){const c=pending;pending=null;handleVoice(c);}else if(!info.failed){status.textContent='No final speech recognised — try again';log('RECOGNITION','No final transcript received','error');}else log('RECOGNITION',status.textContent,'error');}});controls();
}
function stopTransmission(){if(whisper()){const wasStarting=LocalASR.phase==='starting';LocalASR.stop();if(wasStarting){status.textContent='Microphone opening cancelled; hold PTT until microphone active.';controls();}}else if(Radio.listening){status.textContent='Finishing transmission…';Radio.stop();controls();}}
ptt.onclick=()=>{if(keyHeld)return;if(Radio.listening||LocalASR.phase==='recording')stopTransmission();else startTransmission();};
window.addEventListener('keydown',e=>{if(e.code!==$('pttKey').value||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest?.('input,textarea,select,button,[contenteditable]')||active())return;e.preventDefault();keyHeld=e.code;startTransmission();});
window.addEventListener('keyup',e=>{if(e.code!==keyHeld)return;e.preventDefault();keyHeld=null;stopTransmission();});
window.addEventListener('blur',()=>{if(keyHeld){keyHeld=null;stopTransmission();}});
$('command').onsubmit=e=>{e.preventDefault();if(active())return;Radio.init();const t=$('clearance').value;$('clearance').value='';command(t);};
run.onclick=()=>{Radio.init();running=!running;run.textContent=running?'Pause':'Start';};
$('reset').onclick=()=>{resetRecognition();lastRead=null;PilotDialogue.clear();$('heard').textContent='';$('latency').textContent='';running=false;Sim.reset();run.textContent='Start';$('log').replaceChildren();status.textContent='Exercise reset; prepare local model again.';controls();draw();};
$('audio').onchange=e=>Radio.setMode(e.target.value);$('clearLog').onclick=()=>$('log').replaceChildren();
window.addEventListener('pagehide',()=>{generation++;LocalASR.release();Radio.cancel();});
function tick(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(running){Sim.step(dt*Number($('rate').value));draw();}requestAnimationFrame(tick);}draw();controls();if(!LocalASR.supported)status.textContent='Local ASR unavailable — choose Chrome or typed instructions.';requestAnimationFrame(tick);
})();