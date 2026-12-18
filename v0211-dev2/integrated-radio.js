'use strict';
// Integrated voice experiment: preserve baseline frequency reservation and callback contract.
window.VoiceDiagnostics=(()=>{
 let rows=[],session=1,frames=[],frameStart=null,expected=0,advanced=0,hidden=false;
 const now=()=>performance.now();
 function add(event,data={}){
  const sim=window.Sim;rows.push({session,event,wallMs:Math.round(now()),simSeconds:sim?Number(sim.time.toFixed(3)):'',exercise:document.getElementById('exerciseName')?.textContent||'',engine:document.getElementById('voiceEngine')?.value||'',asr:document.getElementById('recognitionMode')?.value||'',asrBackend:document.getElementById('backend')?.value||'',callsignMode:document.getElementById('callsignMode')?.value||'',simRate:document.getElementById('rate')?.value||'',...data});
 }
 function flush(){
  if(!frames.length)return;
  const a=frames.slice().sort((x,y)=>x-y),sum=a.reduce((s,x)=>s+x,0);
  add('frame_window',{frameCount:a.length,frameMeanMs:sum/a.length,frameP95Ms:a[Math.ceil(a.length*.95)-1],frameMaxMs:a[a.length-1],frameOver50:a.filter(x=>x>50).length,frameOver250:a.filter(x=>x>250).length,expectedSimSeconds:expected,advancedSimSeconds:advanced,simDriftSeconds:expected-advanced,hidden});
  frames=[];frameStart=null;expected=0;advanced=0;hidden=false;
 }
 function frame(gap,expect,actual){
  if(gap<0||!Number.isFinite(gap))return;
  frameStart??=now();frames.push(gap);expected+=expect;advanced+=actual;hidden||=document.hidden;
  if(now()-frameStart>=5000||frames.length>=600)flush();
 }
 function next(){flush();session++;add('session_start');}
 function download(){
  flush();
  const keys=[...new Set(['session','event','wallMs','simSeconds','exercise','engine','asr','asrBackend','simRate',...rows.flatMap(r=>Object.keys(r))])];
  const q=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const b=new Blob([[keys.join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='ATM-v0211-dev2-diagnostics.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return {add,frame,flush,next,download};
})();
(()=>{
 const base=window.Radio,D=window.VoiceDiagnostics;
 let worker=null,ready=false,loading=false,selected='native',mode='vhf',speed=1.15,ctx=null,job=null,seq=0,prepareTimer=null,prepareChange=()=>{},prepareStart=0;
 const t=()=>performance.now(),round=x=>Math.round(x),status=s=>{const el=document.getElementById('voiceStatus');if(el)el.textContent=s;};
 function init(){base.init();if(selected==='kokoro'){try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}}}
 function closeWorker(){clearTimeout(prepareTimer);if(worker)worker.terminate();worker=null;ready=false;loading=false;}
 function prepareFail(message){closeWorker();status('Kokoro unavailable — browser fallback. '+message);D.add('tts_prepare_error',{detail:message});prepareChange();}
 function prepare(change=()=>{}){
  if(job||loading||base.busy||base.listening)return;
  prepareChange=change;closeWorker();selected='kokoro';init();loading=true;prepareStart=t();status('Preparing Kokoro FP32 / WebGPU…');change();
  try{
   const w=new Worker('kokoro-worker.js?v=0211d2',{type:'module'});worker=w;const id=++seq;
   w.onerror=e=>{if(worker!==w)return;const m=e.message||'Worker load error';if(job)failNeural(job,m);else prepareFail(m);};
   w.onmessageerror=()=>{if(worker!==w)return;if(job)failNeural(job,'Worker message error');else prepareFail('Worker message error');};
   w.onmessage=({data:m})=>{
    if(worker!==w)return;
    if(loading&&m.id===id){
     if(m.type==='progress'){status('Preparing · '+(m.file||m.status||'')+(Number.isFinite(m.progress)?' '+round(m.progress)+'%':''));return;}
     if(m.type==='error'){prepareFail(m.message);return;}
     if(m.type==='ready'){clearTimeout(prepareTimer);ready=true;loading=false;status('Kokoro ready · '+m.ms+' ms incl. warmup');D.add('tts_prepare',{actualEngine:'kokoro',prepareMs:m.ms,warmupMs:m.warmupMs,wallElapsedMs:round(t()-prepareStart)});change();return;}
    }
    const j=job;if(!j||m.id!==j.id||j.actual!=='kokoro')return;
    if(m.type==='error'){failNeural(j,m.message);return;}
    if(m.type==='audio'){
     clearTimeout(j.timer);j.generationMs=m.ms;j.received=t();j.audioSeconds=m.samples.length/m.rate;
     play(j,m).catch(e=>{if(job===j)failNeural(j,e.message);});
    }
   };
   prepareTimer=setTimeout(()=>prepareFail('Preparation timed out'),300000);w.postMessage({type:'prepare',id});
  }catch(e){prepareFail(e.message);}
 }
 function stopAudio(j){clearTimeout(j.timer);if(j.source){j.source.onended=null;try{j.source.stop();}catch{}}if(j.noise){j.noise.onended=null;try{j.noise.stop();}catch{}}}
 function finish(j,error=null){
  if(job!==j)return;job=null;stopAudio(j);
  const end=t();
  if(j.actual==='native'&&j.onset!=null)j.audioSeconds=(end-j.onset)/1000;
  D.add('pilot_readback',{...j.meta,requestedEngine:j.requested,actualEngine:j.actual,aircraft:j.aircraft?.id||'',text:j.text,radioMode:j.mode,neuralRate:j.actual==='kokoro'?j.speed:'',generationMs:j.generationMs??'',synthesisWallMs:j.received==null?'':round(j.received-j.start),audioSeconds:j.audioSeconds??'',rtf:j.generationMs==null||!j.audioSeconds?'':j.generationMs/1000/j.audioSeconds,requestToSpeechMs:j.onset==null?'':round(j.onset-j.start),onsetType:j.onsetType||'',pttToSpeechMs:j.onset!=null&&Number.isFinite(j.meta.pttReleaseAt)?round(j.onset-j.meta.pttReleaseAt):'',totalMs:round(end-j.start),fallbackReason:j.fallbackReason||'',outcome:error||'completed'});
  j.done(error);
 }
 function native(j,reason=''){
  if(job!==j)return;j.actual='native';j.audioSeconds=null;j.fallbackReason=reason;j.onset=null;j.onsetType='';
  if(reason){status('Browser fallback · '+reason);D.add('tts_fallback',{detail:reason,aircraft:j.aircraft?.id||''});}
  try{base.speak(j.text,j.aircraft,e=>finish(j,e));}catch(e){finish(j,e.message);}
 }
 function failNeural(j,message){
  if(job!==j)return;closeWorker();stopAudio(j);
  // Never transmit a second full readback after audible/scheduled playback has begun.
  if(j.onset!=null&&t()>=j.onset){status('Kokoro failed during playback; reprepare when idle.');finish(j,message);return;}
  j.onset=null;native(j,message);
 }
 async function play(j,m){
  if(job!==j)return;
  if(!ctx)throw Error('Audio context unavailable');
  await ctx.resume();if(job!==j)return;if(ctx.state!=='running')throw Error('Audio context not running');
  const buf=ctx.createBuffer(1,m.samples.length,m.rate);buf.copyToChannel(m.samples,0);
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buf;j.source=src;gain.gain.value=.78;
  const pad=j.mode==='clean'?0:.08;
  if(j.mode==='clean')src.connect(gain).connect(ctx.destination);
  else{
   const degraded=j.mode==='degraded',hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor(),shape=ctx.createWaveShaper();
   hp.type='highpass';hp.frequency.value=degraded?450:300;lp.type='lowpass';lp.frequency.value=degraded?2400:3000;
   comp.threshold.value=-24;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.10;
   const curve=new Float32Array(2048),drive=degraded?2.5:1.35;for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(drive*(2*i/(curve.length-1)-1))/Math.tanh(drive);shape.curve=curve;
   src.connect(hp).connect(lp).connect(comp).connect(shape).connect(gain).connect(ctx.destination);
   const duration=buf.duration+2*pad,b=ctx.createBuffer(1,Math.ceil(duration*ctx.sampleRate),ctx.sampleRate),d=b.getChannelData(0);
   for(let i=0;i<d.length;i++){const x=i/ctx.sampleRate,edge=x<pad||x>duration-pad,fade=Math.min(1,x/.01,(duration-x)/.01);d[i]=(Math.random()*2-1)*Math.max(0,fade)*(edge?(degraded?.13:.075):(degraded?.024:.008));}
   const ns=ctx.createBufferSource(),nh=ctx.createBiquadFilter(),nl=ctx.createBiquadFilter();ns.buffer=b;nh.type='highpass';nh.frequency.value=300;nl.type='lowpass';nl.frequency.value=3000;ns.connect(nh).connect(nl).connect(ctx.destination);j.noise=ns;
  }
  const delay=Math.max(.025,(1000-(t()-j.start))/1000-pad),at=ctx.currentTime+delay;
  j.onset=t()+(delay+pad)*1000;j.onsetType='scheduled waveform';
  const last=j.noise||src;last.onended=()=>finish(j);
  if(j.noise)j.noise.start(at);src.start(at+pad);
  j.timer=setTimeout(()=>{if(job===j)failNeural(j,'Audio playback timed out');},(delay+buf.duration+2*pad)*1000+5000);
 }
 function speak(text,aircraft,done=()=>{},meta={}){
  if(job||loading||base.busy||base.listening){done('Radio busy');return;}
  if(!text){done('Empty transmission');return;}
  init();const j={id:++seq,text,aircraft,done,meta,start:t(),requested:selected,actual:selected,mode,speed};job=j;
  if(selected!=='kokoro'||!ready){native(j,selected==='kokoro'?'Model not ready':'');return;}
  j.timer=setTimeout(()=>failNeural(j,'Synthesis timed out'),15000);
  try{worker.postMessage({type:'generate',id:j.id,text:Phraseology.voice(text),speed});}catch(e){failNeural(j,e.message);}
 }
 function cancel(){
  const j=job;if(j){if(j.actual==='kokoro'&&j.received==null){closeWorker();status('Generation cancelled — prepare again or use browser fallback.');}finish(j,'Cancelled');}
  if(loading){closeWorker();status('Preparation cancelled.');}
  base.cancel();
 }
 function release(){cancel();closeWorker();status('Kokoro released; cached weights retained.');}
 function setEngine(e){if(job||loading||base.busy)return;selected=e;if(e==='native'){closeWorker();status('Existing browser voice active.');}else status(ready?'Kokoro ready.':'Prepare Kokoro before exercise; browser fallback until ready.');}
 window.Radio={init,speak,prepare,release,cancel,setEngine,setSpeechRate:v=>{speed=v/100;},setMode:m=>{mode=m;base.setMode(m);},listen:o=>base.listen(o),stop:()=>base.stop(),prepareLocal:(...args)=>base.prepareLocal(...args),noteNativeStart:()=>{if(job?.actual==='native'){job.onset=t();job.onsetType='native onstart';}},get busy(){return !!job||loading||base.busy;},get preparing(){return loading;},get ready(){return ready;},get listening(){return base.listening;},get supported(){return base.supported;}};
})();