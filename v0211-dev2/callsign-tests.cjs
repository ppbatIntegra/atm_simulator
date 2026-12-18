'use strict';
// Run with: node v0211-dev2/callsign-tests.cjs (from repository root or any folder).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),c=vm.createContext({});c.window=c;
for(const f of ['phraseology.js','v0210/traffic-generator.js','v0210/basic-dialogue.js','v0211-dev2/sector-dialogue.js','v0211-dev2/callsign-matcher.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const roster=c.TrafficGenerator.roster;
const mk=(id,telephony,state='active')=>({id,telephony:telephony||roster.find(a=>a.code===id.slice(0,3)).telephony,identified:true,fl:330,tfl:330,h:90,ias:280,state,out:state==='out',background:state==='background'});
let aircraft=[mk('NAX475'),mk('NAX782'),mk('VLG430'),mk('VLG593'),mk('KAL693'),mk('AFR241'),mk('EZY987'),mk('WZZ568'),mk('ACA759'),mk('RYR680'),mk('KLM462'),mk('DLH123'),mk('BAW430'),mk('EJU475'),mk('NAX999',null,'background'),mk('VLG888',null,'transferred'),mk('VLG777',null,'out'),mk('NAX222',null,'announced')];
const sim={config:{roster},aircraft,available:a=>a.state==='active',canCall:a=>a.state==='announced',assumed:()=>true,central:{name:'Central Control'},neighbors:[{id:'E',name:'East',frequency:'134.650'}],transferCheck:()=>null,fixes:{CHARLIE:[0,0],ALFA:[1,1]},manualControl:false};
const dialogue=c.createSectorDialogue(sim);
const opts=(over={})=>({aircraft,roster,available:sim.available,canCall:sim.canCall,normalize:c.Phraseology.normalize,address:c.BasicDialogue.address,...over});
const resolve=(raw,over)=>c.CallsignMatcher.resolve(raw,opts(over));
let tests=0;
function check(name,fn){try{fn();console.log('PASS',name);tests++;}catch(e){console.error('FAIL',name,e.message);process.exitCode=1;}}
const corrected=(name,raw,id,tail)=>check(name,()=>{const r=resolve(raw);assert.equal(r.corrected,true,JSON.stringify(r));assert.equal(r.text,id+tail);assert.equal(c.BasicDialogue.address(r.text,aircraft).a.id,id);});
const rejected=(name,raw,over)=>check(name,()=>{const r=resolve(raw,over);assert.equal(r.corrected,false,JSON.stringify(r));assert.equal(r.text,raw);});
corrected('unseen extra consonant','North Shuttle four seven five report heading','NAX475',' report heading');
corrected('spelling variation G/V','Guelling four three zero proceed direct charlie','VLG430',' proceed direct charlie');
corrected('voicing and doubled letter','Buelling 430 contact East one three four decimal six five zero','VLG430',' contact East one three four decimal six five zero');
corrected('repeated letter','Vuelling 430, report flight level','VLG430',', report flight level');
corrected('different accent / vowel','Corion Air six nine three identified','KAL693',' identified');
corrected('attached digits','Vuelling430 report heading','VLG430',' report heading');
corrected('digit words and numeric tokens','North Shuttle four 75 report heading','NAX475',' report heading');
corrected('original case and punctuation retained','North Shuttle 475, turn LEFT heading 090','NAX475',', turn LEFT heading 090');
check('exact ICAO remains unchanged',()=>{let r=resolve('VLG430 report heading');assert.equal(r.reason,'existing-address');assert.equal(r.corrected,false);});
check('exact canonical remains unchanged',()=>{let r=resolve('Vueling four three zero report heading');assert.equal(r.reason,'existing-address');assert.equal(r.corrected,false);});
check('existing expanded alias remains unchanged',()=>{let r=resolve('Wheeling 430 report heading');assert.equal(r.reason,'existing-address');assert.equal(r.corrected,false);assert.equal(c.BasicDialogue.address(r.text,aircraft).a.id,'VLG430');});
check('NATO designator remains unchanged',()=>{let r=resolve('Victor Lima Golf 430 report heading');assert.equal(r.reason,'existing-address');assert.equal(r.corrected,false);});
rejected('wrong number never repaired','North Shuttle 476 report heading');
rejected('wrong number for known operator never repaired','Air France 251 report heading');
rejected('no eligible exact number even though another airline has it','Vuelling 475 report heading');
rejected('known other airline not reassigned','Alpine 430 report heading');
rejected('NATO transcription not guessed','Victor Limogor 593 report heading');
rejected('two digit code fragment','EZ 987 report heading');
rejected('short unrelated name','Heli 430 report heading');
rejected('unrelated words','Hold short of 475 report heading');
rejected('too-distant transcription','Viewer link 430 report heading');
rejected('ambiguous operators','Call Ryan Air 693 report heading');
rejected('partial flight identifier','North Shuttle four seven report heading');
rejected('four digits','North Shuttle four seven five zero report heading');
rejected('non-number word in identifier','North Shuttle four seven far report heading');
rejected('signed number','North Shuttle -475 report heading');
rejected('decimal in address','North Shuttle 475.2 report heading');
rejected('numeric tail in flight number','North Shuttle 475 430 report heading');
rejected('background aircraft not addressed','North Shuttle 999 report heading');
rejected('already transferred aircraft not addressed','Vuelling 888 report heading');
rejected('exited aircraft not addressed','Vuelling 777 report heading');
rejected('multiple callsigns in utterance','Vuelling 430 report heading BAW430');
rejected('duplicate exact candidate cannot resolve','Vuelling 430 report heading',{aircraft:[...aircraft,mk('VLG430')]});
rejected('two similar operators cannot resolve','Finaer 475 report heading',{roster:[{code:'AAA',telephony:'Finaar'},{code:'BBB',telephony:'Finaor'}],aircraft:[mk('AAA475','Finaar'),mk('BBB475','Finaor')]});
rejected('better operator unavailable, do not choose weaker active candidate','Guelling 475 report heading',{aircraft:[mk('EJU475')]});
check('announced aircraft may be resolved but only for allowed initial contact',()=>{const a=resolve('North Shuttle 222 report flight level');assert.equal(a.corrected,true);assert.equal(dialogue.inspect(a.text).kind,'initial-call');const b=resolve('North Shuttle 222 proceed direct charlie');assert.equal(b.corrected,true);assert.equal(dialogue.inspect(b.text).ok,false);});
check('strict rejects new spelling, adaptive accepts exact same valid instruction',()=>{const raw='North Shuttle 475 proceed direct charlie',r=resolve(raw);assert.equal(dialogue.inspect(raw).ok,false);const x=dialogue.inspect(r.text);assert.equal(x.ok,true);assert.equal(x.aircraft.id,'NAX475');assert.equal(x.ops[0].fix,'CHARLIE');});
check('malformed operational instruction not repaired',()=>{const r=resolve('North Shuttle 475 proceed direct or charlie');assert.equal(r.corrected,true);assert.equal(dialogue.inspect(r.text).ok,false);});
check('unsafe numeric notation stays unsafe',()=>{const r=resolve('North Shuttle 475 climb flight level 33.0');assert.equal(r.corrected,true);assert.equal(dialogue.inspect(r.text).ok,false);});
check('valid frequency transfer still parsed',()=>{const r=resolve('Buelling 430 contact East on 134.650');assert.equal(r.corrected,true);const x=dialogue.inspect(r.text);assert.equal(x.ok,true);assert.equal(x.kind,'transfer');assert.equal(x.target,'E');});
check('wrong frequency still rejected',()=>{const r=resolve('Buelling 430 contact West on 134.650');assert.equal(dialogue.inspect(r.text).ok,false);});
check('all canonical designators with active identical flight numbers remain unmodified',()=>{const all=roster.map(a=>mk(a.code+'555',a.telephony));for(const a of all){const raw=a.telephony+' 555 report heading';const r=resolve(raw,{aircraft:all});assert.equal(r.corrected,false,raw);assert.equal(c.BasicDialogue.address(raw,all)?.a.id,a.id,raw);}});
console.log(tests+' checks passed.');
if(process.argv.includes('--stress')){
 // All configured airlines share the same number: deliberately remove the benefit
 // of using flight digits to distinguish airlines. Generate one-edit perturbations.
 const all=roster.map(a=>mk(a.code+'555',a.telephony));
 let total=0,exact=0,right=0,wrong=0,rejected=0;
 for(const a of all){
  const name=a.telephony.toLowerCase(),forms=new Set();
  for(let i=0;i<name.length;i++){
   if(name[i]===' ')continue;
   forms.add(name.slice(0,i)+name.slice(i+1));
   forms.add(name.slice(0,i)+name[i]+name.slice(i));
   if(i<name.length-1&&name[i+1]!==' ')forms.add(name.slice(0,i)+name[i+1]+name[i]+name.slice(i+2));
   for(const letter of 'aeiouybcdfghjklmnpqrstvwxz')if(letter!==name[i])forms.add(name.slice(0,i)+letter+name.slice(i+1));
  }
  forms.delete(name);
  for(const form of forms){
   total++;
   const raw=form+' 555 report heading',baseline=c.BasicDialogue.address(raw,all),m=resolve(raw,{aircraft:all});
   const target=baseline?.a.id||(m.corrected?c.BasicDialogue.address(m.text,all)?.a.id:null);
   if(!target)rejected++;
   else if(target!==a.id){wrong++;console.error('Wrong-airline match:',a.id,form,target);}
   else if(baseline)exact++;else right++;
  }
 }
 console.log('Synthetic one-edit stress test:',{total,exact,right,wrong,rejected});
 assert.equal(wrong,0,'Wrong-airline synthetic test');
}
