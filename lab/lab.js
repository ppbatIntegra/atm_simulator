'use strict';
(()=>{
const $=id=>document.getElementById(id);
let worker=null,ready=false,phase='idle',epoch=0,device='',started=0,finished=0,recorder=null,stream=null,stopTimer=null,current=null,rows=[],prepareInfo=null;
const status=t=>{$('status').textContent=t;};
function controls(){
 const idle=phase==='idle';for(const id of ['engine','device','lang','case','next','prepare'])$(id).disabled=!idle;
 $('ptt').disabled=!(idle&&ready)&&phase!=='recording';$('ptt').textContent=phase==='recording'?'■ Finish transmission':'● Transmit';
 $('cancel').disabled=idle&&!worker&&!ready;$('export').disabled=!rows.length;$('clear').disabled=!idle||!rows.length;
}
function cleanup(){clearTimeout(stopTimer);stopTimer=null;if(stream)for(const t of stream.getTracks())t.stop();stream=null;recorder=null;}
function release(){epoch++;cleanup();try{Radio.cancel();}catch{}if(worker)worker.terminate();worker=null;ready=false;phase='idle';current=null;prepareInfo=null;$('progress').hidden=true;controls();}
function fail(message){cleanup();phase='idle';current=null;status(message);$('progress').hidden=true;controls();}
function showCase(){$('prompt').textContent=Bench.cases[Number($('case').value)];$('heard').textContent='No transcript yet.';$('score').textContent='';$('timing').textContent='';}
Bench.cases.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+' / '+Bench.cases.length;$('case').append(o);});showCase();
$('case').onchange=showCase;$('next').onclick=()=>{$('case').value=(Number($('case').value)+1)%Bench.cases.length;showCase();};
function render(){const body=$('rows');body.replaceChildren();for(const r of rows){const tr=document.createElement('tr');for(const v of [r.engine,r.case,r.transcript,r.outcome,r.finishMs==null?'—':r.finishMs+' ms',r.inferenceMs==null?'—':r.inferenceMs+' ms']){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}const groups=new Map();for(const r of rows){const g=groups.get(r.engine)||{total:0,correct:0,wrong:0,call:0,times:[]};g.total++;g.correct+=Number(r.exact);g.call+=Number(r.callsign);g.wrong+=Number(r.outcome==='Wrong valid clearance');if(r.finishMs!=null)g.times.push(r.finishMs);groups.set(r.engine,g);}
 $('summary').textContent=rows.length?[...groups].map(([name,g])=>name+': '+g.correct+'/'+g.total+' correct; '+g.call+'/'+g.total+' callsigns; '+g.wrong+' wrong-valid; median latency '+(g.times.length?Math.round(g.times.sort((a,b)=>a-b)[Math.floor(g.times.length/2)])+' ms':'—')).join(' | '):'No results.';controls();}
function result(text,inferenceMs=null){
 if(!current)return;const now=performance.now(),c=current;
 let outcome;try{outcome=Bench.score(c.expected,text,Sim.aircraft,Sim.fixes);}catch(e){fail(e.message);return;}
 const row={...c,transcript:text,...outcome,finishMs:finished?Math.round(now-finished):null,inferenceMs};rows.push(row);
 $('heard').textContent=text||'(No final transcript)';$('score').textContent=outcome.outcome+' — '+outcome.detail;$('timing').textContent='Finish to result: '+(row.finishMs==null?'not measured':row.finishMs+' ms')+(inferenceMs==null?'':' · Inference: '+inferenceMs+' ms');
 phase='idle';current=null;status('Ready for another transmission.');render();
}
function hints(){const result=[];for(const a of Sim.aircraft){result.push({phrase:a.telephony,boost:3},{phrase:a.telephony+' '+Phraseology.number(a.id.slice(3)),boost:3});}for(const phrase of [...Object.keys(Sim.fixes),'turn left heading','turn right heading','fly heading','climb to flight level','descend to flight level','maintain flight level','increase speed','reduce speed','proceed direct','niner','knots'])result.push({phrase,boost:2});return result;}
$('engine').onchange=$('device').onchange=$('lang').onchange=()=>{release();status('Prepare the selected engine.');};
$('cancel').onclick=()=>{release();status('Released. No audio retained.');};
$('prepare').onclick=async()=>{
 release();const token=epoch,selected=$('engine').value;phase='preparing';controls();
 if(selected==='standard'){if(!Radio.supported){fail('Browser recognition unsupported.');return;}ready=true;phase='idle';status('Chrome standard ready.');controls();return;}
 if(selected==='context'){
  try{const p=await Radio.prepareLocal($('lang').value,t=>{if(token===epoch)status(t);});if(token!==epoch)return;prepareInfo=p;ready=!!p;phase='idle';controls();}catch(e){if(token===epoch)fail(e.message);}return;
 }
 try{worker=new Worker('./whisper-worker.js?v=025',{type:'module'});worker.onmessage=e=>{
  if(token!==epoch)return;const m=e.data;
  if(m.type==='progress'){if(m.progress!=null){$('progress').hidden=false;$('progress').value=m.progress;}status((m.status||'Loading')+' '+m.file);}
  else if(m.type==='status')status(m.message);
  else if(m.type==='ready'){device=m.device;ready=true;phase='idle';$('progress').hidden=true;status('Whisper ready · '+device+' · '+m.model);controls();}
  else if(m.type==='result'&&current&&m.id===current.id)result(m.text,m.inferenceMs);
  else if(m.type==='error'){if(!ready){worker.terminate();worker=null;}fail(m.message);}
 };worker.onerror=e=>{if(token===epoch){release();status('Worker failed: '+(e.message||'model/runtime load error'));}};worker.postMessage({type:'load',device:$('device').value});
 }catch(e){fail(e.message);}
};
async function pcm(blob){const ctx=new AudioContext();try{const audio=await ctx.decodeAudioData(await blob.arrayBuffer());const length=Math.ceil(audio.duration*16000);if(length<3200||length>480000)throw Error('Transmission must be 0.2–30 seconds.');const off=new OfflineAudioContext(1,length,16000),src=off.createBufferSource();src.buffer=audio;src.connect(off.destination);src.start();const rendered=await off.startRendering();return rendered.getChannelData(0).slice();}finally{await ctx.close();}}
async function beginWhisper(token){
 try{const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(token!==epoch){media.getTracks().forEach(t=>t.stop());return;}stream=media;const chunks=[];recorder=new MediaRecorder(media);recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=e=>{if(token===epoch)fail(e.error?.message||'Recorder error');};
 recorder.onstop=async()=>{if(token!==epoch)return;const blob=new Blob(chunks,{type:recorder?.mimeType||chunks[0]?.type});cleanup();try{status('Converting audio locally…');const audio=await pcm(blob);if(token!==epoch)return;let energy=0;for(const x of audio)energy+=x*x;if(Math.sqrt(energy/audio.length)<.001){result('');return;}status('Transcribing locally…');worker.postMessage({type:'transcribe',id:current.id,audio:audio.buffer},[audio.buffer]);}catch(e){if(token===epoch)fail(e.message);}};
 recorder.start();phase='recording';started=performance.now();status('Recording — speak now, then click Finish.');stopTimer=setTimeout(()=>{if(token===epoch&&phase==='recording')finish();},25000);controls();
 }catch(e){if(token===epoch)fail('Microphone: '+e.message);}
}
function finish(){if(phase!=='recording')return;finished=performance.now();phase='processing';status('Finishing transmission…');controls();if(current.engine.startsWith('Whisper')){if(recorder?.state==='recording')recorder.stop();else fail('Recorder not active.');}else Radio.stop();}
$('ptt').onclick=()=>{
 if(phase==='recording'){finish();return;}if(!ready||phase!=='idle')return;
 const token=epoch,selected=$('engine').value,expected=Bench.cases[Number($('case').value)];
 Sim.reset();current={id:Date.now(),engine:selected==='whisper'?'Whisper '+device:selected==='context'?'Chrome ATC '+$('lang').value:'Chrome standard '+$('lang').value,case:Number($('case').value)+1,expected};finished=0;phase='starting';$('heard').textContent='';$('score').textContent='';$('timing').textContent='';controls();
 if(selected==='whisper'){beginWhisper(token);return;}
 let candidate='',error='';
 const ok=Radio.listen({lang:$('lang').value,continuous:true,local:selected==='context',quality:prepareInfo?.quality||null,hints:selected==='context'?hints():[],preview:t=>{if(token===epoch)$('heard').textContent=t;},status:t=>{if(token===epoch){status(t);if(/error|Recognition:|Incomplete transcription/i.test(t))error=t;}},result:c=>{if(token===epoch)candidate=c[0]?.transcript||'';},end:info=>{if(token!==epoch)return;if(!finished)finished=performance.now();if(info.failed&&error)status(error);result(candidate);}});
 if(ok){started=performance.now();phase='recording';controls();}else fail('Could not start Chrome recognition. Check microphone and language pack.');
};
$('clear').onclick=()=>{rows=[];render();};$('export').onclick=()=>{const blob=new Blob([Bench.csv(rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='atm-speech-benchmark.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',release);controls();
})();