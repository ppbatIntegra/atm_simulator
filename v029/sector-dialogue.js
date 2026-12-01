'use strict';
window.createSectorDialogue=function(sim){
 const P=Phraseology,base=BasicDialogue, originalNormalize=P.normalize;
 // Canonicalise exact configured ICAO codes, including letter-spaced transcriptions.
 const codes=[...new Set(sim.config.traffic.map(a=>a.id.slice(0,3).toLowerCase()))];
 // Explicit observed ASR spelling variants; never infer or change flight numbers.
 const telephonyAliases={'finair':'finnair','finn air':'finnair','fin air':'finnair'};
 P.normalize=function(raw){let t=String(raw).toLowerCase();for(const [alias,canonical] of Object.entries(telephonyAliases)){if(!sim.config.traffic.some(a=>a.telephony.toLowerCase()===canonical)||sim.config.traffic.some(a=>a.telephony.toLowerCase()===alias))continue;const pattern=alias.split(' ').join('[ -]+');t=t.replace(new RegExp('\\b'+pattern+'(?=\\s|\\d|,|$)','g'),canonical+' ');}for(const code of codes){const pattern=code.split('').join('[. -]*');t=t.replace(new RegExp('\\b'+pattern+'(?=\\s|\\d)','g'),code+' ');}for(const name of new Set(sim.config.traffic.map(a=>a.telephony.toLowerCase()))){const compact=name.replace(/ /g,'');if(compact!==name)t=t.replace(new RegExp('\\b'+compact+'(?=\\s|\\d)','g'),name+' ');t=t.replace(new RegExp('\\b'+name+'(?=\\d)','g'),name+' ');}t=originalNormalize(t);for(const code of codes)t=t.replace(new RegExp('\\b'+code+' (\\d{3})(?=$|[ ,])','g'),code+'$1');return t;};
 const call=a=>a.telephony+' '+P.number(a.id.slice(3));
 const signoff=/(?:^|[ ,]+)(goodbye|good bye|bye bye|bye|good morning|good afternoon|good evening|good night|good day|have a nice day|have a good day|see you|thank you|thanks)$/;
 const farewell=rest=>rest.match(signoff)?.[1]||'';
 function greeting(hour=new Date().getHours(),random=Math.random){const time=hour<5||hour>=18?'Good evening':hour<12?'Good morning':'Good afternoon';return ['','Hello',time,time][Math.min(3,Math.floor(random()*4))];}
 function initialReport(a,hour,random){const g=greeting(hour,random);return sim.central.name+', '+(g?g+', ':'')+call(a)+', flight level '+P.level(Math.round(a.fl));}
 function transferReadback(r,random=Math.random){if(!r.farewell)return r.read;const f=r.farewell;const choices=/^good (morning|afternoon|evening|night|day)$/.test(f)?[f,'thank you, '+f]:/^(thanks|thank you)$/.test(f)?['thank you','thanks, goodbye']:/^have a /.test(f)?['thank you, you too','you too, goodbye']:['goodbye','bye','thanks, goodbye'];return r.read+', '+choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];}
 const spokenFreq=f=>{const [mhz,k]=f.split('.');return P.number(mhz)+' decimal '+P.number(k.endsWith('00')?k[0]:k);};
 // Treat decimal punctuation and POINT as formatting only in the contact instruction.
 const normalizeFrequency=raw=>raw.replace(/\bcontact\b([\s\S]*)/i,(_,tail)=>'contact'+tail.replace(/(\d)\s*[.,]\s*(?=\d)/g,'$1 decimal ').replace(/\bpoint\b/gi,'decimal'));
 function parseFrequency(rest){
  let t=rest.replace(/,/g,' ').replace(/\s+/g,' ').trim();
  t=t.replace(signoff,'').trim();
  t=t.replace(/\s+(?:mhz|megahertz|mega hertz)$/,'');
  const m=t.match(/^contact(?: (.*?))? (\d{3}) decimal (\d{1,3})$/)||t.match(/^contact(?: (.*?))? (\d{3})(\d{3})$/);
  if(!m)return {reason:'No complete channel at end of contact instruction',normalized:t};
  const frequency=m[2]+'.'+m[3].padEnd(3,'0');
  // Strip only explicit connector words, preserving any actual sector name.
  const name=(m[1]||'').trim().replace(/(?:^| )(?:on(?: the)? frequency|on the channel|on channel|on|frequency|channel)$/,'').trim();
  const candidates=sim.neighbors.filter(s=>s.frequency===frequency);
  const target=candidates.length===1&&(!name||name===candidates[0].name.toLowerCase()||name===candidates[0].id.toLowerCase())?candidates[0]:null;
  return {frequency,name,target,normalized:t,reason:target?null:candidates.length===1?'Sector name "'+name+'" does not match '+candidates[0].name:'Channel '+frequency+' is not a unique adjacent-sector frequency'};
 }
 const unsafeNumber=/\d\s*\.\s*\d|\b(?:decimal|point)\b|(?:^|\s)[+-]\s*\d/i;
 function inspect(raw,aircraft=sim.aircraft,fixes=sim.fixes,now=Date.now()){
  const addr=base.address(normalizeFrequency(raw),aircraft);
  if(!addr||(!sim.available(addr.a)&&!sim.canCall(addr.a)))return {ok:false,read:'',error:'No unique active callsign on central frequency.',kind:'silent'};
  const {a,rest}=addr;
  const initialCall=/^(?:central(?: control)?(?:[ ,]+(?:radio check|report flight level))?|radio check|report flight level|how do you read)?$/;
  if(sim.canCall(a)){
   if(!initialCall.test(rest))return {ok:false,read:'',error:'Inbound aircraft has not established contact; call the aircraft first.',kind:'silent'};
   return {ok:true,aircraft:a,ops:[],kind:'initial-call',read:sim.central.name+', '+call(a)+', flight level '+P.level(Math.round(a.fl))};
  }
  const fail=(kind,read,error)=>({ok:false,aircraft:a,read:read+', '+call(a),error,kind});
  if(/^contact\b/.test(rest)){
   if(!a.identified)return fail('clarify','Say again','Identify aircraft first.');
   const parsed=parseFrequency(rest);
   if(!parsed.frequency||/[+-]\s*\d/.test(raw))return fail('clarify','Say again frequency','Could not parse channel: '+rest+'. Expected contact [sector] frequency.');
   const {frequency:f,target}=parsed;
   if(!target)return fail('clarify','Say again frequency',parsed.reason+' (recognised channel '+f+').');
   const problem=sim.transferCheck(a,target.id);if(problem)return fail('unable','Unable',problem);
   return {ok:true,aircraft:a,ops:[],kind:'transfer',target:target.id,read:spokenFreq(f)+', '+call(a),farewell:farewell(rest)};
  }
  if(unsafeNumber.test(raw))return fail('clarify','Say again','Ambiguous numeric notation outside a frequency instruction.');
  const id=rest.match(/^(?:identified|radar contact)(?:[ ,]+(?:and )?(.+))?$/);
  if(id){
   if(!id[1])return {ok:true,aircraft:a,ops:[{kind:'identify'}],read:'',kind:'identified'};
   if(sim.manualControl&&!sim.assumed(a))return fail('clarify','Say again','Manual mode: assume aircraft electronically before compound clearance, or identify separately.');
   const r=base.inspect(a.id+' '+id[1],aircraft,fixes,now);
   if(!r.ok||r.kind==='repeat'||r.kind==='resolved')return fail('clarify','Say again','Identification with incomplete or unsupported clearance; repeat entire transmission.');
   return {...r,ops:[{kind:'identify'},...r.ops],kind:'identified-clearance'};
  }
  if(!a.identified)return fail('clarify','Say again','Aircraft awaiting identification.');
  if(sim.manualControl&&!sim.assumed(a))return {...fail('clarify','Say again','Manual mode: aircraft awaiting electronic assumption.'),manualBlocked:true};
  if(rest==='resume own navigation')return {ok:true,aircraft:a,ops:[{kind:'resume'}],read:'Resume own navigation, '+call(a),kind:'clearance'};
  return base.inspect(a.id+' '+rest,aircraft,fixes,now);
 }
 function process(raw,aircraft=sim.aircraft,fixes=sim.fixes,now=Date.now()){
  const r=inspect(raw,aircraft,fixes,now);
  if(r.aircraft){if(r.manualBlocked||['transfer','identified','identified-clearance','initial-call'].includes(r.kind)||!r.aircraft.identified||unsafeNumber.test(raw)||/^contact\b/.test(base.address(normalizeFrequency(raw),aircraft)?.rest||'')||/^(?:identified|radar contact)\b/.test(base.address(normalizeFrequency(raw),aircraft)?.rest||'')){base.forget(r.aircraft.id);}else if(r.kind==='clearance'&&r.ops?.some(o=>o.kind==='resume'))base.forget(r.aircraft.id);else return base.process(r.aircraft.id+' '+base.address(normalizeFrequency(raw),aircraft).rest,aircraft,fixes,now);}
  return r;
 }
 return {inspect,process,clear(){base.clear();},spokenFreq,call,initialReport,transferReadback};
};