'use strict';
(()=>{
 const B=ContextBench,$=id=>document.getElementById(id);
 const clips=new Map(),rows=[];let phase='idle',epoch=0,seq=0,runSeq=0,client=null,stream=null,rec=null,recordTimer=null,playCtx=null,playSource=null,chromeReady=null,chromeTimer=null;
 const models={small:'Whisper Small ATC',medium:'Whisper Medium ATC',whisper:'Whisper Base English'};
 const modeIds=Object.keys(B.contexts),caseById=id=>B.cases.find(c=>c.id===id),selectedCase=()=>caseById($('case').value)||B.cases[0],now=()=>performance.now();
 const status=t=>$('status').textContent=t;
 const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+'-'+(++seq);
 const median=xs=>{if(!xs.length)return '';const a=xs.slice().sort((x,y)=>x-y),n=a.length;return Math.round(n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2);};
 const modelKeys=()=>[['small','small'],['medium','medium'],['base','whisper']].filter(([el])=>$(el).checked).map(([,k])=>k);
 const selectedModes=()=>modeIds.filter(k=>$(k).checked);
 const selectedClips=()=>B.cases.map(c=>clips.get(c.id)).filter(Boolean);
 function updateProgress(done,total,label){$('progress').max=Math.max(1,total);$('progress').value=done;$('progressText').textContent=label;}
 function recordingProgress(){updateProgress(clips.size,B.cases.length,clips.size+' / '+B.cases.length+' reference clips recorded');}
 function el(tag,text){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);return e;}
 function controls(){
  const idle=phase==='idle',recording=phase==='recording',chromeListening=phase==='chrome-listening',current=clips.get(selectedCase().id);
  for(const name of ['previous','next','case','loadAudio','backend','small','medium','base',...modeIds,'chromeMode','lang','previewMode'])$(name).disabled=!idle;
  $('recordBtn').disabled=!idle&&!recording;$('recordBtn').textContent=recording?'■ Finish recording':current?'● Re-record reference':'● Record reference';
  $('play').disabled=!idle||!current;$('deleteClip').disabled=!idle||!current;$('saveAudio').disabled=!idle||!clips.size;$('clearAudio').disabled=!idle||!clips.size;
  $('run').disabled=!idle||!clips.size||!modelKeys().length||!selectedModes().length;$('quick').disabled=!idle||!clips.size;
  $('cancel').disabled=idle;$('export').disabled=!rows.length;$('clearResults').disabled=!idle||!rows.length;
  $('chromePrepare').disabled=!idle;$('chromeRecord').disabled=!(idle&&chromeReady)&&!chromeListening;
  $('chromeRecord').textContent=chromeListening?'■ Finish Chrome':'● Speak selected reference';
  const n=clips.size*modelKeys().length*selectedModes().length;$('workload').textContent=n+' measured transcriptions on '+clips.size+' saved clips ('+modelKeys().length+' models × '+selectedModes().length+' contexts), plus one unscored warm-up per loaded model.';
  for(const b of $('refList').querySelectorAll('button'))b.disabled=!idle;
 }
 function showCase(){
  const c=selectedCase(),clip=clips.get(c.id);$('prompt').textContent=c.expected;$('category').textContent=c.id+' · '+c.category+' · Scene '+c.scene;
  $('clipInfo').textContent=clip?'Saved: '+(clip.audio.length/16000).toFixed(2)+' s · RMS '+(20*Math.log10(Math.max(clip.rms,1e-8))).toFixed(1)+' dBFS · peak '+(20*Math.log10(Math.max(clip.peak,1e-8))).toFixed(1)+' dBFS'+(clip.clipped>.005?' · check possible clipping':''):'Not yet recorded.';
  $('contextPreview').textContent=B.prompt(c.scene,$('previewMode').value||'C04')||'(No context)';
  $('refList').replaceChildren();for(const t of B.cases){const b=el('button');b.type='button';b.setAttribute('aria-current',String(t.id===c.id));b.append(el('span',t.id+' · '+t.category),el('span',clips.has(t.id)?'✓':'—'));b.onclick=()=>{$('case').value=t.id;showCase();};$('refList').append(b);}
  controls();
 }
 for(const c of B.cases){const o=el('option',c.id+' · '+c.category);o.value=c.id;$('case').append(o);}
 for(const k of modeIds){const o=el('option',k+' · '+B.contexts[k]);o.value=k;$('previewMode').append(o);}$('previewMode').value='C04';
 function advance(unrecorded=false,delta=1){const i=B.cases.indexOf(selectedCase());for(let n=1;n<=B.cases.length;n++){const c=B.cases[(i+n*delta+B.cases.length*2)%B.cases.length];if(!unrecorded||!clips.has(c.id)){$('case').value=c.id;showCase();return;}}showCase();}
 $('case').onchange=showCase;$('previous').onclick=()=>advance(false,-1);$('next').onclick=()=>advance();$('previewMode').onchange=showCase;
 for(const k of ['small','medium','base',...modeIds])$(k).onchange=controls;
 function stopPlay(){if(playSource){try{playSource.stop();}catch{}playSource=null;}if(playCtx){playCtx.close().catch(()=>{});playCtx=null;}}
 function cleanupMic(){clearTimeout(recordTimer);recordTimer=null;if(stream)for(const t of stream.getTracks())t.stop();stream=null;rec=null;}
 function release(){
  epoch++;clearTimeout(chromeTimer);cleanupMic();stopPlay();if(client){client.close();client=null;}try{Radio.cancel();}catch{}phase='idle';showCase();recordingProgress();
 }
 $('cancel').onclick=()=>{release();status('Cancelled. Completed results and saved recordings are retained.');render();};
 function measure(audio){let power=0,peak=0,clipped=0;for(const x of audio){if(!Number.isFinite(x))throw Error('Non-finite audio sample');power+=x*x;peak=Math.max(peak,Math.abs(x));if(Math.abs(x)>=.995)clipped++;}return {rms:Math.sqrt(power/audio.length),peak,clipped:clipped/audio.length};}
 async function pcm(blob){const ctx=new AudioContext();try{const a=await ctx.decodeAudioData(await blob.arrayBuffer());const n=Math.ceil(a.duration*16000);if(n<3200||n>480000)throw Error('Transmission must be 0.2–30 seconds');const off=new OfflineAudioContext(1,n,16000),src=off.createBufferSource();src.buffer=a;src.connect(off.destination);src.start();return (await off.startRendering()).getChannelData(0).slice();}finally{await ctx.close();}}
 function removeReplay(caseId){for(let i=rows.length-1;i>=0;i--)if(rows[i].source==='replay'&&(!caseId||rows[i].caseId===caseId))rows.splice(i,1);}
 async function record(){
  if(phase==='recording'){finishRecord();return;}if(phase!=='idle')return;
  const c=selectedCase();if(clips.has(c.id)&&!confirm('Replace '+c.id+' and remove its previous replay benchmark results?'))return;
  stopPlay();const token=++epoch;phase='opening';controls();status('Opening microphone…');
  try{
   const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(token!==epoch){media.getTracks().forEach(t=>t.stop());return;}stream=media;
   const capture=new MediaRecorder(media),chunks=[];rec=capture;capture.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   capture.onerror=e=>{if(token===epoch){release();status('Recording failed: '+(e.error?.message||'unknown error'));}};
   capture.onstop=async()=>{if(token!==epoch)return;const blob=new Blob(chunks,{type:capture.mimeType||chunks[0]?.type});cleanupMic();
    try{phase='converting';controls();status('Converting audio locally…');const audio=await pcm(blob);if(token!==epoch)return;const stats=measure(audio);if(stats.rms<.001)throw Error('Very quiet recording — try again');
     removeReplay(c.id);clips.set(c.id,{caseId:c.id,id:id(),audio,...stats});phase='idle';status('Saved '+c.id+' · '+(audio.length/16000).toFixed(2)+' s.'+(stats.clipped>.005?' Check possible clipping using playback.':''));
     render();recordingProgress();advance(true);
    }catch(e){if(token===epoch){phase='idle';status('Clip not saved: '+e.message);showCase();}}
   };
   capture.start();phase='recording';status('Microphone active — speak the reference now');controls();recordTimer=setTimeout(()=>{if(token===epoch&&phase==='recording')finishRecord();},25000);
  }catch(e){if(token===epoch){release();status('Microphone error: '+e.message);}}
 }
 function finishRecord(){if(phase!=='recording')return;phase='converting';clearTimeout(recordTimer);status('Finishing recording…');controls();if(rec?.state==='recording')rec.stop();else{release();status('Recorder not active.');}}
 $('recordBtn').onclick=record;
 $('play').onclick=async()=>{const clip=clips.get(selectedCase().id);if(!clip||phase!=='idle')return;stopPlay();try{const a=new AudioContext();playCtx=a;await a.resume();if(playCtx!==a)return;const b=a.createBuffer(1,clip.audio.length,16000);b.copyToChannel(clip.audio,0);const src=a.createBufferSource();playSource=src;src.buffer=b;src.connect(a.destination);src.onended=()=>{if(src===playSource)stopPlay();};src.start();}catch(e){stopPlay();status('Playback error: '+e.message);}};
 $('deleteClip').onclick=()=>{const c=selectedCase();if(!clips.has(c.id)||!confirm('Delete '+c.id+' and its replay results?'))return;stopPlay();clips.delete(c.id);removeReplay(c.id);showCase();render();recordingProgress();status('Deleted '+c.id+'.');};
 $('clearAudio').onclick=()=>{if(!confirm('Erase all saved audio and replay results? Chrome results will remain.'))return;stopPlay();clips.clear();removeReplay();showCase();render();recordingProgress();status('Recordings cleared.');};
 function download(data,type,name){const url=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function to64(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);}
 function from64(s){if(typeof s!=='string'||s.length>2560000)throw Error('Invalid recording data');const str=atob(s),b=Uint8Array.from(str,x=>x.charCodeAt(0));if(b.length%4)throw Error('Invalid Float32 PCM length');const a=new Float32Array(b.buffer);if(a.length<3200||a.length>480000)throw Error('Invalid clip duration');return a;}
 $('saveAudio').onclick=()=>{try{download(JSON.stringify({version:B.version,sampleRate:16000,encoding:'float32-le-base64',clips:selectedClips().map(c=>({caseId:c.caseId,id:c.id,pcm:to64(c.audio)}))}),'application/json','ATM-ASR-recordings-'+B.version+'.json');status('Recording set exported locally. Keep it private.');}catch(e){status('Export failed: '+e.message);}};
 $('loadAudio').onclick=()=>$('files').click();
 $('files').onchange=async()=>{const file=$('files').files?.[0];$('files').value='';if(!file||phase!=='idle')return;
  if(clips.size&&!confirm('Replace current recording set and clear replay results?'))return;
  const token=++epoch;phase='importing';controls();try{
   if(file.size>70000000)throw Error('Recording set too large');const data=JSON.parse(await file.text());if(token!==epoch)return;
   if(data.version!==B.version||data.sampleRate!==16000||data.encoding!=='float32-le-base64'||!Array.isArray(data.clips)||data.clips.length>B.cases.length)throw Error('Incompatible recording set');
   const next=new Map();for(const c of data.clips){if(!caseById(c.caseId)||next.has(c.caseId)||typeof c.id!=='string'||!/^[-a-zA-Z0-9]{1,80}$/.test(c.id))throw Error('Invalid or duplicate case');const audio=from64(c.pcm),stats=measure(audio);if(stats.rms<.001)throw Error('Very quiet clip '+c.caseId);next.set(c.caseId,{caseId:c.caseId,id:c.id,audio,...stats});}
   clips.clear();for(const [k,v] of next)clips.set(k,v);removeReplay();phase='idle';render();showCase();recordingProgress();status('Loaded '+clips.size+' saved clips.');
  }catch(e){if(token===epoch){phase='idle';controls();status('Recording import failed: '+e.message);}}
 };
 // One model worker at a time; cancellable loads and inference.
 class WorkerClient{
  constructor(token){this.token=token;this.closed=false;this.pending=null;this.seq=0;this.w=new Worker('./whisper-worker.js?v=1',{type:'module'});
   this.w.onmessage=e=>{if(this.closed||token!==epoch)return;const m=e.data;if(m.type==='progress'||m.type==='status'){if(m.type==='progress')status((m.status||'Loading')+' '+(m.file||'')+(m.progress==null?'':' · '+Math.round(m.progress)+'%'));else status(m.message);return;}
    const p=this.pending;if(!p)return;if(m.type==='ready'&&p.kind==='load'||m.type==='result'&&p.kind==='transcribe'&&m.id===p.id||m.type==='error'&&(p.kind==='load'||m.id===p.id)){clearTimeout(p.timer);this.pending=null;m.type==='error'?p.reject(Error(m.message)):p.resolve(m);}
   };
   this.w.onerror=e=>{const p=this.pending;if(p){clearTimeout(p.timer);this.pending=null;p.reject(Error(e.message||'Worker/runtime error'));}};
   this.w.onmessageerror=()=>{const p=this.pending;if(p){clearTimeout(p.timer);this.pending=null;p.reject(Error('Worker message error'));}};
  }
  request(kind,msg,transfer=[],timeout=120000){return new Promise((resolve,reject)=>{if(this.closed||this.pending){reject(Error('Worker unavailable or busy'));return;}const timer=setTimeout(()=>{this.close('Worker timed out');},timeout);this.pending={kind,id:msg.id,timer,resolve,reject};try{this.w.postMessage(msg,transfer);}catch(e){clearTimeout(timer);this.pending=null;reject(e);}});}
  load(model,device){return this.request('load',{type:'load',model,device},[],900000);}
  transcribe(clip,mode,context){const audio=clip.audio.slice();return this.request('transcribe',{type:'transcribe',id:++this.seq,mode,context,audio:audio.buffer},[audio.buffer],120000);}
  close(reason='Cancelled'){if(this.closed)return;this.closed=true;this.w.terminate();const p=this.pending;this.pending=null;if(p){clearTimeout(p.timer);p.reject(Error(reason));}}
 }
 function meta(run,key,mode,clip,ready,asked,warmupMs,plannedClips){const c=caseById(clip.caseId);return {run,plannedClips,source:'replay',engine:models[key],model:key,modelId:ready?.model||'',revision:ready?.revision||'',requestedBackend:asked,actualBackend:ready?.device||'',mode,context:B.prompt(c.scene,mode),caseId:c.id,scene:c.scene,category:c.category,expected:c.expected,expectedAircraft:c.aircraft||'',negative:c.negative,clipId:clip.id,clipSeconds:clip.audio.length/16000,clipRms:clip.rms,clipPeak:clip.peak,clippedFraction:clip.clipped,prepareMs:ready?.prepareMs??'',warmupMs:warmupMs??'',promptCapability:ready?.promptCapability?.supported??'',promptCapabilityReason:ready?.promptCapability?.reason||''};}
 async function benchmark(quick=false){
  if(phase!=='idle'||!clips.size)return;
  const list=quick?selectedClips().slice(0,4):selectedClips(),keys=quick?['small']:modelKeys(),modes=quick?['C00','C01']:selectedModes(),asked=$('backend').value;
  if(!keys.length||!modes.length)return;
  stopPlay();const token=++epoch,run='W'+(++runSeq),total=list.length*keys.length*modes.length;let done=0;phase='benchmark';controls();updateProgress(0,total,run+' · 0 / '+total);
  const cancelled=()=>token!==epoch;
  const add=r=>{if(cancelled())return;rows.push(r);done++;updateProgress(done,total,run+' · '+done+' / '+total+' transcriptions (including errors/skips)');render();};
  function skip(key,mode,clip,ready,warmupMs,reason,state){add({...meta(run,key,mode,clip,ready,asked,warmupMs,list.length),status:state,error:reason});}
  try{
   for(const key of keys){
    if(cancelled())return;let ready=null,warmupMs='',loadError='';
    try{client=new WorkerClient(token);status('Preparing '+models[key]+'…');ready=await client.load(key,asked);if(cancelled())return;
     status('Warming '+models[key]+' · '+ready.device+'…');const w=await client.transcribe(list[0],'C00','');warmupMs=w.inferenceMs;
    }catch(e){if(cancelled())return;loadError=e.message;}
    if(loadError){for(const mode of modes)for(const clip of list)skip(key,mode,clip,ready,warmupMs,loadError,'model-error');client?.close();client=null;continue;}
    for(const mode of modes){
     if(cancelled())return;let configError='';
     const unsupported=mode!=='C00'&&!ready.promptCapability?.supported;
     for(const clip of list){
      if(cancelled())return;
      if(unsupported||configError||client.closed){skip(key,mode,clip,ready,warmupMs,unsupported?'Context unavailable: '+(ready.promptCapability?.reason||'unknown'):configError||'Worker unavailable',unsupported?'unsupported':'skipped');continue;}
      const m=meta(run,key,mode,clip,ready,asked,warmupMs,list.length);status(models[key]+' · '+ready.device+' · '+mode+' · '+clip.caseId+' ('+(done+1)+'/'+total+')');
      try{
       const t=now(),out=await client.transcribe(clip,mode,m.context);if(cancelled())return;
       if(mode!=='C00'&&!out.prefixVerified)throw Error('Context prefix not verified');
       const s=B.evaluate(caseById(clip.caseId),out.text);
       add({...m,status:'ok',transcript:out.text,promptTokens:out.promptTokens,prefixVerified:out.prefixVerified,method:out.method,inferenceMs:out.inferenceMs,replayWallMs:Math.round(now()-t),...s});
      }catch(e){if(cancelled())return;add({...m,status:'error',error:e.message});if(mode!=='C00')configError=e.message;}
     }
    }
    client?.close();client=null;
   }
   if(cancelled())return;phase='idle';status('Benchmark complete. Export CSV to preserve the results.');controls();render();
  }catch(e){if(!cancelled()){client?.close();client=null;phase='idle';status('Benchmark stopped: '+e.message);render();}}
 }
 $('run').onclick=()=>benchmark();$('quick').onclick=()=>benchmark(true);
 // Optional browser recognition is fresh speech, not a replay of saved PCM.
 $('chromeMode').onchange=$('lang').onchange=()=>{chromeReady=null;$('chromeStatus').textContent='Prepare the selected Chrome mode.';controls();};
 $('chromePrepare').onclick=async()=>{if(phase!=='idle')return;const token=++epoch,mode=$('chromeMode').value,lang=$('lang').value;phase='chrome-preparing';controls();chromeReady=null;
  try{if(!Radio.supported)throw Error('Browser recognition unsupported');
   if(mode==='standard'){chromeReady={mode,lang,quality:null};$('chromeStatus').textContent='Chrome standard ready (may use online speech recognition).';}
   else{const p=await Radio.prepareLocal(lang,t=>{if(token===epoch)$('chromeStatus').textContent=t;});if(token!==epoch)return;if(p)chromeReady={mode,lang,quality:p.quality};}
  }catch(e){if(token===epoch)$('chromeStatus').textContent=e.message;}finally{if(token===epoch){phase='idle';controls();}}
 };
 $('chromeRecord').onclick=()=>{
  if(phase==='chrome-listening'){phase='chrome-finishing';clearTimeout(chromeTimer);controls();window.chromeReleaseAt=now();Radio.stop();return;}
  if(phase!=='idle'||!chromeReady)return;
  stopPlay();const {mode,lang,quality}=chromeReady,c=selectedCase(),token=++epoch,run='CHROME-'+mode+'-'+lang,started=now();let candidates=[],error='';
  window.chromeReleaseAt=null;phase='chrome-listening';controls();$('chromeHeard').textContent='';$('chromeStatus').textContent='Opening Chrome microphone…';
  const ok=Radio.listen({lang,continuous:true,local:mode==='context',quality,hints:mode==='context'?B.hints(c.scene):[],
   result:alts=>{if(token===epoch)candidates=alts;},
   preview:t=>{if(token===epoch)$('chromeHeard').textContent=t;},
   status:t=>{if(token===epoch){$('chromeStatus').textContent=t;if(/error|Recognition:|Incomplete transcription/i.test(t))error=t;}},
   end:info=>{if(token!==epoch)return;clearTimeout(chromeTimer);const transcript=candidates[0]?.transcript||'',row={run,source:'chrome-live',engine:mode==='context'?'Chrome ATC vocabulary':'Chrome standard',model:mode,actualBackend:mode==='context'?'browser-local':'browser',mode:mode==='context'?'Vocabulary':'Standard',language:lang,quality:quality||'',context:mode==='context'?JSON.stringify(B.hints(c.scene)):'',caseId:c.id,scene:c.scene,category:c.category,expected:c.expected,expectedAircraft:c.aircraft||'',negative:c.negative,transcript,alternatives:JSON.stringify(candidates),finishMs:window.chromeReleaseAt==null?'':Math.round(now()-window.chromeReleaseAt),utteranceWallMs:Math.round((window.chromeReleaseAt??now())-started)};
    try{rows.push(info.failed?{...row,status:'chrome-error',error:error||'Incomplete/failed recognition'}:{...row,status:'ok',...B.evaluate(c,transcript)});}catch(e){rows.push({...row,status:'error',error:e.message});}
    phase='idle';$('chromeHeard').textContent=transcript||'(No final transcript)';$('chromeStatus').textContent=info.failed?(error||'Recognition failed'):'Result recorded. See Results.';render();
   }
  });
  if(!ok){phase='idle';$('chromeStatus').textContent='Could not start Chrome recognition. Check microphone and language pack.';controls();}
  else chromeTimer=setTimeout(()=>{if(token===epoch&&phase==='chrome-listening')$('chromeRecord').onclick();},25000);
 };
 function summary(){
  const groups=new Map();
  for(const r of rows){const key=[r.run,r.model,r.actualBackend,r.mode].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
  const body=$('summary');body.replaceChildren();
  if(!groups.size){const tr=el('tr'),td=el('td','No results yet.');td.colSpan=9;tr.append(td);body.append(tr);return;}
  for(const g of groups.values()){
   const h=g[0],ok=g.filter(r=>r.status==='ok'),p=ok.filter(r=>!r.negative),neg=ok.filter(r=>r.negative),n=(a,k,v)=>a.filter(r=>r[k]===v).length;
   const pair=(a,k,l,v)=>a.length?n(a,k,v)+' / '+n(a,l,v)+' of '+a.length:'—';
   const med=median(ok.map(r=>Number(r.inferenceMs)).filter((v,i)=>ok[i].inferenceMs!==''&&ok[i].inferenceMs!=null&&Number.isFinite(v)));
   let delta='—';if(h.source==='replay'&&h.mode!=='C00'){const baseline=new Map(rows.filter(r=>r.run===h.run&&r.model===h.model&&r.actualBackend===h.actualBackend&&r.mode==='C00'&&r.status==='ok'&&!r.negative).map(r=>[r.clipId,r]));
    const paired=p.filter(r=>baseline.has(r.clipId));if(paired.length){let gain=0,loss=0;for(const r of paired){const b=baseline.get(r.clipId);gain+=Number(r.adaptiveOutcome==='correct'&&b.adaptiveOutcome!=='correct');loss+=Number(r.adaptiveOutcome!=='correct'&&b.adaptiveOutcome==='correct');}delta=gain+' / '+loss+' ('+paired.length+' paired)';}}
   const tr=el('tr');for(const v of [h.run+' · '+h.engine+' · '+(h.actualBackend||h.requestedBackend||'—')+' · '+h.mode,ok.length+'/'+(h.plannedClips||g.length)+(ok.length<g.length?' ('+(g.length-ok.length)+' errors/skips)':'')+(h.plannedClips>g.length?' · '+(h.plannedClips-g.length)+' pending/not run':''),pair(p,'strictCallsign','adaptiveCallsign',true),p.length?n(p,'intentCorrect',true)+'/'+p.length+' ('+n(p,'intentScorable',true)+' scorable)':'—',pair(p,'strictOutcome','adaptiveOutcome','correct'),pair(neg,'strictOutcome','adaptiveOutcome','correct-rejection'),pair(ok,'strictOutcome','adaptiveOutcome','wrong-valid'),med===''?'—':med+' ms',delta])tr.append(el('td',v));body.append(tr);
  }
 }
 function render(){
  summary();const body=$('rows'),f=$('filter').value;body.replaceChildren();
  for(const r of rows){if(f==='wrong'&&r.strictOutcome!=='wrong-valid'&&r.adaptiveOutcome!=='wrong-valid'||f==='reject'&&r.status==='ok'&&r.adaptiveOutcome!=='rejected'||f==='corrected'&&!r.corrected)continue;
   const tr=el('tr'),vals=[r.run+' / '+r.caseId,r.engine+' / '+r.mode,r.transcript??'—',r.strictOutcome??'—',(r.adaptiveOutcome??'—')+(r.corrected?' · '+r.resolvedTranscript:''),r.inferenceMs==null?'—':r.inferenceMs+' ms',r.status+(r.error?' · '+r.error:'')];
   vals.forEach((v,i)=>{const td=el('td',v);if([2,4,6].includes(i))td.className='wrap';if(v==='wrong-valid'||(i===4&&r.adaptiveOutcome==='wrong-valid'))td.classList.add('bad');tr.append(td);});body.append(tr);
  }controls();
 }
 $('filter').onchange=render;
 $('clearResults').onclick=()=>{if(confirm('Clear all benchmark results? Recordings will be retained.')){rows.length=0;render();status('Results cleared.');}};
 $('export').onclick=()=>{
  const keys=[...new Set(['run','source','engine','model','modelId','revision','requestedBackend','actualBackend','mode','caseId','scene','category','expected','expectedAircraft','negative','clipId','status','transcript','strictOutcome','adaptiveOutcome',...rows.flatMap(r=>Object.keys(r))])];
  const q=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  download([keys.join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8','ATM-ASR-context-diagnostics.csv');
 };
 window.addEventListener('pagehide',()=>{release();clips.clear();});
 try{B.validate();showCase();recordingProgress();render();}catch(e){status('Benchmark setup error: '+e.message);$('recordBtn').disabled=true;$('run').disabled=true;$('quick').disabled=true;}
})();
