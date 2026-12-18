'use strict';
// Mock DOM, microphone and model worker; exercises real lab orchestration, not audio/AI.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
class Element{
 constructor(tag,id){this.tagName=tag;this.id=id;this.children=[];this.value='';this.checked=false;this.disabled=false;this.text='';this.classList={add(){}};this.files=[];}
 set textContent(v){this.text=String(v);this.children=[];}
 get textContent(){return this.text+this.children.map(c=>c.textContent||'').join(' ');}
 append(...a){for(const x of a){this.children.push(x);if(this.tagName==='select'&&this.children.length===1)this.value=x.value;}}
 replaceChildren(...a){this.children=[];this.text='';this.append(...a);}
 setAttribute(){}querySelectorAll(tag){return this.children.filter(x=>x.tagName===tag);}
 click(){return this.onclick?.();}
}
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),els=new Map([...html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Element(m[1],m[2])]));
const $=id=>els.get(id);for(const id of ['small','medium','C00','C01','C02','C03','C04'])$(id).checked=true;
for(const [id,value] of Object.entries({backend:'auto',chromeMode:'standard',lang:'en-GB',filter:'all'}))$(id).value=value;
let savedBlob,loadCount=0,maxResident=0,resident=0,modeRequests=[],unsupported=false;
class MockWorker{
 constructor(){this.closed=false;resident++;maxResident=Math.max(maxResident,resident);}
 postMessage(m){if(this.closed)return;if(m.type==='load'){loadCount++;this.key=m.model;queueMicrotask(()=>this.onmessage?.({data:{type:'ready',device:'webgpu',model:m.model,prepareMs:12,promptCapability:{supported:!unsupported,reason:unsupported?'mock unsupported':''}}}));}
 else{modeRequests.push(m.mode);const first=new Float32Array(m.audio)[0]<.15;let text;if(first)text=m.mode==='C00'?'North Shadow four seven five report heading':'Nor Shuttle four seven five report heading';else text=m.mode==='C00'?'Nor Shuttle four seven six maintain flight level 330':'Nor Shuttle four seven five maintain flight level 330';
 queueMicrotask(()=>{if(!this.closed)this.onmessage?.({data:{type:'result',id:m.id,text,method:m.mode==='C00'?'baseline-pipeline':'decoder_input_ids',promptTokens:m.mode==='C00'?0:20,prefixVerified:m.mode!=='C00',inferenceMs:123}});});}}
 terminate(){if(!this.closed){resident--;this.closed=true;}}
}
const c=vm.createContext({console,queueMicrotask,setTimeout,clearTimeout,performance:{now:()=>Date.now()},crypto:{randomUUID},Blob,URL:{createObjectURL:b=>{savedBlob=b;return 'blob:mock'},revokeObjectURL(){}},atob,btoa,confirm:()=>true,Worker:MockWorker,document:{getElementById:$,createElement:t=>new Element(t)},navigator:{},Radio:{supported:false,cancel(){}},addEventListener(){}});
c.window=c;
for(const f of ['phraseology.js','v0210/traffic-generator.js','v0210/basic-dialogue.js','v0211-dev2/sector-dialogue.js','v0211-dev2/callsign-matcher.js','lab/context/benchmark.js','lab/context/lab.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const pack=(samples,caseId,id)=>({caseId,id,pcm:Buffer.from(new Float32Array(4000).fill(samples).buffer).toString('base64')});
const wait=async(predicate)=>{for(let i=0;i<200;i++){if(predicate())return;await new Promise(r=>setTimeout(r,5));}throw Error('Timed out: '+$('status').textContent);};
(async()=>{
 assert.match($('status').textContent,/^$/); // setup completes without errors in mock DOM
 assert.equal($('case').value,'R01');assert.equal($('run').disabled,true);
 const data=JSON.stringify({version:'ASR-CONTEXT-1',sampleRate:16000,encoding:'float32-le-base64',clips:[pack(.1,'R01','clip-one'),pack(.2,'R02','clip-two')]});
 $('files').files=[{size:data.length,text:async()=>data}];await $('files').onchange();
 assert.match($('status').textContent,/Loaded 2 saved clips/);assert.equal($('run').disabled,false);
 $('saveAudio').click();const saved=JSON.parse(await savedBlob.text());assert.equal(saved.clips.length,2);assert.equal(saved.clips[0].pcm,JSON.parse(data).clips[0].pcm);
 // First execute Small quick (baseline+context) then full with both models.
 await $('quick').onclick();await wait(()=>$('status').textContent.startsWith('Benchmark complete'));
 assert.equal(loadCount,1);assert.equal(maxResident,1);assert.equal($('rows').children.length,4);assert.match($('summary').textContent,/1 \/ 1 \(2 paired\)/);
 $('export').click();let csv=await savedBlob.text();assert.match(csv,/wrong-valid/);assert.match(csv,/clip-one/);assert.match(csv,/North Shadow/);assert.match(csv,/prefixVerified/);
 await $('run').onclick();await wait(()=>$('status').textContent.startsWith('Benchmark complete'));assert.equal(loadCount,3);assert.equal(maxResident,1);assert.equal($('rows').children.length,24);
 // With unsupported prompting, no prompt job should be presented as a score.
 unsupported=true;const before=modeRequests.length;await $('quick').onclick();await wait(()=>$('status').textContent.startsWith('Benchmark complete'));
 assert.deepEqual(modeRequests.slice(before),['C00','C00','C00']);$('export').click();csv=await savedBlob.text();assert.match(csv,/unsupported/);assert.match(csv,/mock unsupported/);
 // Deleting a recording invalidates its replay results and leaves the other clip.
 $('case').value='R01';$('case').onchange();$('deleteClip').click();assert.match($('progressText').textContent,/1 \/ 24/);$('export').click();csv=await savedBlob.text();assert(!csv.includes('clip-one'));
 console.log('Workflow checks passed: recording import/export (identical PCM), quick/full run, one model resident, paired delta, wrong-valid, unsupported context, clip invalidation and CSV.');
})().catch(e=>{console.error(e);process.exitCode=1;});
