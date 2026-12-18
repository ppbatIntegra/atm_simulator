'use strict';
// Run: node lab/context/tests.cjs from the repository. No model downloads.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),c=vm.createContext({});c.window=c;
for(const f of ['phraseology.js','v0210/traffic-generator.js','v0210/basic-dialogue.js','v0211-dev2/sector-dialogue.js','v0211-dev2/callsign-matcher.js','lab/context/benchmark.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const b=c.ContextBench,at=id=>b.cases.find(x=>x.id===id);let count=0;
function check(name,fn){fn();count++;console.log('PASS',name);}
(async()=>{
 for(const r of b.cases)check(r.id+' reference '+(r.negative?'must reject':'must parse'),()=>{const x=b.evaluate(r,r.expected);assert.equal(x.strictOutcome,r.negative?'correct-rejection':'correct');assert.equal(x.adaptiveOutcome,x.strictOutcome);if(!r.negative){assert.equal(x.strictCallsign,true);assert.equal(x.intentCorrect,true);}});
 check('same scene prompts are independent of case',()=>{for(const r of b.cases){assert.equal(b.prompt(r.scene,'C00'),'');assert.equal(b.prompt(r.scene,'C04'),b.prompt(r.scene,'C04'));}assert.match(b.prompt('A','C01'),/Nor Shuttle four seven five/);assert.match(b.prompt('A','C01'),/Nor Shuttle four seven six/);assert.match(b.prompt('A','C01'),/Speedbird four three zero/);assert(!b.prompt('A','C01').includes('Waypoints'));assert(b.prompt('A','C02').includes('Waypoints'));assert(b.prompt('A','C03').includes('125.250'));assert(b.prompt('A','C04').includes('ATC phrases'));assert(!b.prompt('A','C04').includes('Unknown Airline'));});
 check('adaptive correction recovers an unseen spelling',()=>{const x=b.evaluate(at('R03'),'Buelling 430 proceed direct Charlie');assert.equal(x.strictOutcome,'rejected');assert.equal(x.adaptiveOutcome,'correct');assert.equal(x.adaptiveAircraft,'VLG430');});
 check('valid wrong aircraft is not a correct clearance',()=>{const x=b.evaluate(at('R02'),'Nor Shuttle 475 maintain flight level 330');assert.equal(x.strictOutcome,'wrong-valid');assert.equal(x.adaptiveCallsign,false);assert.equal(x.intentCorrect,true);});
 check('correct address wrong parameter is a wrong-valid',()=>{const x=b.evaluate(at('R04'),'Vueling 430 climb flight level 360');assert.equal(x.adaptiveCallsign,true);assert.equal(x.adaptiveOutcome,'wrong-valid');assert.equal(x.intentCorrect,false);});
 check('wrong instruction after correct callsign is not rescued',()=>{const x=b.evaluate(at('R05'),'Wizzair 568 proceed direct offer');assert.equal(x.adaptiveCallsign,true);assert.equal(x.adaptiveOutcome,'rejected');assert.equal(x.intentCorrect,false);});
 check('command score independent of unrecognised address',()=>{const x=b.evaluate(at('R03'),'Heli 430 proceed direct Charlie');assert.equal(x.adaptiveOutcome,'rejected');assert.equal(x.adaptiveCallsign,false);assert.equal(x.intentCorrect,true);});
 check('negative transcription hallucinating an active callsign is wrong-valid',()=>{const x=b.evaluate(at('R22'),'Vueling 430 report heading');assert.equal(x.adaptiveOutcome,'wrong-valid');});
 check('negative case absent number cannot be guessed',()=>{const x=b.evaluate(at('R22'),'Vuelling 431 report heading');assert.equal(x.adaptiveOutcome,'correct-rejection');});
 check('compound lost second command is not exact',()=>{const x=b.evaluate(at('R15'),'KLM 462 turn left heading 090');assert.equal(x.adaptiveOutcome,'wrong-valid');});
 check('report value type matters even when no ops',()=>{const x=b.evaluate(at('R01'),'Nor Shuttle 475 report speed');assert.equal(x.adaptiveOutcome,'wrong-valid');});
 const {buildPrefix,capability,transcribePrompted}=await import('./prompt.mjs');
 let input,decodeTokens,dispose=0;
 const model={config:{max_target_positions:448,max_source_positions:1500},_prepare_generation_config:()=>({}),_retrieve_init_tokens:()=>[11,12,13],generate:async o=>{input=o.decoder_input_ids;return {tolist:()=>[[...input,99,100]],dispose:()=>dispose++};}};
 const tok={all_special_ids:[10,11,12,13],encode:s=>s==='<|startofprev|>'?[10]:[20,21,22],decode:()=>'<|startofprev|>',_decode_asr:xs=>{decodeTokens=xs[0].tokens;return [' Vueling 430 report heading'];}};
 const processor=Object.assign(async()=>({input_features:{dispose:()=>dispose++}}),{feature_extractor:{hop_length:160,config:{sampling_rate:16000,chunk_length:30}}});
 const engine={model,tokenizer:tok,processor};
 check('prefix includes context plus original init tokens',()=>{assert.equal(capability(engine).supported,true);assert.deepEqual(buildPrefix(engine,'Context').prefix,[10,20,21,22,11,12,13]);});
 const result=await transcribePrompted(engine,new Float32Array(16000),'Context');
 check('prompt is verified and removed from scored tokens',()=>{assert.equal(result.prefixVerified,true);assert.equal(result.text,'Vueling 430 report heading');assert.deepEqual(decodeTokens,[11,12,13,99,100]);assert.equal(dispose,2);});
 check('prompt capability fails closed if marker unavailable',()=>{assert.equal(capability({...engine,tokenizer:{...tok,encode:()=>[10,12]}}).supported,false);});
 check('too-long context not silently truncated',()=>{assert.throws(()=>buildPrefix({...engine,tokenizer:{...tok,encode:s=>s==='<|startofprev|>'?[10]:Array(300).fill(20)}},'long'),/safe limit/);});
 await assert.rejects(transcribePrompted({...engine,model:{...model,generate:async()=>({tolist:()=>[[11,12,13,99]]})}},new Float32Array(16000),'Context'),/exact requested prefix/);count++;console.log('PASS mismatched prefix rejected');
 console.log(count+' benchmark and decoder-prefix tests passed (mock model only).');
})().catch(e=>{console.error(e);process.exitCode=1;});
