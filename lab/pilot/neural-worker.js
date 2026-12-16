'use strict';
// APL experimental neural voice worker. Models are loaded only on explicit request.
// Kokoro: kokoro-js 1.2.1 / onnx-community; KittenTTS: unofficial Algiras port 0.1.2.
let model=null,engine=null,busy=false;
self.onmessage=async({data:m})=>{
 if(busy){self.postMessage({type:'error',id:m.id,message:'Worker busy'});return;}
 busy=true;
 try{
  if(m.type==='prepare'){
   const start=performance.now();engine=m.engine;
   if(engine==='kitten'){
    // Do not let esm.sh embed ORT in the Kitten bundle: its relative WASM
    // loader then points at Kitten's CDN folder, which contains no ORT assets.
    // Pin the separate ORT dependency and point it at its matching distribution.
    const ort=await import('https://esm.sh/onnxruntime-web@1.24.2?target=es2022');
    ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.2/dist/';
    ort.env.wasm.numThreads=1;
    ort.env.wasm.proxy=false;
    const {KittenTTS}=await import('https://esm.sh/kitten-tts-js@0.1.2?bundle=false&deps=onnxruntime-web@1.24.2&target=es2022');
    model=await KittenTTS.from_pretrained('KittenML/kitten-tts-nano-0.8',{runtime:'cpu',wasmThreads:1,wasmSimd:true});
   }else if(engine==='kokoro-q8'||engine==='kokoro-fp32'){
    if(engine==='kokoro-fp32'&&!navigator.gpu)throw Error('WebGPU unavailable in this browser worker');
    // Import the upstream prebuilt browser bundle directly, without Node polyfills
    // or CDN rewriting of the phonemizer / Transformers.js dependencies.
    const {KokoroTTS}=await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
    model=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:engine==='kokoro-q8'?'q8':'fp32',device:engine==='kokoro-q8'?'wasm':'webgpu',progress_callback:p=>self.postMessage({type:'progress',id:m.id,status:p.status,file:p.file||'',progress:p.progress})});
   }else throw Error('Unknown engine');
   const voices=engine==='kitten'?model.list_voices():Object.keys(model.voices||{});
   self.postMessage({type:'ready',id:m.id,ms:Math.round(performance.now()-start),voices});
  }else if(m.type==='generate'){
   if(!model||engine!==m.engine)throw Error('Prepare selected model first');
   const start=performance.now();
   const a=await model.generate(m.text,{voice:m.voice,speed:m.speed});
   const samples=new Float32Array(engine==='kitten'?a.data:a.audio);
   const rate=Number(a.sampling_rate);
   if(!samples.length||!Number.isFinite(rate)||rate<8000||rate>96000||!samples.every(Number.isFinite))throw Error('Invalid audio returned by model');
   self.postMessage({type:'audio',id:m.id,samples,rate,ms:Math.round(performance.now()-start)},[samples.buffer]);
  }else throw Error('Unknown request');
 }catch(e){self.postMessage({type:'error',id:m.id,message:String(e?.message||e)});}
 finally{busy=false;}
};