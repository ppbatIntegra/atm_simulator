'use strict';
window.BasicDialogue=(()=>{
 const pending=new Map(),last=new Map(),TTL=60000;
 const call=a=>a.telephony+' '+Phraseology.number(a.id.slice(3));
 const aliases=a=>[a.id.toLowerCase(),a.telephony.toLowerCase()+' '+a.id.slice(3)];
 const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function address(raw,aircraft){
  const t=Phraseology.normalize(raw);
  const hits=[];
  for(const a of aircraft)for(const alias of aliases(a)){const m=new RegExp('(?:^|[ ,])'+esc(alias)+'(?=$|[ ,])','g');for(const hit of t.matchAll(m))hits.push({a,offset:hit.index+(hit[0].startsWith(' ')||hit[0].startsWith(',')?1:0),alias});}
  if(hits.length!==1||hits[0].offset!==0||hits[0].a.out)return null;
  const {a,alias}=hits[0];return {a,rest:t.slice(alias.length).replace(/^[ ,]+/,'').trim()};
 }
 const patterns=[
  {re:/^(turn (?:left|right) heading|fly heading|continue heading)$/,label:'heading',reply:/^heading (\d{3})$/,join:(p,m)=>p+' '+m[1]},
  {re:/^((?:climb|descend|maintain)(?: to)? flight level)$/,label:'flight level',reply:/^flight level (\d{3})$/,join:(p,m)=>p+' '+m[1]},
  {re:/^((?:increase|reduce) speed(?: to)?)$/,label:'speed',reply:/^speed (\d{3})(?: knots)?$/,join:(p,m)=>p+' '+m[1]+' knots'},
  {re:/^((?:proceed direct(?: to)?|resume own navigation direct))$/,label:'waypoint',reply:/^(?:waypoint|direct(?: to)?) ([a-z]+)$/,join:(p,m)=>p+' '+m[1]}
 ];
 function inspect(raw,aircraft,fixes,now=Date.now()){
  const addr=address(raw,aircraft);
  if(!addr)return {ok:false,read:'',error:'No unique active callsign at start of transmission.',kind:'silent'};
  const {a,rest}=addr, id=a.id;
  const respond=(kind,read,error)=>({ok:false,aircraft:a,read:read+', '+call(a),error,kind});
  const old=pending.get(id);const active=old&&now-old.at<=TTL?old:null;
  if(rest==='say again'&&last.has(id))return {ok:true,aircraft:a,ops:[],read:last.get(id),kind:'repeat',preserve:true};
  if(/\d\s*\.\s*\d|\b(?:decimal|point)\b|(?:^|\s)[+-]\s*\d/.test(raw.toLowerCase()))return respond('clarify','Say again','Ambiguous numeric notation; no clearance applied.');
  // A complete explicit new instruction takes precedence; only fill an exact single missing parameter.
  let candidate=Phraseology.interpret(raw,aircraft,fixes),resolved=false;
  if(!candidate.ok&&active){
   const m=rest.match(active.pattern.reply);
   if(m){candidate=Phraseology.interpret(a.id+' '+active.pattern.join(active.prefix,m),aircraft,fixes);resolved=true;}
  }
  if(candidate.ok)return {...candidate,kind:resolved?'resolved':'clearance'};
  if(candidate.read?.startsWith('Unable')||/outside range|outside model envelope|outside exercise envelope|direction inconsistent|Level inconsistent/.test(candidate.error||''))return respond('unable','Unable',candidate.error);
  const pattern=patterns.find(p=>p.re.test(rest));
  if(pattern)return {...respond('clarify','Say again '+pattern.label,'Missing '+pattern.label),next:{pattern,prefix:rest,at:now}};
  return respond('clarify','Say again',candidate.error||'Instruction not understood.');
 }
 function process(raw,aircraft,fixes,now=Date.now()){
  const r=inspect(raw,aircraft,fixes,now);
  if(r.aircraft){const id=r.aircraft.id;if(!r.preserve){pending.delete(id);if(r.next)pending.set(id,r.next);}if(r.read)last.set(id,r.read);}
  return r;
 }
 return {address,inspect,process,remember(id,text){pending.delete(id);last.set(id,text);},forget(id){pending.delete(id);last.delete(id);},clear(){pending.clear();last.clear();},pending(id,now=Date.now()){const p=pending.get(id);return p&&now-p.at<=TTL?p.pattern.label:null;}};
})();