'use strict';
window.Radio=(()=>{
let ctx=null,busy=false,recognition=null,noise=null,mode='vhf';
const profiles={DLH123:{lang:'de-DE',rate:.91,pitch:.87},KLM456:{lang:'nl-NL',rate:.99,pitch:1.04},BAW789:{lang:'en-GB',rate:.94,pitch:.93}};
function init(){try{ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}}
function hiss(duration,volume){if(!ctx||ctx.state!=='running'||volume<=0)return;const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.min(1,i/100,(d.length-i)/100);
const src=ctx.createBufferSource(),hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),gain=ctx.createGain();src.buffer=b;hp.type='highpass';hp.frequency.value=300;lp.type='lowpass';lp.frequency.value=3000;gain.gain.value=volume;src.connect(hp).connect(lp).connect(gain).connect(ctx.destination);src.start();return src;}
function chooseVoice(p){const v=speechSynthesis.getVoices();return v.find(x=>x.lang.toLowerCase()===p.lang.toLowerCase())||v.find(x=>x.lang==='en-GB')||v.find(x=>x.lang.startsWith('en'))||null;}
function speak(text,aircraft,done=()=>{}){if(!text||!('speechSynthesis' in window)){done();return;}init();busy=true;const p=profiles[aircraft?.id]||{lang:'en-GB',rate:.95,pitch:1};const u=new SpeechSynthesisUtterance(Phraseology.voice(text));const v=chooseVoice(p);if(v)u.voice=v;u.lang=v?.lang||'en-GB';u.rate=p.rate;u.pitch=p.pitch;
const volume=mode==='clean'?0:mode==='degraded'?.032:.014;
let timer=null,ended=false;const finish=()=>{if(ended)return;ended=true;clearTimeout(timer);hiss(.09,volume*2);busy=false;done();};
u.onstart=()=>{hiss(.08,volume*2);if(volume&&Math.random()<.48)timer=setTimeout(()=>hiss(.12+Math.random()*.15,volume),700+Math.random()*1200);};
u.onend=finish;u.onerror=finish;speechSynthesis.speak(u);}
function listen({result,status,end}){if(busy||recognition)return false;init();const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){status('Speech recognition unavailable; use typed instructions.');return false;}const r=new R();recognition=r;r.lang='en-GB';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;r.onstart=()=>status('Listening — transmit now');r.onresult=e=>result(e.results[0][0].transcript);r.onerror=e=>status('Microphone: '+e.error);r.onend=()=>{recognition=null;end();};try{r.start();return true;}catch(e){recognition=null;status(e.message);return false;}}
return {init,speak,listen,stop(){recognition?.stop();},cancel(){recognition?.abort();window.speechSynthesis?.cancel();},get busy(){return busy},get listening(){return !!recognition},setMode(m){mode=m;},supported:!!(window.SpeechRecognition||window.webkitSpeechRecognition)};
})();