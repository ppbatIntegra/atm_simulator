'use strict';
// Experimental, deterministic ASR address correction. No model or alias training.
// The only replaceable span is the initial telephony name and complete flight number.
// All clearance text is preserved verbatim and still passes the baseline parser.
window.CallsignMatcher=(()=>{
 const digits={zero:'0',one:'1',wun:'1',two:'2',too:'2',three:'3',tree:'3',four:'4',fower:'4',five:'5',fife:'5',six:'6',seven:'7',eight:'8',ait:'8',nine:'9',niner:'9'};
 const nato=new Set('alfa alpha bravo charlie delta echo foxtrot golf hotel india juliet juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey x ray xray yankee zulu'.split(' '));
 const plain=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z]/g,'');
 const sound=s=>plain(s).replace(/ph/g,'f').replace(/qu/g,'k').replace(/c(?=[eiy])/g,'s').replace(/c/g,'k').replace(/([a-z])\1+/g,'$1');
 const vowel=c=>'aeiouy'.includes(c);
 const pairs=['bvpwf','gkq','dt','sz','mn','lr'];
 // Weighted edit distance: small, general phonetic substitutions; no airline-specific variants.
 function cost(a,b){if(a===b)return 0;if(vowel(a)&&vowel(b))return .45;if(pairs.some(g=>g.includes(a)&&g.includes(b)))return .55;return 1;}
 const gap=c=>vowel(c)||c==='h'?.55:1;
 function distance(a,b){
  const d=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
  for(let i=1;i<=a.length;i++)d[i][0]=d[i-1][0]+gap(a[i-1]);
  for(let j=1;j<=b.length;j++)d[0][j]=d[0][j-1]+gap(b[j-1]);
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+gap(a[i-1]),d[i][j-1]+gap(b[j-1]),d[i-1][j-1]+cost(a[i-1],b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+.75);
  }
  return d[a.length][b.length];
 }
 function similarity(a,b){
  const x=sound(a),y=sound(b),len=Math.max(x.length,y.length);
  return len?Math.max(0,1-distance(x,y)/len):0;
 }
 function parsePrefix(raw){
  const txt=String(raw),tokens=[...txt.matchAll(/\p{L}+|\d+/gu)];
  if(!tokens.length||!/^\s*$/.test(txt.slice(0,tokens[0].index)))return null;
  const number=t=>/^\d+$/.test(t)?t:digits[t.toLowerCase()]??null;
  const i=tokens.findIndex(t=>number(t[0])!==null);
  if(i<1||i>5)return null;
  // No fuzzy ICAO designators or NATO spelling. Short names carry little evidence.
  const name=tokens.slice(0,i).map(t=>t[0]).join(' ');
  if(plain(name).length<4||tokens.slice(0,i).some(t=>nato.has(t[0].toLowerCase())))return null;
  for(let j=1;j<i;j++)if(!/^[\s.'’-]+$/.test(txt.slice(tokens[j-1].index+tokens[j-1][0].length,tokens[j].index)))return null;
  const separator=txt.slice(tokens[i-1].index+tokens[i-1][0].length,tokens[i].index);
  if(!/^[\s,]*$/.test(separator)||(!separator&&!/^\d+$/.test(tokens[i][0])))return null;
  let flight='',j=i,end=tokens[i].index;
  for(;j<tokens.length;j++){
   const n=number(tokens[j][0]);if(n===null)break;
   if(j>i&&!/^[\s,]+$/.test(txt.slice(end,tokens[j].index)))return null;
   flight+=n;end=tokens[j].index+tokens[j][0].length;
   if(flight.length>3)return null;
  }
  if(flight.length!==3)return null;
  const tail=txt.slice(end);
  if(tail&&!/^[\s,.!?;:]/.test(tail))return null;
  // Do not turn a decimal or signed numeric prefix into a valid flight number.
  if(/^\s*[.,]\s*\d/.test(tail))return null;
  return {name,flight,tail,prefix:txt.slice(0,end)};
 }
 const operatorCode=a=>String(a.code||a.id?.slice(0,3)||'').toUpperCase();
 const round=n=>Number.isFinite(n)?Number(n.toFixed(3)):'';
 function resolve(raw,{aircraft,roster,available,canCall,normalize,address}){
  const unchanged=(reason,extra={})=>({text:raw,corrected:false,reason,...extra});
  // Preserve all established exact and dictionary matches, even if off frequency.
  if(address(raw,aircraft))return unchanged('existing-address');
  const p=parsePrefix(raw);if(!p)return unchanged('no-complete-safe-prefix');
  const operators=[...new Map([...roster,...aircraft].filter(a=>a.telephony&&operatorCode(a)).map(a=>[operatorCode(a),{code:operatorCode(a),name:a.telephony}])).values()];
  const normalized=normalize(p.prefix);
  const known=operators.some(o=>normalized===o.code.toLowerCase()+p.flight||normalized===o.code.toLowerCase()+' '+p.flight||normalized===o.name.toLowerCase()+' '+p.flight||plain(p.name)===plain(o.name));
  if(known)return unchanged('known-operator-or-alias-not-addressable');
  // Rank against ALL configured airlines, not only the aircraft we happen to see.
  // Never pick a weaker airline because the better one is not on frequency.
  const ranked=operators.map(o=>({...o,score:similarity(p.name,o.name)})).sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code));
  const best=ranked[0],runner=ranked[1],margin=runner?best.score-runner.score:1;
  if(!best)return unchanged('no-operator');
  const length=Math.min(sound(p.name).length,sound(best.name).length),min=length<=4?.87:length<=6?.82:.78;
  const info={heardName:p.name,flight:p.flight,candidate:best.code+p.flight,score:round(best.score),runnerUp:runner?runner.code+p.flight:'',margin:round(margin),threshold:min};
  if(length<4||best.score+1e-9<min)return unchanged('below-tolerance',info);
  if(margin<.10-1e-9)return unchanged('ambiguous-operator',info);
  const matches=aircraft.filter(a=>a.id===info.candidate&&!a.out&&!a.background&&(available(a)||canCall(a)));
  if(matches.length!==1)return unchanged('no-unique-eligible-exact-number',info);
  const text=matches[0].id+p.tail;
  // Re-run the baseline address parser: it also rejects multiple callsigns.
  if(address(text,aircraft)?.a!==matches[0])return unchanged('strict-address-check-rejected',info);
  return {text,corrected:true,reason:'tolerance-match',...info};
 }
 return {resolve,similarity,parsePrefix};
})();
