'use strict';
window.LocalASR=(()=>{
 let worker=null,ready=false,phase='idle',epoch=0,stream=null,rec=null,timer=null,seq=0,current=null,device=null;
 const cleanup=()=>{clearTimeout(timer);timer=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;rec=null;};
 const release=()=>{epoch++;cleanup();if(worker)worker.terminate();worker=null;ready=false;phase='idle';current=null;device=null;};
 async function pcm(blob){const ctx=new AudioContext();try{const a=await ctx.decodeAudioData(await blob.arrayBuffer());const n=Math.ceil(a.duration*16000);if(n<3200||n>480000)throw Error('Transmission must be 0.2–30 seconds.');const off=new OfflineAudioContext(1,n,16000),src=off.createBufferSource();src.buffer=a;src.connect(off.destination);src.start();return (await off.startRendering()).getChannelData(0).slice();}finally{await ctx.close();}}
 function prepare(model,backend,onStatus,onChange){
  release();const token=epoch;phase='preparing';onChange();onStatus('Loading '+model+' model…');
  const fail=msg=>{if(token!==epoch)return;release();onStatus(msg);onChange();};
  try{worker=new Worker('../lab/v026/whisper-worker.js?v=026',{type:'module'});
   worker.onmessage=e=>{if(token!==epoch)return;const m=e.data;
    if(m.type==='progress')onStatus((m.status||'Loading')+' '+m.file+(m.progress==null?'':' '+Math.round(m.progress)+'%'));
    else if(m.type==='status')onStatus(m.message);
    else if(m.type==='ready'){ready=true;device=m.device;phase='idle';onStatus('Model ready · '+device+' · '+model);onChange();}
    else if(m.type==='result'&&current&&m.id===current.id){const c=current;current=null;phase='idle';onChange();c.result(m.text,{device,inferenceMs:m.inferenceMs,elapsedMs:Math.round(performance.now()-c.finish)});}
    else if(m.type==='error')fail('Local ASR: '+m.message+' — prepare again or select another engine.');
   };
   worker.onerror=e=>fail('Local ASR worker: '+(e.message||'runtime load error'));
   worker.postMessage({type:'load',model,device:backend});
  }catch(e){fail(e.message);}
 }
 async function start({status,change,result}){
  if(!ready||phase!=='idle')return false;
  const token=epoch;current={id:++seq,status,change,result,finish:0};phase='starting';change();status('Opening microphone…');
  const fail=msg=>{if(token!==epoch)return;cleanup();current=null;phase='idle';status(msg);change();};
  try{const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(token!==epoch||!current||phase!=='starting'){media.getTracks().forEach(t=>t.stop());return false;}
   stream=media;const chunks=[];rec=new MediaRecorder(media);const capture=rec;
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onerror=e=>fail(e.error?.message||'Recorder error');
   rec.onstop=async()=>{if(token!==epoch||!current||phase!=='processing')return;const c=current;const blob=new Blob(chunks,{type:capture.mimeType||chunks[0]?.type});cleanup();
    try{const a=await pcm(blob);if(token!==epoch||current!==c)return;let sum=0;for(const x of a)sum+=x*x;if(Math.sqrt(sum/a.length)<.001){current=null;phase='idle';status('No audible transmission; no clearance applied.');change();return;}
     status('Interpreting transmission locally…');worker.postMessage({type:'transcribe',id:c.id,audio:a.buffer},[a.buffer]);
    }catch(e){fail(e.message);}
   };
   rec.start();phase='recording';status('Microphone active — speak now');change();timer=setTimeout(stop,25000);return true;
  }catch(e){fail('Microphone: '+e.message);return false;}
 }
 function stop(){if(phase==='starting'){epoch++;cleanup();current=null; // invalidate pending microphone request and its worker callbacks; require fresh preparation
  if(worker)worker.terminate();worker=null;ready=false;phase='idle';return;}
  if(phase!=='recording'||!current)return;current.finish=performance.now();phase='processing';current.status('Finishing transmission…');current.change();clearTimeout(timer);rec.stop();
 }
 return {prepare,start,stop,release,get ready(){return ready},get phase(){return phase},get supported(){return !!(window.Worker&&window.MediaRecorder&&navigator.mediaDevices?.getUserMedia&&window.AudioContext&&window.OfflineAudioContext);}};
})();