import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
env.allowLocalModels=false;env.useBrowserCache=true;
if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
const MODEL='onnx-community/whisper-base.en';
let engine=null,device=null,busy=false;
const send=(type,extra={})=>self.postMessage({type,...extra});
async function load(preferred){
 if(engine){send('ready',{device,model:MODEL});return;}
 const choices=preferred==='wasm'?['wasm']:['webgpu','wasm'];
 for(const d of choices){
  try{
   if(d==='webgpu'&&(!self.navigator.gpu||!await self.navigator.gpu.requestAdapter()))throw Error('WebGPU adapter unavailable');
   send('status',{message:'Loading '+MODEL+' via '+d});
   engine=await pipeline('automatic-speech-recognition',MODEL,{device:d,dtype:d==='webgpu'?{encoder_model:'fp32',decoder_model_merged:'q4'}:'q8',progress_callback:p=>send('progress',{file:p.file||p.name||'',status:p.status,progress:Number.isFinite(p.progress)?p.progress:null})});
   device=d;send('ready',{device,model:MODEL});return;
  }catch(e){engine=null;send('status',{message:d+' failed: '+e.message+(d==='webgpu'?' — trying CPU/WASM':'')});}
 }
 throw Error('Could not load model on either requested backend.');
}
self.onmessage=async e=>{
 const m=e.data;if(busy){send('error',{message:'Worker busy',id:m.id});return;}
 busy=true;try{
  if(m.type==='load')await load(m.device);
  else if(m.type==='transcribe'){
   if(!engine)throw Error('Load model first.');
   const audio=new Float32Array(m.audio);if(audio.length<3200||audio.length>480000)throw Error('Use 0.2–30 seconds of audio.');
   const start=performance.now();
   const output=await engine(audio,{return_timestamps:false,do_sample:false,max_new_tokens:128});
   send('result',{id:m.id,text:String(output.text||'').trim(),inferenceMs:Math.round(performance.now()-start),device,model:MODEL});
  }
 }catch(e){send('error',{id:m.id,message:e.message||String(e)});}finally{busy=false;}
};