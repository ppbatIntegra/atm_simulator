'use strict';
window.Bench=(()=>{
const cases=[
'Lufthansa one two three, turn right heading one two zero',
'KLM four five six, descend to flight level three hundred',
'Speedbird seven eight niner, reduce speed to two five zero knots',
'Lufthansa one two three, proceed direct ECHO',
'KLM four five six, turn left heading zero niner zero and climb to flight level three six zero',
'Speedbird seven eight niner, turn right heading three six zero',
'Lufthansa one two three, maintain flight level three three zero',
'KLM four five six, increase speed to two niner zero knots',
'Speedbird seven eight niner, proceed direct BRAVO',
'Lufthansa one two three, descend to flight level three two zero',
'KLM four five six, fly heading zero zero five',
'Speedbird seven eight niner, maintain present speed'
];
function score(expected,heard,aircraft,fixes){
 const want=Phraseology.interpret(expected,aircraft,fixes),got=Phraseology.interpret(heard,aircraft,fixes);
 // Reject ambiguous decimal-looking numbers rather than deleting the point.
 if(/\d\s*[.,]\s*\d/.test(heard)&&/\d\s*\.\s*\d/.test(heard))return {outcome:'Rejected',callsign:got.aircraft?.id===want.aircraft?.id,exact:false,detail:'Ambiguous decimal-like number; not normalised.'};
 if(!want.ok)throw Error('Invalid reference: '+expected);
 if(!got.ok)return {outcome:'Rejected',callsign:got.aircraft?.id===want.aircraft.id,exact:false,detail:got.error};
 const callsign=got.aircraft.id===want.aircraft.id;
 const sig=x=>JSON.stringify([...x.ops].sort((a,b)=>a.kind.localeCompare(b.kind)));
 const exact=callsign&&sig(got)===sig(want);
 return {outcome:exact?'Correct':'Wrong valid clearance',callsign,exact,detail:got.read};
}
function csv(rows){const keys=['engine','case','clipId','source','expected','transcript','outcome','callsign','exact','finishMs','inferenceMs','detail'];const quote=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return [keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n');}
return {cases,score,csv};
})();