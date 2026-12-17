'use strict';
// APL-validated Kokoro FP32 path, isolated from the lab's future changes.
let model=null,busy=false;
self.onmessage=async({data:m})=>{
 if(busy){self.postMessage({type:'error',id:m.id,message:'Worker busy'});return;}
 busy=true;
 try{
  const start=performance.now();
  if(m.type==='prepare'){
   if(!navigator.gpu)throw Error('WebGPU unavailable');
   const {KokoroTTS}=await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
   model=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'fp32',device:'webgpu',progress_callback:p=>self.postMessage({type:'progress',id:m.id,file:p.file||'',status:p.status,progress:p.progress})});
   // Warm reference voice and GPU kernels before exercise.
   const warmStart=performance.now();await model.generate('Radio check, readability five.',{voice:'af_heart',speed:1.15});
   self.postMessage({type:'ready',id:m.id,ms:Math.round(performance.now()-start),warmupMs:Math.round(performance.now()-warmStart)});
  }else if(m.type==='generate'){
   if(!model)throw Error('Model not ready');
   const a=await model.generate(m.text,{voice:'af_heart',speed:m.speed});
   const samples=new Float32Array(a.audio),rate=Number(a.sampling_rate);
   if(!samples.length||!Number.isFinite(rate)||rate<8000||rate>96000||!samples.every(Number.isFinite))throw Error('Invalid audio returned');
   self.postMessage({type:'audio',id:m.id,samples,rate,ms:Math.round(performance.now()-start)},[samples.buffer]);
  }else throw Error('Unknown request');
 }catch(e){self.postMessage({type:'error',id:m.id,message:String(e?.message||e)});}
 finally{busy=false;}
};