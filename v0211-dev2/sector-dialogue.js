'use strict';
const sectorBaseNormalize=window.Phraseology.normalize;
window.createSectorDialogue=function(sim){
 const P=Phraseology,base=BasicDialogue, originalNormalize=sectorBaseNormalize;
 // Canonicalise exact configured ICAO codes, including letter-spaced transcriptions.
 const roster=sim.config.roster||sim.config.traffic,codes=[...new Set(roster.map(a=>(a.code||a.id.slice(0,3)).toLowerCase()))];
 // Explicit observed ASR spelling variants; never infer or change flight numbers.
 const telephonyAliases={'finair':'finnair','finn air':'finnair','fin air':'finnair','wizz air':'wizzair','nor shuttle':'nor shuttle','norwegian shuttle':'nor shuttle'};
 P.normalize=function(raw){let t=String(raw).toLowerCase();for(const [alias,canonical] of Object.entries(telephonyAliases)){if(!roster.some(a=>a.telephony.toLowerCase()===canonical)||roster.some(a=>a.telephony.toLowerCase()===alias))continue;const pattern=alias.split(' ').join('[ -]+');t=t.replace(new RegExp('\\b'+pattern+'(?=\\s|\\d|,|$)','g'),canonical+' ');}for(const code of codes){const pattern=code.split('').join('[. -]*');t=t.replace(new RegExp('\\b'+pattern+'(?=\\s|\\d)','g'),code+' ');}for(const name of new Set(roster.map(a=>a.telephony.toLowerCase()))){const compact=name.replace(/ /g,'');if(compact!==name)t=t.replace(new RegExp('\\b'+compact+'(?=\\s|\\d)','g'),name+' ');t=t.replace(new RegExp('\\b'+name+'(?=\\d)','g'),name+' ');}t=originalNormalize(t);
 // Explicit candidate ASR variants, after digit normalisation. Require a
 // complete three-digit flight identifier; do not infer or repair digits.
 const candidateAliases={
   "lufthansa": [
     "luft hansa",
     "lufthanza",
     "luf thansa"
   ],
   "klm": [
     "kay el em",
     "k el m",
     "kay l m"
   ],
   "speedbird": [
     "speed bird",
     "speed bred",
     "british airways"
   ],
   "air france": [
     "airfrance",
     "air frans",
     "air france airlines"
   ],
   "scandinavian": [
     "scandin avian",
     "scandanavian",
     "scandinavian airlines",
     "s a s"
   ],
   "turkish": [
     "turkish airlines",
     "turkish air"
   ],
   "iberia": [
     "iberian",
     "i beria",
     "iberia airlines"
   ],
   "austrian": [
     "austrian airlines",
     "austrian air",
     "aus trian"
   ],
   "swiss": [
     "swiss air",
     "swissair",
     "swiss international",
     "swiss international air lines",
     "swiss international airlines"
   ],
   "finnair": [
     "finair",
     "finn air",
     "fin air",
     "finnair airlines"
   ],
   "lot": [
     "l o t",
     "lot polish",
     "lot polish airlines"
   ],
   "air portugal": [
     "airportugal",
     "air portu gal",
     "tap air portugal",
     "tap portugal",
     "tap air"
   ],
   "ryanair": [
     "ryan air",
     "ryan er",
     "ryan airways"
   ],
   "easy": [
     "e z y",
     "easyjet uk",
     "easy jet uk",
     "easyjet united kingdom",
     "easy jet united kingdom"
   ],
   "alpine": [
     "al pine",
     "al pin",
     "alpin",
     "easyjet europe",
     "easy jet europe"
   ],
   "shamrock": [
     "sham rock",
     "shamrok",
     "aer lingus",
     "air lingus",
     "aerlingus"
   ],
   "emirates": [
     "emir ats",
     "emir ates",
     "emirates airlines"
   ],
   "qatari": [
     "qatar i",
     "katari",
     "katary",
     "qatar airways",
     "qatar airlines"
   ],
   "etihad": [
     "eti had",
     "ethi had",
     "ethihad",
     "etih ad",
     "etihadd",
     "itihad",
     "ittihad",
     "etti had",
     "etty had",
     "ettyhad",
     "it had",
     "etihad airways",
     "etihad airlines"
   ],
   "wizzair": [
     "wizz air",
     "wiz air",
     "wizair",
     "whiz air",
     "whizz air",
     "wizz air hungary",
   "wizzair hungary"
   ],
   "vueling": [
     "vue ling",
     "vu eling",
     "vuel ing",
     "vueling airlines",
     "vueling airline",
     "vueling air",
     "vueling airways",
     "velling",
     "velling airlines",
     "veling",
     "veuling",
     "vooling",
     "vuling",
     "vu ling",
     "voo ling",
     "voeling",
     "view ling",
     "viewling",
     "view eling",
     "vieweling",
     "vuelin",
     "vuellyn",
     "bueling",
     "buel ing",
     "bue ling",
     "bu eling",
     "bwel ing",
     "bweling",
     "bwell ing",
     "bwellin",
     "bueling airlines",
     "welling",
     "weling",
     "wuel ing",
     "wueling",
     "wheeling",
     "wheeling airlines",
     "fueling",
     "fuelling",
     "fuel ling",
     "fuel ing",
     "fueling airlines",
     "fue ling",
     "fouling"
   ],
   "aegean": [
     "agean",
     "aegian",
     "egean",
     "agian",
     "aegeon",
     "egeon",
     "a gean",
     "a jean",
     "a gian",
     "ae gean",
     "age an",
     "aegean airlines"
   ],
   "beeline": [
     "bee line",
     "be line",
     "b line",
     "bee lien",
     "brussels airlines",
     "brussels air"
   ],
   "eurowings": [
     "euro wings",
     "euro wing",
     "eurowing"
   ],
   "nor shuttle": [
     "norwegian shuttle",
     "norwegian air shuttle",
     "norwegian",
     "nor shutt le",
     "norshuttle"
   ],
   "iceair": [
     "ice air",
     "ice land air",
     "icelandair",
     "iceland air"
   ],
   "american": [
     "american airlines",
     "american air"
   ],
   "united": [
     "united airlines",
     "united air"
   ],
   "delta": [
     "delta air lines",
     "delta airlines",
     "delta air"
   ],
   "air canada": [
     "aircanada",
     "air can ada"
   ],
   "singapore": [
     "singapore airlines",
     "singapore air",
     "sing a pore"
   ],
   "japan air": [
     "japanair",
     "japan airlines",
     "japan air lines"
   ],
   "all nippon": [
     "allnippon",
     "all nipon",
     "all nippon airways",
     "all nippon airlines"
   ],
   "korean air": [
     "koreanair",
     "korean airlines",
     "korean air lines"
   ]
 };
 for(const [canonical,variants] of Object.entries(candidateAliases)){
  if(!roster.some(a=>a.telephony.toLowerCase()===canonical))continue;
  for(const alias of variants){
   if(alias===canonical||roster.some(a=>a.telephony.toLowerCase()===alias))continue;
   t=t.replace(new RegExp('(^|[ ,])'+alias+'\\s*(\\d{3})(?=$|[ ,])','g'),(_,prefix,digits)=>prefix+canonical+' '+digits);
  }
 }
 const alphabet=['al(?:fa|pha)','bravo','charlie','delta','echo','foxtrot','golf','hotel','india','juliett?','kilo','lima','mike','november','oscar','papa','quebec','romeo','sierra','tango','uniform','victor','whiskey','x ray','yankee','zulu'];
 for(const code of codes){const phonetic=[...code].map(c=>alphabet[c.charCodeAt(0)-97]).join(' +');t=t.replace(new RegExp('(^|[ ,])'+phonetic+' +(\\d{3})(?=$|[ ,])','g'),(_,prefix,digits)=>prefix+code+digits);}
 for(const code of codes)t=t.replace(new RegExp('\\b'+code+' (\\d{3})(?=$|[ ,])','g'),code+'$1');return t;};
 const call=a=>a.telephony+' '+P.number(a.id.slice(3));
 const signoff=/(?:^|[ ,]+)(goodbye|good bye|bye bye|bye|good morning|good afternoon|good evening|good night|good day|have a nice day|have a good day|see you|thank you|thanks)$/;
 const farewell=rest=>rest.match(signoff)?.[1]||'';
 function greeting(hour=new Date().getHours(),random=Math.random){const time=hour<5||hour>=18?'Good evening':hour<12?'Good morning':'Good afternoon';return ['','Hello',time,time][Math.min(3,Math.floor(random()*4))];}
 function initialReport(a,hour,random){const g=greeting(hour,random);return sim.central.name+', '+(g?g+', ':'')+call(a)+', '+(Math.abs(a.fl-a.tfl)>.1?'passing flight level '+P.level(Math.round(a.fl))+', '+(a.tfl>a.fl?'climbing to':'descending to')+' flight level '+P.level(a.tfl):'flight level '+P.level(Math.round(a.fl)));}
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
  const req=a.request?.sent?a.request:null;
  if(/^(?:stand by|standby|unable|expect\b)/.test(rest)){
   if(!req)return fail('clarify','Say again','No outstanding pilot request.');
   let action,read;
   if(/^(?:stand by|standby)$/.test(rest)){action='standby';read='Standing by';}
   else if(rest==='unable'){action='unable';read='Roger';}
   else if(req.kind==='level'&&(/^(?:expect (?:higher|lower) flight level)$/.test(rest)||/^expect flight level \d{3}$/.test(rest))){const m=rest.match(/(\d{3})$/),higher=rest.includes('higher'),lower=rest.includes('lower');if(m&&Number(m[1])!==req.value||higher&&req.value<=a.fl||lower&&req.value>=a.fl)return fail('clarify','Say again','Expectation does not match requested flight level.');action='expect';read='Expect flight level '+P.level(req.value);}
   else if(req.kind==='direct'&&rest==='expect direct '+req.value.toLowerCase()){action='expect';read='Expect direct '+req.value;}
   else return fail('clarify','Say again','Expectation does not match outstanding request.');
   return {ok:true,aircraft:a,ops:[],kind:'request-response',action,read:read+', '+call(a)};
  }
  if(rest==='resume own navigation')return {ok:true,aircraft:a,ops:[{kind:'resume'}],read:'Resume own navigation, '+call(a),kind:'clearance'};
  return base.inspect(a.id+' '+rest,aircraft,fixes,now);
 }
 function process(raw,aircraft=sim.aircraft,fixes=sim.fixes,now=Date.now()){
  const r=inspect(raw,aircraft,fixes,now);
  if(r.aircraft){if(r.kind==='request-response'){base.remember(r.aircraft.id,r.read);return r;}if(r.manualBlocked||['transfer','identified','identified-clearance','initial-call'].includes(r.kind)||!r.aircraft.identified||unsafeNumber.test(raw)||/^contact\b/.test(base.address(normalizeFrequency(raw),aircraft)?.rest||'')||/^(?:identified|radar contact)\b/.test(base.address(normalizeFrequency(raw),aircraft)?.rest||'')){base.forget(r.aircraft.id);}else if(r.kind==='clearance'&&r.ops?.some(o=>o.kind==='resume'))base.forget(r.aircraft.id);else return base.process(r.aircraft.id+' '+base.address(normalizeFrequency(raw),aircraft).rest,aircraft,fixes,now);}
  return r;
 }
 return {inspect,process,clear(){base.clear();},spokenFreq,call,initialReport,transferReadback,requestReport(a,r){const text=call(a)+', request '+(r.kind==='level'?'flight level '+P.level(r.value):'direct '+r.value);base.remember(a.id,text);return text;}};
};