import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
env.allowLocalModels=false;env.useBrowserCache=true;
if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
const MODELS={
 whisper:{id:'onnx-community/whisper-base.en',gpu:{encoder_model:'fp32',decoder_model_merged:'q4'}},
 small:{id:'Japb62/whisper-atc-small-onnx',revision:'ad565af9243aa0761a187515d8cfaccbd4082c49',gpu:{encoder_model:'fp16',decoder_model_merged:'fp16'}},
 medium:{id:'Japb62/whisper-atc-medium-onnx',revision:'d457e8b4b14715d97a5273004f2537ecd787792f',gpu:{encoder_model:'fp16',decoder_model_merged:'fp16'}}
};
let MODEL=null;
let engine=null,device=null,busy=false;
const send=(type,extra={})=>self.postMessage({type,...extra});
async function load(preferred,key){
 const config=MODELS[key];if(!config)throw Error('Unknown model');MODEL=config.id;
 if(engine)throw Error('Release worker before changing model.');
 const choices=preferred==='wasm'?['wasm']:['webgpu','wasm'];
 for(const d of choices){
  try{
   if(d==='webgpu'&&(!self.navigator.gpu||!await self.navigator.gpu.requestAdapter()))throw Error('WebGPU adapter unavailable');
   send('status',{message:'Loading '+MODEL+' via '+d});
   engine=await pipeline('automatic-speech-recognition',MODEL,{device:d,dtype:d==='webgpu'?config.gpu:'q8',...(config.revision?{revision:config.revision}:{}),progress_callback:p=>send('progress',{file:p.file||p.name||'',status:p.status,progress:Number.isFinite(p.progress)?p.progress:null})});
   device=d;send('ready',{device,model:MODEL});return;
  }catch(e){engine=null;send('status',{message:d+' failed: '+e.message+(d==='webgpu'?' — trying CPU/WASM':'')});}
 }
 throw Error('Could not load model on either requested backend.');
}
self.onmessage=async e=>{
 const m=e.data;if(busy){send('error',{message:'Worker busy',id:m.id});return;}
 busy=true;try{
  if(m.type==='load')await load(m.device,m.model);
  else if(m.type==='transcribe'){
   if(!engine)throw Error('Load model first.');
   const audio=new Float32Array(m.audio);if(audio.length<3200||audio.length>480000)throw Error('Use 0.2–30 seconds of audio.');
   const start=performance.now();
   const output=await engine(audio,{return_timestamps:false,do_sample:false,max_new_tokens:128});
   send('result',{id:m.id,text:String(output.text||'').trim(),inferenceMs:Math.round(performance.now()-start),device,model:MODEL});
  }
 }catch(e){send('error',{id:m.id,message:e.message||String(e)});}finally{busy=false;}
};