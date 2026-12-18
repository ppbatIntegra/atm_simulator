const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),p=require('node:path').resolve(__dirname,'..'),now=()=>Date.now();
class El{constructor(id){this.id=id;this.value='';this.textContent='';this.children=[];this.dataset={};this.style={};this.classList={toggle(){},add(){},remove(){}};this.open=false;this.checked=false;this.disabled=false;}append(...xs){this.children.push(...xs);}remove(){}setAttribute(){}querySelector(){return this.button??=new El('button');}addEventListener(){}replaceChildren(){this.children=[];}showModal(){this.open=true;}close(){this.open=false;}}
const els=new Map([...fs.readFileSync(p+'/v0211-dev2/index.html','utf8').matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new El(m[1])]));
const $=id=>els.get(id);
for(const [id,value] of Object.entries({callsignMode:'adaptive',controlMode:'auto',recognitionMode:'medium',backend:'auto',recognitionLang:'en-GB',pttKey:'Space',voiceEngine:'native',voiceRate:'115',audio:'vhf',rate:'1'}))$(id).value=value;$('diag').checked=true;
const diag=[],spoken=[];let ready=false,phase='idle',opts,nextText='';
const c=vm.createContext({console,performance:{now},Date,setTimeout,clearTimeout,requestAnimationFrame(){},fetch:async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(p+'/v0210/scenario.json','utf8'))}),document:{getElementById:$,createElement:t=>new El(t),hidden:false},localStorage:{getItem(){return null},setItem(){}},addEventListener(){},VoiceDiagnostics:{add:(event,data)=>diag.push({event,...data}),flush(){},next(){},frame(){}},RadarHMI:{create:()=>({draw(){},pick(){},closeMenu(){},resetExercise(){}}),colour:()=>''},Radio:{get busy(){return false},get listening(){return false},get preparing(){return false},get ready(){return true},get supported(){return true},init(){},cancel(){},release(){},speak(t,a,done){spoken.push({id:a?.id,t});done(null);},setEngine(){},setMode(){},setSpeechRate(){}},LocalASR:{get ready(){return ready},get phase(){return phase},supported:true,prepare(m,b,status,change){ready=true;status('Mock ASR ready');change();},start(o){opts=o;phase='recording';o.change();return true;},stop(){phase='idle';opts.change();opts.result(nextText,{device:'mock',inferenceMs:123,elapsedMs:124});},release(){ready=false;phase='idle';}}});c.window=c;
(async()=>{
for(const f of ['phraseology.js','v0210/traffic-generator.js','v0210/sector-sim.js','v0210/basic-dialogue.js','v0211-dev2/sector-dialogue.js','v0211-dev2/callsign-matcher.js','v0211-dev2/app.js'])await vm.runInContext(fs.readFileSync(p+'/'+f,'utf8'),c,{filename:f});
assert.equal($('status').textContent,'Mock ASR ready');
$('configureExercise').onclick();
for(const [id,value] of Object.entries({rate:'25',initial:'5',vertical:'20',seed:'12345',levelRequests:'25',directRequests:'30',backgroundRate:'25',complexity:'moderate',duration:'30',mode:'auto'}))$('cfg-'+id).value=value;
$('cfgApply').onclick();assert.match($('exerciseName').textContent,/GEN4-550AA2EC/);
function voice(t){nextText=t;$('ptt').onclick();$('ptt').onclick();}
voice('North Shuttle Four Seven Five report heading');assert.equal(spoken.at(-1).id,'NAX475');assert.match($('callsignMatch').textContent,/NAX475/);
const count=spoken.length;
$('callsignMode').value='strict';voice('Vuelling four three zero report heading');assert.equal(spoken.length,count);assert.match($('callsignMatch').textContent,/Adaptive would match/);
let pair=diag.filter(x=>x.event==='callsign_match').at(-1);assert.equal(pair.strictOutcome,'rejected');assert.equal(pair.adaptiveOutcome,'accepted');assert.equal(pair.appliedCorrection,false);
$('callsignMode').value='adaptive';voice('Vuelling four three zero report heading');assert.equal(spoken.length,count+1);assert.equal(spoken.at(-1).id,'VLG430');
voice('North Shuttle four seven six report heading');assert.equal(spoken.length,count+1);
voice('Vuelling four three zero report heading NAX475');assert.equal(spoken.length,count+1);
$('clearance').value='Vuelling four three zero report heading';$('command').onsubmit({preventDefault(){}});assert.equal(spoken.length,count+1);
voice('Vueling four three zero report heading');assert.equal(spoken.length,count+2);assert.equal(spoken.at(-1).id,'VLG430');
pair=diag.filter(x=>x.event==='callsign_match').at(-1);assert.equal(pair.appliedCorrection,false);assert.equal(pair.strictOutcome,'accepted');
console.log('Real app + real seeded simulation + injected ASR callbacks: adaptive, strict, raw transcript, diagnostics, multiple addresses, wrong number, typed strict, exact call all passed (mock DOM/radio).');
})().catch(e=>{console.error(e);process.exitCode=1;});
