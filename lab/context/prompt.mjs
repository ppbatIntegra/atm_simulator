// Pinned Transformers.js 3.8.1 implementation. Whisper.generate accepts
// decoder_input_ids; prompt_ids is not implemented in that version.
// Source: https://github.com/huggingface/transformers.js/blob/3.8.1/src/models.js
// We retain the baseline initial language/task/no-timestamps tokens, prepend
// the previous-context marker + context tokens, verify the generated prefix,
// then decode only the normal ASR sequence (same pipeline decoder as C00).
export const OPTIONS={return_timestamps:false,do_sample:false,max_new_tokens:128};
export function buildPrefix(engine,context){
 const {model,tokenizer}=engine;
 if(typeof model?._prepare_generation_config!=='function'||typeof model?._retrieve_init_tokens!=='function'||typeof tokenizer?.encode!=='function'||typeof tokenizer?._decode_asr!=='function')throw Error('Pinned decoder-prefix API unavailable');
 const init=model._retrieve_init_tokens(model._prepare_generation_config(null,{...OPTIONS}));
 if(!Array.isArray(init)||!init.length||init.some(x=>!Number.isInteger(Number(x))))throw Error('Could not establish baseline decoder initial tokens');
 const marker=tokenizer.encode('<|startofprev|>',{add_special_tokens:false});
 if(marker.length!==1||tokenizer.decode(marker,{skip_special_tokens:false}).trim()!=='<|startofprev|>')throw Error('Model tokenizer does not expose a single start-of-previous-context token');
 const tokens=tokenizer.encode(' '+String(context).trim(),{add_special_tokens:false});
 if(!tokens.length)throw Error('Empty context tokens');
 const special=new Set((tokenizer.all_special_ids||[]).map(Number));
 if(tokens.some(t=>special.has(Number(t))))throw Error('Unexpected special token in context');
 const max=Number(model.config.max_target_positions)||448;
 const limit=Math.min(Math.floor(max/2)-1,max-OPTIONS.max_new_tokens-init.length-1,200);
 if(tokens.length>limit)throw Error('Context has '+tokens.length+' tokens; safe limit '+limit+'. Not truncated.');
 const prior=[...marker,...tokens].map(Number),prefix=[...prior,...init.map(Number)];
 return {prefix,priorLength:prior.length,promptTokens:tokens.length,initTokens:init.length,limit};
}
export function capability(engine){
 try{const p=buildPrefix(engine,'ATC radio.');return {supported:true,method:'decoder_input_ids / verified prefix',limit:p.limit};}
 catch(e){return {supported:false,method:'unsupported',reason:e.message};}
}
export async function transcribePrompted(engine,audio,context){
 const p=buildPrefix(engine,context);
 const processor=engine.processor;
 const inputs=await processor(audio);
 let output;
 try{
  output=await engine.model.generate({inputs:inputs.input_features,...OPTIONS,num_frames:Math.floor(audio.length/processor.feature_extractor.hop_length),decoder_input_ids:p.prefix});
  const data=output?.tolist?.();
  const sequence=data?.[0];
  if(!Array.isArray(sequence)||sequence.length<p.prefix.length||p.prefix.some((v,i)=>Number(sequence[i])!==v))throw Error('Decoder did not return the exact requested prefix; contextual result withheld');
  // Remove only the injected previous-context tokens, not the standard decoder prefix.
  const generated=sequence.slice(p.priorLength);
  const sampling=processor.feature_extractor.config.sampling_rate;
  const timePrecision=processor.feature_extractor.config.chunk_length/engine.model.config.max_source_positions;
  const [text]=engine.tokenizer._decode_asr([{tokens:generated,stride:[audio.length/sampling,0,0]}],{time_precision:timePrecision,return_timestamps:false,force_full_sequences:false});
  return {text:String(text||'').trim(),promptTokens:p.promptTokens,prefixVerified:true,method:'decoder_input_ids'};
 }finally{
  // Worker has one engine/model resident. Dispose temporary tensors after every run.
  try{output?.dispose?.();}catch{}
  for(const x of Object.values(inputs))try{x?.dispose?.();}catch{}
 }
}
