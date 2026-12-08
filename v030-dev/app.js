'use strict';
(async()=>{const response=await fetch('./scenario.json?v=0210');if(!response.ok)throw Error('Scenario load: '+response.status);window.Sim=createSectorSim(await response.json());window.PilotDialogue=createSectorDialogue(Sim);const $=id=>document.getElementById(id), radar=$('radar'), status=$('status'),ptt=$('ptt'),radarPtt=$('radarPtt'),run=$('run');let running=false,finished=false,modeLocked=false,last=performance.now(),pending=null,generation=0,lastRead=null,localReadyLang=null,localQuality=null,preparing=false,keyHeld=null,txHeld=false,deferredVoice=null,radioQueue=[],nextRadio=0,lastDraw=0;$('radioTitle').textContent=Sim.central.name+' · '+Sim.central.frequency;$('scopeInfo').textContent='N ↑ · '+Sim.config.bounds.join(' × ')+' NM · FL'+Sim.config.floor+'–'+Sim.config.ceiling;
let strips=null,lists=null;
const flightData=FlightStrips.createStore(Sim),dataPosition=()=>$('positionMode').value!=='basic',listPosition=()=>$('positionMode').value==='lists';
const HMI=RadarHMI.create(Sim,radar,{scope:$('radarScope'),expandWorkstation:dataPosition,onControl:electronicAction,displayAircraft:a=>dataPosition()?flightData.displayAircraft(a):a,showAssignedSpeed:dataPosition,listLabels:listPosition,canEditData:a=>!!(a&&listPosition()&&FlightStrips.stripVisible(a,Sim.central.id)),onOpenMenu:(a,field)=>lists?.openEditor(a,field),onCloseMenu:()=>lists?.closeEditor(),onSelect:id=>{for(const row of $('traffic').children)row.classList.toggle('selected-aircraft',row.dataset.id===id);strips?.select(id);lists?.select(id);}});
const state=a=>a.out?'EXITED':a.radio==='transferred'?(a.released?'TRANSFERRED':'RELEASE REQUIRED'):a.radio==='transferring'?'TRANSFER PENDING':a.identified&&Sim.assumed(a)?'ASSUMED':a.radio==='contacted'?(Sim.manualControl&&!Sim.assumed(a)?'ASSUME'+(a.identified?'':' / ID?'):'IDENTIFY'):a.radio==='missed'?'MISSED CONTACT':'INBOUND';
const stripErrors=new Map();function stripError(id,field,message){if(id===null)stripErrors.clear();else if(message)stripErrors.set(id+' '+field,message);else stripErrors.delete(id+' '+field);const last=[...stripErrors].at(-1);$('stripFeedback').hidden=!last;$('stripFeedback').textContent=last?last[0].split(' ')[0]+': '+last[1]+' (Esc cancels edit)':'';}
strips=FlightStrips.create(Sim,$('stripRacks'),{store:flightData,pick:id=>HMI.pick(id),control:electronicAction,state,onEdit:()=>{HMI.draw();renderStats();},onError:stripError});
lists=TrafficLists.create(Sim,$('listRacks'),flightData,{pick:id=>HMI.pick(id),state,open:(id,field,button)=>{const r=button.getBoundingClientRect();HMI.openMenu({clientX:r.left,clientY:r.top},id,field);},closeMenu:()=>HMI.closeMenu(),onEdit:()=>{lists.draw();HMI.draw();renderStats();}});
let previousPosition=null;
function configurePosition(){const on=dataPosition(),isList=listPosition();HMI.closeMenu();if(previousPosition!==on){$('radioExtras').open=!on;$('commsDrawer').open=!on;previousPosition=on;}$('basicTraffic').hidden=on;$('stripPanel').hidden=!on;$('recordingLabel').hidden=!on;document.getElementById('workstation').classList.toggle('strip-position',on);document.getElementById('workstation').classList.toggle('list-position',isList);$('stripModeHint').textContent=($('recordingMode').value==='manual'?'Manual recording · I actual IAS; S assigned IAS.':'Automatic recording · I actual IAS; S assigned IAS.')+(isList?' Select a data field or right-click a label.':'');flightData.setMode($('recordingMode').value);strips.configure(on&&!isList,$('recordingMode').value);lists.configure(isList);HMI.focusState();}
for(const [id,other] of [['radioExtras','commsDrawer'],['commsDrawer','radioExtras']])$(id).addEventListener('toggle',()=>{if(dataPosition()&&$(id).open)$(other).open=false;});
function lockMode(){modeLocked=true;$('controlMode').disabled=true;$('positionMode').disabled=true;$('recordingMode').disabled=true;}
function electronicAction(action,a){const ok=action==='assume'?Sim.assume(a):action==='release'?Sim.release(a):false;if(ok){lockMode();log('SYSTEM',a.id+(action==='assume'?' electronically assumed'+(a.identified?'':'; verbal identification still required'):' electronically released; ownership passes at matching sector exit'));}else log('SYSTEM',a.id+' electronic action unavailable in current state.','error');draw();controls();}
const rows=new Map();
function draw(){
 strips.draw();lists.draw();HMI.draw();
 const conflicts=Sim.conflicts(),bad=new Set(conflicts.flat()),warnings=Sim.aircraft.filter(a=>a.warning).map(a=>a.id+' '+a.warning);
 $('alert').textContent=[conflicts.length?'LOSS OF SEPARATION: '+conflicts.map(p=>p.join('/')).join(', '):'',...warnings].filter(Boolean).join(' · ');
 const traffic=$('traffic'),inbound=[],outbound=[],visible=new Set();let assumed=0,waiting=0,transferred=0,exited=0,background=0;
 for(const a of Sim.aircraft){if(a.out){exited++;continue;}if(a.background){background++;continue;}visible.add(a.id);const e=Sim.nextExit(a),target=a.sector!==Sim.central.id&&a.entered?a.sector:e?.sector||'—',dist=a.sector!==Sim.central.id&&a.entered?0:e?.distance;
  const c=bad.has(a.id)?'#ff986c':RadarHMI.colour({...a,manualPending:Sim.manualControl&&!Sim.assumed(a)});
  let row=rows.get(a.id);
  if(!row){const d=document.createElement('div');d.className='traffic-row';d.dataset.id=a.id;d.tabIndex=0;d.setAttribute('role','button');const label=document.createElement('strong'),info=document.createElement('span');d.append(label,info);d.onclick=()=>HMI.pick(a.id);d.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();HMI.pick(a.id);}};traffic.append(d);row={d,label,info};rows.set(a.id,row);}
  row.d.classList.toggle('selected-aircraft',HMI.selected===a.id);row.label.style.color=c;row.label.textContent=a.id+' '+state(a)+' ';row.info.textContent='FL'+Math.round(a.fl)+' → '+a.tfl+' · IAS '+Math.round(a.ias)+' · GS '+Math.round(a.gs)+' · '+(a.sector||'—')+' · CTL '+(a.owner||'—')+' · '+(a.frequency||'upstream')+(a.warning?' · '+a.warning:'')+(a.request?.sent?' · REQ '+(a.request.kind==='level'?'FL'+a.request.value:'DIRECT '+a.request.value):'');
  if(a.radio==='transferred'||a.radio==='transferring')transferred++;else if(a.identified&&Sim.assumed(a))assumed++;else waiting++;
  if((!a.identified||!Sim.assumed(a))&&a.radio!=='transferred')inbound.push(a.id+' ('+state(a)+')');
  if(a.identified&&Sim.assumed(a)&&a.radio==='contacted'&&dist!=null&&dist<=18&&a.entered)outbound.push(a.id+' → '+target+' '+Math.round(dist)+' NM');
 }
 for(const [id,row] of rows)if(!visible.has(id)){row.d.remove();rows.delete(id);}
 $('clock').textContent=new Date(Math.floor(Sim.time)*1000).toISOString().slice(11,19);
 $('counts').textContent=assumed+' assumed · '+waiting+' inbound · '+transferred+' transferred/pending · '+Sim.summary().exited+' exited · '+(Sim.settings?Sim.scheduled:Sim.scheduled+' scheduled')+(Sim.settings?.backgroundRate?' · '+background+' background':'');
 $('flow').textContent='Inbound: '+(inbound.join(', ')||'none')+' | Ready for transfer: '+(outbound.join(', ')||'none');renderStats();
}
function log(who,msg,kind=''){const d=document.createElement('div');d.className='entry '+kind;const b=document.createElement('b');b.textContent=who+': ';d.append(b,msg);$('log').append(d);$('log').scrollTop=$('log').scrollHeight;}
const whisper=()=>['medium','small'].includes($('recognitionMode').value);
const engineBusy=()=>preparing||Radio.busy||Radio.listening||LocalASR.phase!=='idle';
const active=()=>txHeld||engineBusy();
function controls(){
 const local=whisper(),p=LocalASR.phase,busy=active(),recording=txHeld;
 for(const id of ['recognitionLang','recognitionMode','backend','pttKey','prepareLocal'])$(id).disabled=busy;
 $('recognitionLang').disabled=busy||local;$('backend').disabled=busy||!local;
 run.disabled=finished||(!running&&(preparing||p==='preparing'));$('controlMode').disabled=modeLocked||busy;$('positionMode').disabled=modeLocked||busy;$('recordingMode').disabled=modeLocked||busy||!dataPosition();$('configureExercise').disabled=running||busy||keyHeld!==null;$('statsButton').disabled=running;
 $('releaseModel').disabled=Radio.busy||(!local&&!preparing&&!Radio.listening);
 $('radioCheck').disabled=busy;$('replay').disabled=!lastRead||busy;
 ptt.disabled=keyHeld!==null||(!txHeld&&(engineBusy()||(local?!LocalASR.ready:!Radio.supported)));
 ptt.setAttribute('aria-pressed',String(recording));ptt.textContent=recording?(p==='starting'?'TX reserved · opening mic':p==='processing'||deferredVoice?'TX reserved · release PTT':'■ Finish transmission'):Radio.busy?'RX · Pilot transmitting':p==='processing'?'Processing…':p==='starting'?'Opening microphone…':'● Transmit';
 radarPtt.disabled=ptt.disabled;radarPtt.setAttribute('aria-pressed',String(recording));radarPtt.textContent=recording?'■ Finish TX':Radio.busy?'RX':p==='processing'?'Processing…':p==='starting'?'Opening mic…':'● PTT';
 $('clearance').disabled=busy;$('command').querySelector('button').disabled=busy;
 $('diagnosticsBlock').hidden=!$('diag').checked;
 $('radarRadio').textContent='Radio '+Sim.central.frequency+' · '+(recording?'TX':Radio.busy?'RX':p==='processing'?'PROCESSING':preparing||p==='preparing'?'LOADING':local&&!LocalASR.ready?'NOT READY':'CLEAR')+' · PTT '+($('pttKey').value==='Space'?'Space':$('pttKey').value==='KeyV'?'V':'off');
}
function playReadback(text,aircraft,after=()=>{},count=true){if(txHeld||Radio.listening||LocalASR.phase==='starting'||LocalASR.phase==='recording'){log('SYSTEM','Pilot transmission blocked by controller PTT.','error');after('Controller transmitting');return;}if(count)Sim.recordRadio();status.textContent='Pilot transmitting';const g=generation;Radio.speak(text,aircraft,error=>{if(g===generation){after(error);status.textContent=error||'Frequency clear';if(error)log('AUDIO',error,'error');nextRadio=performance.now()+800;controls();draw();}});controls();}
function pumpRadio(now){
 if(!running||active()||keyHeld||now<nextRadio)return;
 while(radioQueue.length){const event=radioQueue.shift(),a=event.aircraft;let text;if(event.type==='request'){if(!Sim.sendRequest(a,event.request))continue;text=PilotDialogue.requestReport(a,event.request);}else{if(!Sim.contact(a))continue;text=PilotDialogue.initialReport(a);}
  log(a.id,text,'pilot');lastRead={text,aircraft:a};playReadback(text,a);return;
 }
}
function command(t){
 if(!t.trim())return;lockMode();log('ATC',t);
 const r=PilotDialogue.process(t,Sim.aircraft,Sim.fixes);Sim.recordRadio(!!(r.ok&&(r.kind==='transfer'||r.ops?.some(o=>['heading','level','speed','resume'].includes(o.kind)))));
 if(r.kind==='initial-call'&&r.ok){if(Sim.contact(r.aircraft,true)){r.read=PilotDialogue.initialReport(r.aircraft);radioQueue=radioQueue.filter(e=>e.aircraft!==r.aircraft);log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);log('SYSTEM',r.aircraft.id+' contacted; awaiting identification.');}else log('SYSTEM','Inbound aircraft no longer available for initial contact.','error');}
 else if(r.kind==='transfer'&&r.ok){if(Sim.beginTransfer(r.aircraft,r.target)){r.read=PilotDialogue.transferReadback(r);log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft,error=>{const done=Sim.finishTransfer(r.aircraft,!error);log('SYSTEM',done?r.aircraft.id+' switched to '+r.aircraft.frequency+(Sim.manualControl?'; right-click label and Release to complete electronic handover.':'; control transfers at sector exit.'):'Frequency transfer not completed; repeat instruction.',done?'':'error');});}else log('SYSTEM','Transfer conditions changed; repeat instruction.','error');}
 else {if(r.ok&&r.kind==='request-response')Sim.respondRequest(r.aircraft,r.action);else if(r.ok&&r.kind!=='repeat')Sim.apply(r);else if(!r.ok)log('SYSTEM',r.error,'error');
  if(r.kind==='identified'||r.kind==='identified-clearance')log('SYSTEM',r.aircraft.id+' identified; '+(Sim.assumed(r.aircraft)?'control assumed.':'right-click label and Assume to take control.'));
  if(r.read){log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);}
  else status.textContent=r.ok?(r.aircraft&&Sim.manualControl&&!Sim.assumed(r.aircraft)?'Identified — electronic assumption required':'Aircraft identified — frequency clear'):'No readback — no unique active callsign on frequency';
 }
 nextRadio=performance.now()+800;controls();draw();
}
$('radioCheck').onclick=()=>{if(active())return;Radio.init();playReadback('Lufthansa one two three, readability five.',Sim.aircraft[0],undefined,false);};
$('replay').onclick=()=>{if(lastRead&&!active()){Radio.init();playReadback(lastRead.text,lastRead.aircraft,undefined,false);}};
function handleVoice(candidates,timing){
 if(txHeld){deferredVoice={candidates,timing};controls();return;}
 const top=candidates[0]?.transcript||'';
 $('heard').textContent=top;$('latency').textContent=timing?'Inference '+timing.inferenceMs+' ms · Finish to result '+timing.elapsedMs+' ms · '+timing.device:'Chrome recognition';
 if(!top.trim()){status.textContent='No speech recognised — no clearance applied';return;}
 log('HEARD',top);
 // Never execute a lower-ranked hypothesis. A conflicting valid alternative is surfaced, not silently chosen.
 const primary=PilotDialogue.inspect(top,Sim.aircraft,Sim.fixes);
 if(primary.ok&&candidates.length>1){
  const sig=r=>r.aircraft.id+'|'+JSON.stringify(r.ops)+'|'+r.kind+'|'+(r.target||'')+'|'+(r.action||'');
  const conflict=candidates.slice(1).map(c=>PilotDialogue.inspect(c.transcript,Sim.aircraft,Sim.fixes)).some(r=>r.ok&&sig(r)!==sig(primary));
  if(conflict){$('clearance').value=top;log('REVIEW','Conflicting recognition alternatives; nothing applied.','error');status.textContent='Review transcript or transmit again.';controls();return;}
 }
 command(top);
}
function vocabulary(){const hints=new Map();const add=(phrase,boost)=>hints.set(phrase,Math.max(hints.get(phrase)||0,boost));for(const a of Sim.aircraft.filter(a=>Sim.available(a)||Sim.canCall(a))){const call=a.telephony+' '+Phraseology.number(a.id.slice(3));add(a.telephony,3);add(call,3);add(Phraseology.voice(call),2);add(a.telephony+' '+a.id.slice(3),2);add(a.id,2);add(a.id.slice(0,3).split('').join(' ')+' '+Phraseology.number(a.id.slice(3)),2);}for(const fix of Object.keys(Sim.fixes))add(fix,2);for(const p of ['turn left heading','turn right heading','fly heading','climb to flight level','descend to flight level','maintain flight level','reduce speed','increase speed','maintain present speed','proceed direct','report heading','report flight level','say again','niner','knots','identified','radar contact','Central Control','radio check','report flight level','contact East Control','contact West Control','contact North Control','contact South Control','decimal','resume own navigation','stand by','unable','expect higher flight level','expect lower flight level','expect flight level','expect direct'])add(p,2);return [...hints].map(([phrase,boost])=>({phrase,boost}));}
function resetRecognition(){generation++;pending=null;keyHeld=null;txHeld=false;deferredVoice=null;preparing=false;Radio.cancel();LocalASR.release();localReadyLang=null;localQuality=null;controls();}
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
try{const settings=JSON.parse(localStorage.getItem('atm-sandbox-ui-v029')||'{}');if(typeof settings.diag==='boolean')$('diag').checked=settings.diag;if(typeof settings.open==='boolean')$('recognitionSettings').open=settings.open;if(['Space','KeyV','off'].includes(settings.ptt))$('pttKey').value=settings.ptt;}catch{}
function saveUI(){try{localStorage.setItem('atm-sandbox-ui-v029',JSON.stringify({diag:$('diag').checked,open:$('recognitionSettings').open,ptt:$('pttKey').value}));}catch{}}
$('diag').onchange=()=>{saveUI();controls();};$('recognitionSettings').addEventListener('toggle',saveUI);$('pttKey').onchange=()=>{saveUI();controls();};
function startTransmission(){
 if(active())return false;
 const local=$('recognitionMode').value==='local';if(whisper()&&!LocalASR.ready){status.textContent='Model not ready — click Retry / prepare engine.';return false;}if(!whisper()&&(!Radio.supported||(local&&localReadyLang!==$('recognitionLang').value))){status.textContent='Recognition not ready — prepare engine or use typed instructions.';return false;}
 txHeld=true;deferredVoice=null;controls();Radio.init();pending=null;$('heard').textContent='';$('latency').textContent='';const g=generation;
 if(whisper()){LocalASR.start({status:t=>{if(g===generation)status.textContent=t;},change:controls,result:(text,timing)=>{if(g===generation)handleVoice([{transcript:text}],timing);}});return true;}
 const started=Radio.listen({lang:$('recognitionLang').value,continuous:true,local,quality:localQuality,hints:local?vocabulary():[],result:c=>{if(g===generation)pending=c;},preview:t=>{if(g===generation)$('heard').textContent=t;},status:t=>{if(g===generation)status.textContent=t;},end:info=>{if(g!==generation)return;controls();if(pending){const c=pending;pending=null;handleVoice(c);}else if(!info.failed){status.textContent='No final speech recognised — try again';log('RECOGNITION','No final transcript received','error');}else log('RECOGNITION',status.textContent,'error');}});if(!started)txHeld=false;controls();return started;
}
function stopTransmission(){txHeld=false;nextRadio=performance.now()+800;const result=deferredVoice;deferredVoice=null;if(result){handleVoice(result.candidates,result.timing);controls();return;}if(whisper()){const wasStarting=LocalASR.phase==='starting';LocalASR.stop();if(wasStarting){status.textContent='Microphone opening cancelled; hold PTT until microphone active.';controls();}}else if(Radio.listening){status.textContent='Finishing transmission…';Radio.stop();}controls();}
function togglePTT(){if(keyHeld)return;if(txHeld)stopTransmission();else startTransmission();}
ptt.onclick=radarPtt.onclick=togglePTT;
// Reserve the configured PTT key before checking repeat or radio availability.
// Keep text entry and native select controls usable; a focused button must not steal PTT.
const typingTarget=e=>!!e.target?.closest?.('textarea,select,input[type=checkbox],input[type=radio],input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),[contenteditable]:not([contenteditable="false"])');
const pttKeyMatches=e=>e.code===$('pttKey').value&&$('pttKey').value!=='off';
window.addEventListener('keydown',e=>{
 if($('exerciseConfig').open||$('exerciseStats').open||!pttKeyMatches(e)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||typingTarget(e))return;
 e.preventDefault();
 if(e.repeat||keyHeld||active())return;
 keyHeld=e.code;if(!startTransmission())keyHeld=null;controls();
},true);
window.addEventListener('keyup',e=>{
 if(e.code===keyHeld){e.preventDefault();keyHeld=null;stopTransmission();return;}
 if(pttKeyMatches(e)&&!typingTarget(e)&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)e.preventDefault();
},true);
window.addEventListener('blur',()=>{if(keyHeld||txHeld){keyHeld=null;stopTransmission();}});
$('command').onsubmit=e=>{e.preventDefault();if(active())return;Radio.init();const t=$('clearance').value;$('clearance').value='';command(t);};
for(const id of ['positionMode','recordingMode'])$(id).onchange=()=>{if(modeLocked||active())return;configurePosition();draw();controls();};
$('controlMode').onchange=()=>{if(modeLocked)return;Sim.setManualControl($('controlMode').value==='manual');HMI.closeMenu();draw();controls();};
run.onclick=()=>{if(finished||$('exerciseConfig').open||$('exerciseStats').open)return;Radio.init();lockMode();running=!running;run.textContent=running?'Pause':'Start';controls();};
function resetExercise(configChange=false,newSettings=null){resetRecognition();lastRead=null;PilotDialogue.clear();$('heard').textContent='';$('latency').textContent='';running=false;finished=false;modeLocked=false;radioQueue=[];nextRadio=0;Sim.setManualControl($('controlMode').value==='manual');if(configChange){Sim.configure(newSettings);window.PilotDialogue=createSectorDialogue(Sim);}else Sim.reset();HMI.resetExercise();configurePosition();run.textContent='Start';$('log').replaceChildren();status.textContent='Exercise reset; preparing recognition…';controls();draw();prepareEngine();}
$('reset').onclick=()=>resetExercise();
const speechRateKey='atm-sandbox-dev-speech-rate';try{const saved=localStorage.getItem(speechRateKey);if(saved!==null&&saved.trim()!=='')Radio.setSpeechRate(saved);}catch{}
$('speechRate').value=String(Radio.speechRate);
$('speechRate').onchange=()=>{const rate=Radio.setSpeechRate($('speechRate').value);$('speechRate').value=String(rate);try{localStorage.setItem(speechRateKey,String(rate));}catch{}renderStats();};
$('audio').onchange=e=>Radio.setMode(e.target.value);$('clearLog').onclick=()=>$('log').replaceChildren();
window.addEventListener('pagehide',()=>{generation++;LocalASR.release();Radio.cancel();});
const fields=['rate','initial','vertical','complexity','duration','seed','levelRequests','directRequests','backgroundRate'];
function loadFields(s){const c=TrafficGenerator.validate(s);for(const k of fields)$('cfg-'+k).value=String(c[k]);$('cfg-mode').value=$('controlMode').value;$('cfg-position').value=$('positionMode').value;$('cfg-recording').value=$('recordingMode').value;$('cfg-recording').disabled=$('cfg-position').value==='basic';updatePreview();}
function configValues(){return TrafficGenerator.validate(Object.fromEntries(fields.map(k=>[k,$('cfg-'+k).value])));}
function updatePreview(){const s=configValues();$('cfgPreview').textContent=TrafficGenerator.identity(s,$('cfg-mode').value==='manual')+' · target '+s.rate+' inbound flights/h · mean interval '+Math.round(3600/s.rate)+' s · '+s.backgroundRate+' background/h';}
function renderStats(){const s=Sim.summary();$('exerciseName').textContent=s.exercise==='TUTORIAL'?'Tutorial · fixed scenario':s.exercise+' · '+s.settings.rate+'/h · '+s.settings.complexity;$('statsBrief').textContent=s.entries+' entries · '+s.peak+' peak in sector · '+s.lossEvents+' loss events';$('statsBody').textContent=[
 'Exercise: '+s.exercise,'Simulator: v0.3.0-dev.12','Working position: '+$('positionMode').value,'Flight-data recording: '+(dataPosition()?$('recordingMode').value:'not applicable'),'Flight-data edits: '+flightData.edits,'Pilot speech rate at export: '+Radio.speechRate+'%','Generator: '+(s.settings?TrafficGenerator.version:'fixed tutorial'),'Control: '+(Sim.manualControl?'Manual':'Automatic'),'Elapsed simulated seconds: '+Math.round(s.time),'Configuration: '+(s.settings?JSON.stringify(s.settings):'fixed'),'Entries (excludes initial aircraft): '+s.entries,'Actual entry rate (per hour): '+s.entryRate.toFixed(1),'Inbound flights delayed by upstream separation check: '+s.admissionDelays,'Total admitted-flight schedule delay (seconds): '+Math.round(s.admissionDelaySeconds),'Background flights admitted: '+s.backgroundSpawned,'Background flights exited: '+s.backgroundExited,'Background flights delayed: '+s.backgroundDelays,'Initial aircraft adjusted during setup: '+s.initialAdjusted,'Initial aircraft omitted if no safe placement found: '+s.initialOmitted,'Assumed (includes initial): '+s.assumed,'Communications transfers: '+s.transferred,'Central exits: '+s.sectorExits,'Display exits: '+s.exited,'Average occupancy: '+s.average.toFixed(1),'Peak occupancy: '+s.peak,'Actual loss-of-separation episodes (pairs): '+s.lossEvents,'Total pair-seconds below both minima: '+s.lossPairSeconds.toFixed(1),'Missed identification/assumption at exit: '+s.missedIdentification,'Missed handover/release at exit: '+s.missedHandover,'ATC/pilot transmissions (incl. typed): '+s.transmissions,'Accepted clearance transmissions: '+s.clearances,'Pilot requests sent: '+s.requests,'Pilot request repetitions: '+s.requestRepeats,'Requests granted: '+s.granted,'Requests denied: '+s.denied,'Completed central transits: '+s.completedTransits,'Distance in sector (NM, approximate): '+s.actualDistance.toFixed(1),'Original planned distance for same completed transits (NM): '+s.plannedDistance.toFixed(1)
 ].join('\n');}
$('configureExercise').onclick=()=>{if(running||active())return;loadFields(Sim.settings||TrafficGenerator.defaults);$('cfgPreset').value='custom';$('exerciseConfig').showModal();};
$('cfgPreset').onchange=()=>{const p=TrafficGenerator.presets[$('cfgPreset').value];if(p){const current=configValues(),position=$('cfg-position').value,recording=$('cfg-recording').value,control=$('cfg-mode').value;loadFields({...current,...p});$('cfg-position').value=position;$('cfg-recording').value=recording;$('cfg-mode').value=control;$('cfg-recording').disabled=position==='basic';updatePreview();}};
for(const k of fields)$('cfg-'+k).oninput=()=>{$('cfgPreset').value='custom';updatePreview();};$('cfg-mode').onchange=updatePreview;$('cfg-position').onchange=()=>{$('cfg-recording').disabled=$('cfg-position').value==='basic';updatePreview();};$('cfg-recording').onchange=updatePreview;
$('cfgNewSeed').onclick=()=>{const a=new Uint32Array(2);crypto.getRandomValues(a);$('cfg-seed').value=Array.from(a,x=>x.toString(16)).join('');updatePreview();};
$('cfgCancel').onclick=()=>$('exerciseConfig').close();
$('cfgApply').onclick=()=>{if(running||active())return;const s=configValues();$('controlMode').value=$('cfg-mode').value;$('positionMode').value=$('cfg-position').value;$('recordingMode').value=$('cfg-recording').value;$('exerciseConfig').close();resetExercise(true,s);};
$('cfgDefault').onclick=()=>{if(running||active())return;$('controlMode').value='auto';$('exerciseConfig').close();resetExercise(true,null);};
$('statsButton').onclick=()=>{renderStats();$('exerciseStats').showModal();};$('statsClose').onclick=()=>$('exerciseStats').close();
$('statsDownload').onclick=()=>{const b=new Blob([$ ('statsBody').textContent],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='ATM-'+Sim.summary().exercise+'-statistics.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function tick(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(running){const elapsed=Math.min(dt*Number($('rate').value),Sim.limit-Sim.time);if(elapsed>0)Sim.step(elapsed);radioQueue.push(...Sim.drainEvents());if(Sim.time>=Sim.limit){running=false;finished=true;radioQueue=[];run.textContent='Finished';log('SYSTEM','Exercise duration completed; open Statistics or Reset.');draw();controls();}else{if(now-lastDraw>=200){draw();lastDraw=now;}pumpRadio(now);}}requestAnimationFrame(tick);}configurePosition();draw();controls();requestAnimationFrame(tick);prepareEngine();
})().catch(e=>{document.getElementById('status').textContent='Simulator setup failed: '+e.message;console.error(e);});