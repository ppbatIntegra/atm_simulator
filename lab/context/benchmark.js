'use strict';
// Fixed, independent scenes; no aircraft is moved. Prompts never depend on the
// reference utterance or on the recognition result. No test-specific aliases added.
window.ContextBench=(()=>{
 const version='ASR-CONTEXT-1';
 const roster=TrafficGenerator.roster;
 const fixes={ALFA:[0,0],BRAVO:[1,0],CHARLIE:[2,0],ECHO:[3,0],DELTA:[4,0],FOXTROT:[5,0],GOLF:[6,0],HOTEL:[7,0],INDIA:[8,0],JULIET:[9,0],KILO:[10,0]};
 const neighbors=[{id:'W',name:'West',frequency:'125.250'},{id:'E',name:'East',frequency:'134.650'},{id:'N',name:'North',frequency:'128.350'},{id:'S',name:'South',frequency:'127.800'}];
 const scenes={A:['NAX475','NAX476','VLG430','BAW430','EZY987','WZZ568','KAL693','DLH123'],B:['FIN217','AEE315','ETD642','BEL555','AFR241','BAW789','KLM462'],C:['ACA759','RYR680','VLG593','NAX782','WZZ568','EJU410','DLH123']};
 const entries=[
 ['A','NAX475','Nor Shuttle four seven five, report heading','Difficult callsign'],
 ['A','NAX476','Nor Shuttle four seven six, maintain flight level three three zero','Similar flight number'],
 ['A','VLG430','Vueling four three zero, proceed direct Charlie','Difficult callsign / shared number'],
 ['A','VLG430','Vueling four three zero, climb flight level three five zero','Difficult callsign / level'],
 ['A','WZZ568','Wizz Air five six eight, proceed direct Alfa','Difficult callsign / waypoint'],
 ['A','EZY987','Easy nine eight seven, contact East one three four decimal six five zero','Frequency'],
 ['A','KAL693','Korean Air six niner three, descend flight level three hundred','Difficult callsign / level'],
 ['A','DLH123','Lufthansa one two three, turn right heading one two zero','Control / heading'],
 ['B','FIN217','Finnair two one seven, proceed direct Echo','Difficult callsign'],
 ['B','AEE315','Aegean three one five, climb flight level three four zero','Difficult callsign'],
 ['B','ETD642','Etihad six four two, reduce speed to two five zero knots','Difficult callsign / speed'],
 ['B','BEL555','Beeline five five five, report heading and report speed','Difficult callsign / compound report'],
 ['B','AFR241','Air France two four one, turn left heading zero niner zero','Control / heading'],
 ['B','BAW789','Speedbird seven eight niner, contact West on one two five decimal two five zero','Control / frequency'],
 ['B','KLM462','KLM four six two, turn left heading zero niner zero and climb flight level three six zero','Compound clearance'],
 ['C','ACA759','Air Canada seven five niner, report flight level','Control / report'],
 ['C','RYR680','Ryanair six eight zero, increase speed to three zero zero knots','Speed'],
 ['C','VLG593','Vueling five niner three, proceed direct Bravo','Difficult callsign / unseen number'],
 ['C','NAX782','Nor Shuttle seven eight two, descend flight level three one zero and proceed direct Charlie','Compound / difficult callsign'],
 ['A',null,'Unknown Airline four three zero, report heading','Negative / unrelated callsign'],
 ['A',null,'Nor Shuttle four seven, report heading','Negative / incomplete number'],
 ['A',null,'Vueling four three one, report heading','Negative / absent number'],
 ['A',null,'Vueling four three zero and Nor Shuttle four seven five, report heading','Negative / two callsigns'],
 ['A',null,'Vueling four three zero, proceed direct Zulu','Negative / unknown waypoint']
 ];
 const cases=entries.map(([scene,aircraft,expected,category],i)=>({id:'R'+String(i+1).padStart(2,'0'),scene,aircraft,expected,category,negative:!aircraft}));
 const contexts={C00:'No context (simulator baseline)',C01:'Active callsigns',C02:'Callsigns + waypoints',C03:'Callsigns + waypoints + sectors/frequencies',C04:'All context + phraseology'};
 const phrases=['turn left heading','turn right heading','fly heading','climb flight level','descend flight level','maintain flight level','increase speed','reduce speed','maintain present speed','proceed direct','resume own navigation','report heading','report flight level','report speed','identified','radar contact','contact','decimal','knots','say again'];
 function aircraft(scene){
  if(!Object.hasOwn(scenes,scene))throw Error('Unknown scene');
  return scenes[scene].map(id=>({id,telephony:roster.find(a=>a.code===id.slice(0,3)).telephony,identified:true,fl:330,tfl:330,h:90,ias:280,out:false,background:false,radio:'contacted'}));
 }
 function setup(scene){
  const sim={config:{roster},aircraft:aircraft(scene),available:a=>!a.out&&!a.background&&a.radio==='contacted',canCall:()=>false,assumed:()=>true,central:{name:'Central Control'},neighbors,transferCheck:()=>null,fixes,manualControl:false};
  const dialogue=createSectorDialogue(sim);dialogue.clear();return {sim,dialogue};
 }
 function prompt(scene,mode){
  if(!Object.hasOwn(contexts,mode))throw Error('Unknown context mode');
  if(mode==='C00')return '';
  const calls=aircraft(scene).sort((a,b)=>a.id.localeCompare(b.id)).map(a=>a.telephony+' '+Phraseology.number(a.id.slice(3)));
  const parts=['Aircraft: '+calls.join(', ')+'.'];
  if(mode>='C02')parts.push('Waypoints: '+Object.keys(fixes).join(', ')+'.');
  if(mode>='C03')parts.push('Adjacent sectors: '+neighbors.map(a=>a.name+' '+a.frequency).join(', ')+'.');
  if(mode>='C04')parts.push('ATC phrases: '+phrases.join(', ')+'.');
  return parts.join(' ');
 }
 function hints(scene){
  const a=aircraft(scene),map=new Map(),add=(p,b=2)=>map.set(p,Math.max(map.get(p)||0,b));
  for(const x of a){add(x.telephony,3);add(x.telephony+' '+Phraseology.number(x.id.slice(3)),3);add(x.telephony+' '+x.id.slice(3),2);add(x.id,2);}
  for(const x of Object.keys(fixes))add(x);
  for(const n of neighbors){add(n.name);add(n.frequency);}
  for(const p of phrases)add(p);return [...map].map(([phrase,boost])=>({phrase,boost}));
 }
 const sig=r=>JSON.stringify({kind:r.kind,action:r.action||'',target:r.target||'',ops:(r.ops||[]).map(o=>JSON.stringify(o)).sort(),read:r.read||''});
 function words(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);}
 function wordErrors(expected,heard){const a=words(expected),b=words(heard),n=b.length;let prev=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur;}return {wordEdits:prev[n],referenceWords:a.length};}
 const commandStart=/\b(?:turn\s+(?:left|right)|fly\s+heading|continue\s+(?:heading|present)|climb|descend|maintain|increase\s+speed|reduce\s+speed|proceed\s+direct|resume\s+own\s+navigation|report\s+(?:heading|flight\s+level|speed)|contact|identified|radar\s+contact|say\s+again)\b/i;
 function evaluate(c,heard){
  const {sim,dialogue}=setup(c.scene);
  const want=dialogue.inspect(c.expected,sim.aircraft,fixes);
  if(c.negative?want.ok:(!want.ok||want.aircraft?.id!==c.aircraft))throw Error('Bad reference '+c.id+': '+(want.error||want.kind));
  const strict=dialogue.inspect(heard,sim.aircraft,fixes);
  const match=(strict.ok||strict.aircraft)?{text:heard,corrected:false,reason:'existing-address'}:CallsignMatcher.resolve(heard,{aircraft:sim.aircraft,roster,available:sim.available,canCall:sim.canCall,normalize:Phraseology.normalize,address:BasicDialogue.address});
  const adaptive=match.corrected?dialogue.inspect(match.text,sim.aircraft,fixes):strict;
  const getId=(r,t)=>r.aircraft?.id||BasicDialogue.address(t,sim.aircraft)?.a?.id||'';
  const sid=getId(strict,heard),aid=getId(adaptive,match.text);
  const outcome=r=>c.negative?(r.ok?'wrong-valid':'correct-rejection'):(!r.ok?'rejected':r.aircraft?.id===c.aircraft&&sig(r)===sig(want)?'correct':'wrong-valid');
  // Diagnostic instruction-only score: isolate the heard command, then evaluate
  // against the reference aircraft solely for scoring, never for resolution.
  let intentCorrect='',intentScorable=false;
  if(!c.negative){const m=heard.match(commandStart);if(m){intentScorable=true;const r=dialogue.inspect(c.aircraft+' '+heard.slice(m.index),sim.aircraft,fixes);intentCorrect=!!(r.ok&&sig(r)===sig(want));}}
  return {...wordErrors(c.expected,heard),strictAircraft:sid,adaptiveAircraft:aid,strictCallsign:c.negative?'':sid===c.aircraft,adaptiveCallsign:c.negative?'':aid===c.aircraft,strictOutcome:outcome(strict),adaptiveOutcome:outcome(adaptive),strictKind:strict.kind,adaptiveKind:adaptive.kind,strictDetail:strict.error||strict.read||'',adaptiveDetail:adaptive.error||adaptive.read||'',intentCorrect,intentScorable,corrected:!!match.corrected,matchReason:match.reason,matchCandidate:match.candidate||'',matchScore:match.score??'',matchMargin:match.margin??'',resolvedTranscript:match.text};
 }
 function validate(){for(const c of cases)evaluate(c,c.expected);return cases.length;}
 return {version,cases,contexts,scenes,fixes,neighbors,phrases,aircraft,prompt,hints,evaluate,validate};
})();
