'use strict';
(async()=>{const response=await fetch('../v0210/scenario.json?v=0210');if(!response.ok)throw Error('Scenario load: '+response.status);window.Sim=createSectorSim(await response.json());window.PilotDialogue=createSectorDialogue(Sim);const $=id=>document.getElementById(id), radar=$('radar'), status=$('status'),ptt=$('ptt'),radarPtt=$('radarPtt'),run=$('run');let running=false,finished=false,modeLocked=false,last=performance.now(),pending=null,generation=0,lastRead=null,localReadyLang=null,localQuality=null,preparing=false,keyHeld=null,txHeld=false,deferredVoice=null,radioQueue=[],nextRadio=0,lastDraw=0,pttReleaseAt=null,commandMeta=null;const D=window.VoiceDiagnostics;$('radioTitle').textContent=Sim.central.name+' · '+Sim.central.frequency;$('scopeInfo').textContent='N ↑ · '+Sim.config.bounds.join(' × ')+' NM · FL'+Sim.config.floor+'–'+Sim.config.ceiling;
const HMI=RadarHMI.create(Sim,radar,{scope:$('radarScope'),onControl:electronicAction,onSelect:id=>{for(const row of $('traffic').children)row.classList.toggle('selected-aircraft',row.dataset.id===id);}});
const state=a=>a.out?'EXITED':a.radio==='transferred'?(a.released?'TRANSFERRED':'RELEASE REQUIRED'):a.radio==='transferring'?'TRANSFER PENDING':a.identified&&Sim.assumed(a)?'ASSUMED':a.radio==='contacted'?(Sim.manualControl&&!Sim.assumed(a)?'ASSUME'+(a.identified?'':' / ID?'):'IDENTIFY'):a.radio==='missed'?'MISSED CONTACT':'INBOUND';
function lockMode(){modeLocked=true;$('controlMode').disabled=true;}
function electronicAction(action,a){const ok=action==='assume'?Sim.assume(a):action==='release'?Sim.release(a):false;if(ok){lockMode();log('SYSTEM',a.id+(action==='assume'?' electronically assumed'+(a.identified?'':'; verbal identification still required'):' electronically released; ownership passes at matching sector exit'));}else log('SYSTEM',a.id+' electronic action unavailable in current state.','error');draw();controls();}
const rows=new Map();
function draw(){
 HMI.draw();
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
function log(who,msg,kind=''){if(kind==='error')D.add('simulator_message',{source:who,detail:msg,outcome:'error'});const d=document.createElement('div');d.className='entry '+kind;const b=document.createElement('b');b.textContent=who+': ';d.append(b,msg);$('log').append(d);$('log').scrollTop=$('log').scrollHeight;}
const whisper=()=>['medium','small'].includes($('recognitionMode').value);
const engineBusy=()=>preparing||Radio.busy||Radio.listening||LocalASR.phase!=='idle';
const active=()=>txHeld||engineBusy();
function controls(){
 const local=whisper(),p=LocalASR.phase,busy=active(),recording=txHeld;
 for(const id of ['recognitionLang','recognitionMode','backend','callsignMode','pttKey','prepareLocal'])$(id).disabled=busy;
 $('recognitionLang').disabled=busy||local;$('backend').disabled=busy||!local;
 run.disabled=finished||(!running&&(preparing||p==='preparing'||Radio.preparing));$('controlMode').disabled=modeLocked||busy;$('configureExercise').disabled=running||busy||keyHeld!==null;$('statsButton').disabled=running;
 $('releaseModel').disabled=Radio.busy||(!local&&!preparing&&!Radio.listening);
 $('radioCheck').disabled=busy;$('replay').disabled=!lastRead||busy;
 ptt.disabled=keyHeld!==null||(!txHeld&&(engineBusy()||(local?!LocalASR.ready:!Radio.supported)));
 ptt.setAttribute('aria-pressed',String(recording));ptt.textContent=recording?(p==='starting'?'TX reserved · opening mic':p==='processing'||deferredVoice?'TX reserved · release PTT':'■ Finish transmission'):Radio.busy?'RX · Pilot transmitting':p==='processing'?'Processing…':p==='starting'?'Opening microphone…':'● Transmit';
 radarPtt.disabled=ptt.disabled;radarPtt.setAttribute('aria-pressed',String(recording));radarPtt.textContent=recording?'■ Finish TX':Radio.busy?'RX':p==='processing'?'Processing…':p==='starting'?'Opening mic…':'● PTT';
 $('clearance').disabled=busy;$('command').querySelector('button').disabled=busy;
 $('voiceEngine').disabled=running||busy;$('prepareVoice').disabled=running||busy||$('voiceEngine').value!=='kokoro'||Radio.ready;$('releaseVoice').disabled=running||(!Radio.preparing&&(busy||!Radio.ready));$('voiceRate').disabled=running||busy||$('voiceEngine').value!=='kokoro';
 $('diagnosticsBlock').hidden=!$('diag').checked;
 $('radarRadio').textContent='Radio '+Sim.central.frequency+' · '+(recording?'TX':Radio.busy?'RX':p==='processing'?'PROCESSING':preparing||p==='preparing'?'LOADING':local&&!LocalASR.ready?'NOT READY':'CLEAR')+' · PTT '+($('pttKey').value==='Space'?'Space':$('pttKey').value==='KeyV'?'V':'off');
}
function playReadback(text,aircraft,after=()=>{},count=true,meta=null){if(txHeld||Radio.listening||LocalASR.phase==='starting'||LocalASR.phase==='recording'){log('SYSTEM','Pilot transmission blocked by controller PTT.','error');after('Controller transmitting');return;}if(count)Sim.recordRadio();status.textContent='Pilot reply pending / transmitting';const g=generation;Radio.speak(text,aircraft,error=>{if(g===generation){after(error);status.textContent=error||'Frequency clear';if(error)log('AUDIO',error,'error');nextRadio=performance.now()+800;controls();draw();}},meta||commandMeta||{source:'radio check/replay'});controls();}
function pumpRadio(now){
 if(!running||active()||keyHeld||now<nextRadio)return;
 while(radioQueue.length){const event=radioQueue.shift(),a=event.aircraft;let text;if(event.type==='request'){if(!Sim.sendRequest(a,event.request)){D.add('pilot_queue_skipped',{aircraft:a.id,kind:event.type,queueWaitMs:Math.round(now-(event.queuedAt??now))});continue;}text=PilotDialogue.requestReport(a,event.request);}else{if(!Sim.contact(a)){D.add('pilot_queue_skipped',{aircraft:a.id,kind:event.type,queueWaitMs:Math.round(now-(event.queuedAt??now))});continue;}text=PilotDialogue.initialReport(a);}
  log(a.id,text,'pilot');lastRead={text,aircraft:a};playReadback(text,a,undefined,true,{source:event.type,queueWaitMs:Math.round(now-(event.queuedAt??now)),queueDepth:radioQueue.length});return;
 }
}
function command(t,meta={source:'typed'}){
 if(!t.trim())return;lockMode();log('ATC',t);
 const started=performance.now();const r=PilotDialogue.process(t,Sim.aircraft,Sim.fixes);const interpretationMs=performance.now()-started;commandMeta={...meta,interpretationMs};D.add('interpretation',{...commandMeta,text:t,outcome:r.ok?'accepted':'rejected',kind:r.kind,aircraft:r.aircraft?.id||''});Sim.recordRadio(!!(r.ok&&(r.kind==='transfer'||r.ops?.some(o=>['heading','level','speed','resume'].includes(o.kind)))));
 if(r.kind==='initial-call'&&r.ok){if(Sim.contact(r.aircraft,true)){r.read=PilotDialogue.initialReport(r.aircraft);radioQueue=radioQueue.filter(e=>e.aircraft!==r.aircraft);log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);log('SYSTEM',r.aircraft.id+' contacted; awaiting identification.');}else log('SYSTEM','Inbound aircraft no longer available for initial contact.','error');}
 else if(r.kind==='transfer'&&r.ok){if(Sim.beginTransfer(r.aircraft,r.target)){r.read=PilotDialogue.transferReadback(r);log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft,error=>{const done=Sim.finishTransfer(r.aircraft,!error);log('SYSTEM',done?r.aircraft.id+' switched to '+r.aircraft.frequency+(Sim.manualControl?'; right-click label and Release to complete electronic handover.':'; control transfers at sector exit.'):'Frequency transfer not completed; repeat instruction.',done?'':'error');});}else log('SYSTEM','Transfer conditions changed; repeat instruction.','error');}
 else {if(r.ok&&r.kind==='request-response')Sim.respondRequest(r.aircraft,r.action);else if(r.ok&&r.kind!=='repeat')Sim.apply(r);else if(!r.ok)log('SYSTEM',r.error,'error');
  if(r.kind==='identified'||r.kind==='identified-clearance')log('SYSTEM',r.aircraft.id+' identified; '+(Sim.assumed(r.aircraft)?'control assumed.':'right-click label and Assume to take control.'));
  if(r.read){log(r.aircraft.id,r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);}
  else status.textContent=r.ok?(r.aircraft&&Sim.manualControl&&!Sim.assumed(r.aircraft)?'Identified — electronic assumption required':'Aircraft identified — frequency clear'):'No readback — no unique active callsign on frequency';
 }
 commandMeta=null;nextRadio=performance.now()+800;controls();draw();
}
$('radioCheck').onclick=()=>{if(active())return;Radio.init();playReadback('Lufthansa one two three, readability five.',Sim.aircraft[0],undefined,false);};
$('replay').onclick=()=>{if(lastRead&&!active()){Radio.init();playReadback(lastRead.text,lastRead.aircraft,undefined,false);}};
function matchVoice(raw){
 const roster=[...TrafficGenerator.roster,...(Sim.config.roster||Sim.config.traffic)];
 return CallsignMatcher.resolve(raw,{aircraft:Sim.aircraft,roster,available:Sim.available,canCall:Sim.canCall,normalize:Phraseology.normalize,address:BasicDialogue.address});
}
function handleVoice(candidates,timing){
 if(txHeld){deferredVoice={candidates,timing};controls();return;}
 const top=candidates[0]?.transcript||'';const releaseAt=pttReleaseAt;pttReleaseAt=null;const voiceMeta={source:'PTT',pttReleaseAt:releaseAt??'',recognitionWallMs:releaseAt==null?'':Math.round(performance.now()-releaseAt),asrInferenceMs:timing?.inferenceMs??'',asrFinishToResultMs:timing?.elapsedMs??'',asrDevice:timing?.device??'browser'};D.add('recognition_result',{...voiceMeta,text:top});
 $('heard').textContent=top;$('latency').textContent=timing?'Inference '+timing.inferenceMs+' ms · Finish to result '+timing.elapsedMs+' ms · '+timing.device:'Chrome recognition';
 if(!top.trim()){status.textContent='No speech recognised — no clearance applied';return;}
 log('HEARD',top);
 // Compare both address modes on the identical raw transcript, without mutating dialogue.
 const strict=PilotDialogue.inspect(top,Sim.aircraft,Sim.fixes);
 const started=performance.now(),match=(strict.ok||strict.aircraft)?{text:top,corrected:false,reason:'existing-address'}:matchVoice(top),matchMs=performance.now()-started;
 const adaptive=match.corrected?PilotDialogue.inspect(match.text,Sim.aircraft,Sim.fixes):strict;
 const mode=$('callsignMode').value,useAdaptive=mode==='adaptive';
 const selected=useAdaptive?match.text:top,primary=useAdaptive?adaptive:strict;
 const matchMeta={callsignMode:mode,matchReason:match.reason,matchedCandidate:match.candidate||'',matchScore:match.score??'',matchMargin:match.margin??'',matchThreshold:match.threshold??'',runnerUp:match.runnerUp||'',heardName:match.heardName||'',flightDigits:match.flight||'',matchMs,adaptiveCorrection:match.corrected,appliedCorrection:useAdaptive&&match.corrected,strictOutcome:strict.ok?'accepted':'rejected',strictKind:strict.kind,strictAircraft:strict.aircraft?.id||'',adaptiveOutcome:adaptive.ok?'accepted':'rejected',adaptiveKind:adaptive.kind,adaptiveAircraft:adaptive.aircraft?.id||'',rawTranscript:top,resolvedTranscript:selected};
 $('callsignMatch').textContent=match.corrected?(useAdaptive?'Callsign matched: ':'Adaptive would match: ')+match.heardName+' '+match.flight+' → '+match.candidate+(adaptive.ok?'':' · instruction not accepted'):(strict.aircraft?'Callsign: '+strict.aircraft.id:match.reason==='existing-address'?'Callsign recognised; aircraft or instruction not available.':'No reliable callsign match — repeat transmission.');
 // Never execute a lower-ranked hypothesis. Check BOTH original and corrected alternatives.
 // An existing exact alternative takes precedence as a conflict, not as a replacement.
 if(primary.ok&&candidates.length>1){
  const sig=r=>r.aircraft.id+'|'+JSON.stringify(r.ops)+'|'+r.kind+'|'+(r.target||'')+'|'+(r.action||'');
  const conflict=candidates.slice(1).some(c=>{
   const r=PilotDialogue.inspect(c.transcript,Sim.aircraft,Sim.fixes);
   if(r.ok&&sig(r)!==sig(primary))return true;
   if(!useAdaptive)return false;
   const other=matchVoice(c.transcript);
   if(!other.corrected)return false;
   const adjusted=PilotDialogue.inspect(other.text,Sim.aircraft,Sim.fixes);
   return adjusted.ok&&sig(adjusted)!==sig(primary);
  });
  if(conflict){$('clearance').value=top;D.add('callsign_match',{...voiceMeta,...matchMeta,text:top,outcome:'conflicting-alternatives',appliedCorrection:false});D.add('recognition_conflict',{...voiceMeta,...matchMeta,outcome:'rejected',appliedCorrection:false});log('REVIEW','Conflicting recognition alternatives; nothing applied.','error');status.textContent='Review transcript or transmit again.';controls();return;}
 }
 D.add('callsign_match',{...voiceMeta,...matchMeta,text:top});
 if(useAdaptive&&match.corrected)log('CALLSIGN',match.heardName+' '+match.flight+' → '+match.candidate);
 command(selected,{...voiceMeta,...matchMeta});
}
function vocabulary(){const hints=new Map();const add=(phrase,boost)=>hints.set(phrase,Math.max(hints.get(phrase)||0,boost));for(const a of Sim.aircraft.filter(a=>Sim.available(a)||Sim.canCall(a))){const call=a.telephony+' '+Phraseology.number(a.id.slice(3));add(a.telephony,3);add(call,3);add(Phraseology.voice(call),2);add(a.telephony+' '+a.id.slice(3),2);add(a.id,2);add(a.id.slice(0,3).split('').join(' ')+' '+Phraseology.number(a.id.slice(3)),2);}for(const fix of Object.keys(Sim.fixes))add(fix,2);for(const p of ['turn left heading','turn right heading','fly heading','climb to flight level','descend to flight level','maintain flight level','reduce speed','increase speed','maintain present speed','proceed direct','report heading','report flight level','say again','niner','knots','identified','radar contact','Central Control','radio check','report flight level','contact East Control','contact West Control','contact North Control','contact South Control','decimal','resume own navigation','stand by','unable','expect higher flight level','expect lower flight level','expect flight level','expect direct'])add(p,2);return [...hints].map(([phrase,boost])=>({phrase,boost}));}
function resetRecognition(){generation++;pttReleaseAt=null;commandMeta=null;pending=null;keyHeld=null;txHeld=false;deferredVoice=null;preparing=false;Radio.cancel();LocalASR.release();localReadyLang=null;localQuality=null;controls();}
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
$('callsignMode').onchange=()=>D.add('callsign_mode',{callsignMode:$('callsignMode').value});$('diag').onchange=()=>{saveUI();controls();};$('recognitionSettings').addEventListener('toggle',saveUI);$('pttKey').onchange=()=>{saveUI();controls();};
function startTransmission(){
 if(active())return false;
 const local=$('recognitionMode').value==='local';if(whisper()&&!LocalASR.ready){status.textContent='Model not ready — click Retry / prepare engine.';return false;}if(!whisper()&&(!Radio.supported||(local&&localReadyLang!==$('recognitionLang').value))){status.textContent='Recognition not ready — prepare engine or use typed instructions.';return false;}
 txHeld=true;pttReleaseAt=null;D.add('ptt_start');deferredVoice=null;controls();Radio.init();pending=null;$('heard').textContent='';$('latency').textContent='';$('callsignMatch').textContent='';const g=generation;
 if(whisper()){LocalASR.start({status:t=>{if(g===generation)status.textContent=t;},change:controls,result:(text,timing)=>{if(g===generation)handleVoice([{transcript:text}],timing);}});return true;}
 const started=Radio.listen({lang:$('recognitionLang').value,continuous:true,local,quality:localQuality,hints:local?vocabulary():[],result:c=>{if(g===generation)pending=c;},preview:t=>{if(g===generation)$('heard').textContent=t;},status:t=>{if(g===generation)status.textContent=t;},end:info=>{if(g!==generation)return;controls();if(pending){const c=pending;pending=null;handleVoice(c);}else if(!info.failed){status.textContent='No final speech recognised — try again';log('RECOGNITION','No final transcript received','error');}else log('RECOGNITION',status.textContent,'error');}});if(!started)txHeld=false;controls();return started;
}
function stopTransmission(){pttReleaseAt=performance.now();D.add('ptt_release');txHeld=false;nextRadio=performance.now()+800;const result=deferredVoice;deferredVoice=null;if(result){handleVoice(result.candidates,result.timing);controls();return;}if(whisper()){const wasStarting=LocalASR.phase==='starting';LocalASR.stop();if(wasStarting){status.textContent='Microphone opening cancelled; hold PTT until microphone active.';controls();}}else if(Radio.listening){status.textContent='Finishing transmission…';Radio.stop();}controls();}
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
$('controlMode').onchange=()=>{if(modeLocked)return;Sim.setManualControl($('controlMode').value==='manual');HMI.closeMenu();draw();controls();};
run.onclick=()=>{if(finished||$('exerciseConfig').open||$('exerciseStats').open)return;Radio.init();lockMode();running=!running;D.flush();D.add(running?'exercise_start_or_resume':'exercise_pause');run.textContent=running?'Pause':'Start';controls();};
function resetExercise(configChange=false,newSettings=null){D.flush();D.add('exercise_reset');resetRecognition();lastRead=null;PilotDialogue.clear();$('heard').textContent='';$('latency').textContent='';$('callsignMatch').textContent='';running=false;finished=false;modeLocked=false;radioQueue=[];nextRadio=0;Sim.setManualControl($('controlMode').value==='manual');if(configChange){Sim.configure(newSettings);window.PilotDialogue=createSectorDialogue(Sim);}else Sim.reset();HMI.resetExercise();run.textContent='Start';$('log').replaceChildren();status.textContent='Exercise reset; preparing recognition…';controls();draw();D.next();D.add('configuration',{detail:Sim.settings?JSON.stringify(Sim.settings):'fixed tutorial',manualControl:Sim.manualControl});prepareEngine();}
$('reset').onclick=()=>resetExercise();
$('voiceEngine').onchange=e=>{Radio.setEngine(e.target.value);D.add('voice_selection');controls();};$('prepareVoice').onclick=()=>Radio.prepare(controls);$('releaseVoice').onclick=()=>{Radio.release();controls();};$('voiceRate').oninput=e=>{Radio.setSpeechRate(+e.target.value);$('voiceRateValue').value=e.target.value+'%';};$('voiceDiagDownload').onclick=()=>D.download();$('audio').onchange=e=>Radio.setMode(e.target.value);$('clearLog').onclick=()=>$('log').replaceChildren();
window.addEventListener('pagehide',()=>{generation++;D.flush();LocalASR.release();Radio.release();});
const fields=['rate','initial','vertical','complexity','duration','seed','levelRequests','directRequests','backgroundRate'];
function loadFields(s){const c=TrafficGenerator.validate(s);for(const k of fields)$('cfg-'+k).value=String(c[k]);$('cfg-mode').value=$('controlMode').value;updatePreview();}
function configValues(){return TrafficGenerator.validate(Object.fromEntries(fields.map(k=>[k,$('cfg-'+k).value])));}
function updatePreview(){const s=configValues();$('cfgPreview').textContent=TrafficGenerator.identity(s,$('cfg-mode').value==='manual')+' · target '+s.rate+' inbound flights/h · mean interval '+Math.round(3600/s.rate)+' s · '+s.backgroundRate+' background/h';}
function renderStats(){const s=Sim.summary();$('exerciseName').textContent=s.exercise==='TUTORIAL'?'Tutorial · fixed scenario':s.exercise+' · '+s.settings.rate+'/h · '+s.settings.complexity;$('statsBrief').textContent=s.entries+' entries · '+s.peak+' peak in sector · '+s.lossEvents+' loss events';$('statsBody').textContent=[
 'Exercise: '+s.exercise,'Simulator: v0.2.11-dev.2','Generator: '+(s.settings?TrafficGenerator.version:'fixed tutorial'),'Control: '+(Sim.manualControl?'Manual':'Automatic'),'Elapsed simulated seconds: '+Math.round(s.time),'Configuration: '+(s.settings?JSON.stringify(s.settings):'fixed'),'Entries (excludes initial aircraft): '+s.entries,'Actual entry rate (per hour): '+s.entryRate.toFixed(1),'Inbound flights delayed by upstream separation check: '+s.admissionDelays,'Total admitted-flight schedule delay (seconds): '+Math.round(s.admissionDelaySeconds),'Background flights admitted: '+s.backgroundSpawned,'Background flights exited: '+s.backgroundExited,'Background flights delayed: '+s.backgroundDelays,'Initial aircraft adjusted during setup: '+s.initialAdjusted,'Initial aircraft omitted if no safe placement found: '+s.initialOmitted,'Assumed (includes initial): '+s.assumed,'Communications transfers: '+s.transferred,'Central exits: '+s.sectorExits,'Display exits: '+s.exited,'Average occupancy: '+s.average.toFixed(1),'Peak occupancy: '+s.peak,'Actual loss-of-separation episodes (pairs): '+s.lossEvents,'Total pair-seconds below both minima: '+s.lossPairSeconds.toFixed(1),'Missed identification/assumption at exit: '+s.missedIdentification,'Missed handover/release at exit: '+s.missedHandover,'ATC/pilot transmissions (incl. typed): '+s.transmissions,'Accepted clearance transmissions: '+s.clearances,'Pilot requests sent: '+s.requests,'Pilot request repetitions: '+s.requestRepeats,'Requests granted: '+s.granted,'Requests denied: '+s.denied,'Completed central transits: '+s.completedTransits,'Distance in sector (NM, approximate): '+s.actualDistance.toFixed(1),'Original planned distance for same completed transits (NM): '+s.plannedDistance.toFixed(1)
 ].join('\n');}
$('configureExercise').onclick=()=>{if(running||active())return;loadFields(Sim.settings||TrafficGenerator.defaults);$('cfgPreset').value='custom';$('exerciseConfig').showModal();};
$('cfgPreset').onchange=()=>{const p=TrafficGenerator.presets[$('cfgPreset').value];if(p){const current=configValues();loadFields({...current,...p});}};
for(const k of fields)$('cfg-'+k).oninput=()=>{$('cfgPreset').value='custom';updatePreview();};$('cfg-mode').onchange=updatePreview;
$('cfgNewSeed').onclick=()=>{const a=new Uint32Array(2);crypto.getRandomValues(a);$('cfg-seed').value=Array.from(a,x=>x.toString(16)).join('');updatePreview();};
$('cfgCancel').onclick=()=>$('exerciseConfig').close();
$('cfgApply').onclick=()=>{if(running||active())return;const s=configValues();$('controlMode').value=$('cfg-mode').value;$('exerciseConfig').close();resetExercise(true,s);};
$('cfgDefault').onclick=()=>{if(running||active())return;$('controlMode').value='auto';$('exerciseConfig').close();resetExercise(true,null);};
$('statsButton').onclick=()=>{renderStats();$('exerciseStats').showModal();};$('statsClose').onclick=()=>$('exerciseStats').close();
$('statsDownload').onclick=()=>{const b=new Blob([$ ('statsBody').textContent],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='ATM-'+Sim.summary().exercise+'-statistics.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function tick(now){const gap=Math.max(0,now-last),dt=Math.min(.25,gap/1000);last=now;if(running){const before=Sim.time,rate=Number($('rate').value),expected=Math.min(gap/1000*rate,Sim.limit-before),elapsed=Math.min(dt*rate,Sim.limit-before);if(elapsed>0)Sim.step(elapsed);D.frame(gap,expected,Sim.time-before);const events=Sim.drainEvents().map(e=>({...e,queuedAt:now}));radioQueue.push(...events);if(events.length)D.add('pilot_queue',{queueDepth:radioQueue.length,newEvents:events.length});if(Sim.time>=Sim.limit){running=false;finished=true;D.flush();D.add('exercise_complete',{queueDepth:radioQueue.length});radioQueue=[];run.textContent='Finished';log('SYSTEM','Exercise duration completed; open Statistics or Reset.');draw();controls();}else{if(now-lastDraw>=200){draw();lastDraw=now;}pumpRadio(now);}}requestAnimationFrame(tick);}draw();controls();D.add('session_start');D.add('configuration',{detail:'fixed tutorial',manualControl:Sim.manualControl});requestAnimationFrame(tick);prepareEngine();
})().catch(e=>{document.getElementById('status').textContent='Simulator setup failed: '+e.message;console.error(e);});