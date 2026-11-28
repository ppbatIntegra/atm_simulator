'use strict';
function phraseology(){
 const words=['zero','one','two','three','four','five','six','seven','eight','niner'];
 const map={zero:'0',one:'1',wun:'1',two:'2',too:'2',tree:'3',three:'3',four:'4',fower:'4',five:'5',fife:'5',six:'6',seven:'7',eight:'8',ait:'8',nine:'9',niner:'9'};
 const number=(n,w=0)=>String(n).padStart(w,'0').split('').map(d=>words[+d]).join(' ');
 const level=n=>n%100===0?number(n/100)+' hundred':number(n,3);
 const hdg=n=>number(Math.round(n)%360||360,3);
 const voice=s=>s.replace(/\b(one|two|three|four|five|eight|niner|thousand)\b/gi,m=>({one:'wun',two:'too',three:'tree',four:'fow-er',five:'fife',eight:'ait',niner:'niner',thousand:'tou-sand'})[m.toLowerCase()]).replace(/\bKLM\b/g,'K L M');
 function normalize(s){
  return s.toLowerCase().replace(/fow[- ]er/g,'fower').replace(/nin[- ]er/g,'niner').replace(/speed bird/g,'speedbird').replace(/\bk l m\b/g,'klm').replace(/\balpha\b/g,'alfa').replace(/[.!?;:]/g,' ').replace(/[^a-z0-9 ,]/g,' ').replace(/\s+/g,' ').trim().replace(/\b(climb|descend|speed|direct) (?:to|two|too) (?=flight level|\d|[a-z])/g,'$1 to ').replace(/\b(zero|one|wun|two|too|tree|three|four|fower|five|fife|six|seven|eight|ait|nine|niner)\b/g,w=>map[w]).replace(/\b([1-4]) hundred\b/g,(_,n)=>n+'00').replace(/\b\d(?: +\d)+\b/g,m=>m.replace(/ /g,''));
 }
 function interpret(raw, aircraft, fixes){
 const t=normalize(raw);let a,rest;
 for(const p of aircraft){for(const alias of [p.id.toLowerCase(),p.telephony.toLowerCase()+' '+p.id.slice(3)]){if(t===alias||t.startsWith(alias+' ')||t.startsWith(alias+',')){a=p;rest=t.slice(alias.length).replace(/^[ ,]+/,'');break;}}if(a)break;}
 if(!a||a.out)return {ok:false,read:'',error:'Callsign not recognised or aircraft not on frequency.'};
 const call=a.telephony+' '+number(a.id.slice(3)); const fail=(read,error)=>({ok:false,aircraft:a,read:read+', '+call,error});
 if(rest==='say again'&&a.lastRead)return {ok:true,aircraft:a,ops:[],read:a.lastRead};
 let parts=rest.split(/\s*(?:,|\band\b)\s*/).filter(Boolean);if(!parts.length)return fail('Say again','No instruction.');
 let ops=[],seen=new Set(),reads=[];
 const add=(kind,value,read,extra={})=>{if(seen.has(kind))throw Error('Conflicting instructions');seen.add(kind);ops.push({kind,value,...extra});reads.push(read);};
 try{for(const p of parts){let m,v;
 if((m=p.match(/^(?:turn (left|right) heading|fly heading|continue heading) (\d{3})(?: (due traffic|for spacing|for delay))?$/))){v=+m[2];if(v<1||v>360)throw Error('Heading outside range');add('heading',v%360,(m[1]?'Turn '+m[1]+' heading ':'Heading ')+hdg(v),{dir:m[1]||null});}
 else if(p==='continue present heading')add('heading',Math.round(a.h)%360,'Continue present heading');
 else if((m=p.match(/^(climb|descend|maintain)(?: to)? flight level (\d{2,3})$/))){v=+m[2];if(v<100||v>450) return fail('Unable','Flight level outside model envelope');if(m[1]==='climb'&&v<a.fl||m[1]==='descend'&&v>a.fl||m[1]==='maintain'&&Math.abs(v-a.fl)>.1&&v!==a.tfl)throw Error('Level inconsistent with current clearance');add('level',v,(m[1]==='maintain'?'Maintain ':m[1]==='climb'?'Climb to ':'Descend to ')+'flight level '+level(v));}
 else if((m=p.match(/^(?:(increase|reduce) speed to|maintain) (\d{3}) knots$/))){v=+m[2];if(v<200||v>340)return fail('Unable','IAS outside exercise envelope');if(m[1]==='reduce'&&v>a.ias||m[1]==='increase'&&v<a.ias)throw Error('Speed direction inconsistent');add('speed',v,(m[1]==='reduce'?'Reduce speed to ':m[1]==='increase'?'Increase speed to ':'Maintain ')+number(v)+' knots');}
 else if(p==='maintain present speed')add('speed',Math.round(a.ias),'Maintain present speed');
 else if((m=p.match(/^(?:proceed direct(?: to)?|resume own navigation direct) ([a-z]+)$/))){let fix=m[1].toUpperCase();if(!Object.hasOwn(fixes,fix))throw Error('Unknown waypoint');add('heading',null,'Direct '+fix,{fix});}
 else if(p==='report heading')reads.push('Heading '+hdg(a.h));
 else if(p==='report flight level')reads.push('Flight level '+level(Math.round(a.fl)));
 else if(p==='report speed')reads.push('Speed '+number(Math.round(a.ias))+' knots');
 else throw Error('Unsupported or ambiguous phraseology');
 }}catch(e){return fail('Say again',e.message);}
 return {ok:true,aircraft:a,ops,read:reads.join(', ')+', '+call};
 }
 return {interpret,normalize,voice,number,level,heading:hdg};
}
window.Phraseology=phraseology();
