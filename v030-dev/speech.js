'use strict';
window.Radio=(()=>{
let ctx=null,busy=false,recognition=null,mode='vhf',speechRate=115,activeUtterance=null,finishActive=null;
function session(type){try{if(navigator.audioSession)navigator.audioSession.type=type;}catch{}}
const profiles={DLH123:{lang:'de-DE',rate:.91,pitch:.87},KLM456:{lang:'nl-NL',rate:.99,pitch:1.04},BAW789:{lang:'en-GB',rate:.94,pitch:.93}};
function init(){try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}}
function hiss(duration,volume){if(!ctx||ctx.state!=='running'||volume<=0)return;const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.min(1,i/100,(d.length-i)/100);
const src=ctx.createBufferSource(),hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),gain=ctx.createGain();src.buffer=b;hp.type='highpass';hp.frequency.value=300;lp.type='lowpass';lp.frequency.value=3000;gain.gain.value=volume;src.connect(hp).connect(lp).connect(gain).connect(ctx.destination);src.start();return src;}
function chooseVoice(p){const v=speechSynthesis.getVoices().filter(x=>/^en(?:-|$)/i.test(x.lang));return v.find(x=>x.lang.toLowerCase()===p.lang.toLowerCase())||v.find(x=>x.lang==='en-GB')||v[0]||null;}
function speak(text,aircraft,done=()=>{}){
 if(!text||!('speechSynthesis' in window)){done('Speech synthesis unavailable');return;}
 if(busy){done('Radio busy');return;}
 session('playback');init();busy=true;
 const p=profiles[aircraft?.id]||{lang:'en-GB',rate:.95,pitch:1};
 const u=new SpeechSynthesisUtterance(Phraseology.voice(text));activeUtterance=u;
 const v=chooseVoice(p);if(v)u.voice=v;u.lang=v?.lang||'en-GB';u.rate=p.rate*speechRate/100;u.pitch=p.pitch;u.volume=1;
 const volume=mode==='clean'?0:mode==='degraded'?.032:.014;
 let timer=null,watchdog=null,ended=false,started=false;
 const finish=(error=null)=>{if(ended)return;ended=true;clearTimeout(timer);clearTimeout(watchdog);if(started&&!error)hiss(.09,volume*2);activeUtterance=null;finishActive=null;busy=false;done(error);};
 finishActive=finish;
 u.onstart=()=>{started=true;clearTimeout(watchdog);watchdog=setTimeout(()=>{finish('Speech playback timed out');speechSynthesis.cancel();},Math.max(15000,text.length*180));hiss(.08,volume*2);if(volume&&Math.random()<.48)timer=setTimeout(()=>hiss(.12+Math.random()*.15,volume),700+Math.random()*1200);};
 u.onend=()=>finish();u.onerror=e=>finish('Speech error: '+(e.error||'unknown'));
 try{speechSynthesis.cancel();speechSynthesis.resume();watchdog=setTimeout(()=>{finish('Speech did not start — tap Replay readback');speechSynthesis.cancel();},6000);speechSynthesis.speak(u);}catch(e){finish(e.message);}
}
function listen({result,status,end,preview=()=>{},lang='en-GB',continuous=false,local=false,hints=[],quality=null}){
 if(busy||recognition)return false;session('auto');init();
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R){status('Speech recognition unavailable; use typed instructions.');return false;}
 const r=new R();recognition=r;r.lang=lang;r.continuous=continuous;r.interimResults=true;r.maxAlternatives=5;
 if(local){try{if(!('processLocally' in r)||!('phrases' in r)||!window.SpeechRecognitionPhrase)throw Error('ATC vocabulary mode unavailable in this browser');r.processLocally=true;if(quality&&'quality' in r)r.quality=quality;r.phrases=hints.map(h=>new window.SpeechRecognitionPhrase(h.phrase,h.boost));}catch(e){recognition=null;status(e.message);return false;}}
 let candidates=[],failed=false,unfinished=false;
 r.onstart=()=>status((local?'ATC vocabulary mode: ':'')+'Listening — transmit now; tap Finish when done');
 r.onaudiostart=()=>status('Microphone active — speak now');
 r.onspeechstart=()=>status('Speech detected — listening');
 r.onresult=e=>{
   let beam=[{transcript:'',confidence:null}],live=[];unfinished=false;
   for(let i=0;i<e.results.length;i++){
     const item=e.results[i];if(item[0])live.push(item[0].transcript);
     if(!item.isFinal){if(item[0]?.transcript.trim())unfinished=true;continue;}
     const next=[];
     for(const b of beam)for(let j=0;j<Math.min(item.length,5);j++){const alt=item[j];next.push({transcript:(b.transcript+' '+alt.transcript).trim(),confidence:alt.confidence});}
     beam=next.slice(0,12);
   }
   candidates=beam.filter(x=>x.transcript);
   preview(live.join(' '));
 };
 r.onerror=e=>{failed=true;status('Recognition: '+e.error+(local?' — try Standard mode if unavailable':''));};
 r.onend=()=>{recognition=null;if(!failed&&!unfinished&&candidates.length)result(candidates);else if(!failed&&unfinished){failed=true;status('Incomplete transcription — no clearance applied');}end({failed,hadFinal:candidates.length>0});};
 try{r.start();return true;}catch(e){recognition=null;status(e.message);return false;}
}
async function prepareLocal(lang,status){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R||!R.available||!R.install||!window.SpeechRecognitionPhrase){status('ATC vocabulary mode not supported by this browser.');return null;}
 const base={langs:[lang],processLocally:true},probe=new R(),hasQuality='quality' in probe;
 const tiers=hasQuality?['dictation','command','conversation',null]:[null];
 const checks=[];
 for(const quality of tiers){const options=quality?{...base,quality}:base;try{checks.push({quality,options,state:await R.available(options)});}catch(e){checks.push({quality,options,state:'error: '+e.message});}}
 const summary=checks.map(c=>(c.quality||'default')+': '+c.state).join('; ');
 const usable=checks.filter(c=>['available','downloadable','downloading'].includes(c.state));
 for(const c of usable){try{if(c.state!=='available'){status('Downloading '+(c.quality||'default')+' speech pack…');if(!await R.install(c.options))continue;if(await R.available(c.options)!=='available')continue;}
 const quality=c.quality||null;status('ATC mode ready ('+(quality||'default')+'). '+summary);return {quality};}catch(e){status('Language pack setup: '+e.message);}}
 status('No usable local '+lang+' pack. '+summary+'. Standard mode remains available.');return null;
}
return {init,speak,listen,prepareLocal,stop(){recognition?.stop();},cancel(){recognition?.abort();finishActive?.('Cancelled');window.speechSynthesis?.cancel();},get busy(){return busy},get listening(){return !!recognition},setMode(m){mode=m;},get speechRate(){return speechRate},setSpeechRate(percent){const n=Number(percent);if(Number.isFinite(n))speechRate=Math.min(150,Math.max(80,Math.round(n/5)*5));return speechRate;},supported:!!(window.SpeechRecognition||window.webkitSpeechRecognition)};
})();