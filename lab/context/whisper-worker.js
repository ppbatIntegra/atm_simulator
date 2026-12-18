import {pipeline,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
import {OPTIONS,capability,transcribePrompted} from './prompt.mjs?v=1';
env.allowLocalModels=false;env.useBrowserCache=true;
if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
// Identical checkpoints, precision, backend fallback and C00 options as v026 / simulator.
const MODELS={
 small:{id:'Japb62/whisper-atc-small-onnx',revision:'ad565af9243aa0761a187515d8cfaccbd4082c49',gpu:{encoder_model:'fp16',decoder_model_merged:'fp16'}},
 medium:{id:'Japb62/whisper-atc-medium-onnx',revision:'d457e8b4b14715d97a5273004f2537ecd787792f',gpu:{encoder_model:'fp16',decoder_model_merged:'fp16'}},
 whisper:{id:'onnx-community/whisper-base.en',gpu:{encoder_model:'fp32',decoder_model_merged:'q4'}}
};
let engine=null,device=null,config=null,promptCapability=null,busy=false;
const send=(type,extra={})=>self.postMessage({type,...extra});
async function load(preferred,key){
 config=MODELS[key];if(!config)throw Error('Unknown model');
 if(engine)throw Error('Release worker before changing model');
 const started=performance.now(),choices=preferred==='wasm'?['wasm']:['webgpu','wasm'];
 for(const d of choices){
  try{
   if(d==='webgpu'&&(!self.navigator.gpu||!await self.navigator.gpu.requestAdapter()))throw Error('WebGPU adapter unavailable');
   send('status',{message:'Loading '+config.id+' via '+d});
   engine=await pipeline('automatic-speech-recognition',config.id,{device:d,dtype:d==='webgpu'?config.gpu:'q8',...(config.revision?{revision:config.revision}:{}),progress_callback:p=>send('progress',{file:p.file||p.name||'',status:p.status,progress:Number.isFinite(p.progress)?p.progress:null})});
   device=d;promptCapability=capability(engine);
   send('ready',{device,model:config.id,revision:config.revision||'',prepareMs:Math.round(performance.now()-started),promptCapability});return;
  }catch(e){engine=null;send('status',{message:d+' failed: '+e.message+(d==='webgpu'?' — trying CPU/WASM':'')});}
 }
 throw Error('Could not load model on either requested backend.');
}
self.onmessage=async e=>{
 const m=e.data;if(busy){send('error',{message:'Worker busy',id:m.id});return;}
 busy=true;try{
  if(m.type==='load')await load(m.device,m.model);
  else if(m.type==='transcribe'){
   if(!engine)throw Error('Load model first');
   const audio=new Float32Array(m.audio);if(audio.length<3200||audio.length>480000)throw Error('Use 0.2–30 seconds of audio');
   const t=performance.now();let result;
   if(m.mode==='C00'){
    const output=await engine(audio,{...OPTIONS});result={text:String(output.text||'').trim(),promptTokens:0,prefixVerified:false,method:'baseline-pipeline'};
   }else{
    if(!/^C0[1-4]$/.test(m.mode)||!String(m.context||'').trim())throw Error('Missing context for prompted run');
    if(!promptCapability?.supported)throw Error('Context unsupported: '+(promptCapability?.reason||'unknown'));
    result=await transcribePrompted(engine,audio,m.context);
   }
   send('result',{id:m.id,...result,inferenceMs:Math.round(performance.now()-t),device,model:config.id});
  }
 }catch(e){send('error',{id:m.id,message:e.message||String(e)});}finally{busy=false;}
};
