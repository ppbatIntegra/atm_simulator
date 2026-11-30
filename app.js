'use strict';
(()=>{const $=id=>document.getElementById(id), radar=$('radar'), status=$('status'),ptt=$('ptt'),run=$('run');let running=false,last=performance.now(),pending=null,generation=0,lastRead=null;const ns='http://www.w3.org/2000/svg';
function el(tag,attrs={},str){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(str!=null)n.textContent=str;radar.append(n);return n;}
function draw(){radar.replaceChildren();for(let x=0;x<=200;x+=10)el('line',{x1:x,x2:x,y1:0,y2:130,stroke:'#20353d','stroke-width':.22});for(let y=0;y<=130;y+=10)el('line',{x1:0,x2:200,y1:y,y2:y,stroke:'#20353d','stroke-width':.22});
for(const [name,[x,y]] of Object.entries(Sim.fixes)){el('path',{d:'M'+x+' '+(y-1.6)+'l-1.6 3.2h3.2z',stroke:'#7899a1',fill:'none','stroke-width':.35});el('text',{x:x+2,y:y-1,fill:'#91aeb5','font-size':2.8,'font-family':'monospace'},name);}
const conflict=Sim.conflicts(),bad=new Set(conflict.flat());$('alert').textContent=conflict.length?'LOSS OF SEPARATION: '+conflict.map(p=>p.join('/')).join(', '):'';
for(const a of Sim.aircraft){if(a.out)continue;const c=bad.has(a.id)?'#ff986c':'#87e8ae',r=a.h*Math.PI/180;for(const [x,y] of a.trail)el('circle',{cx:x,cy:y,r:.45,fill:c,opacity:.45});el('line',{x1:a.x,y1:a.y,x2:a.x+Math.sin(r)*a.gs/60,y2:a.y-Math.cos(r)*a.gs/60,stroke:c,'stroke-width':.45});el('path',{d:'M'+a.x+' '+(a.y-1.2)+'l1.2 1.2 -1.2 1.2 -1.2 -1.2z',fill:c});const tx=a.x>150?a.x-33:a.x+4,ty=a.y<10?a.y+8:a.y-4;el('line',{x1:a.x,y1:a.y,x2:tx,y2:ty,stroke:c,'stroke-width':.25});for(const [i,t] of [a.id+' '+a.type,Math.round(a.fl)+' '+(a.tfl>Math.round(a.fl)?'↑':a.tfl<Math.round(a.fl)?'↓':'=')+' '+a.tfl+' '+Math.round(a.ias)].entries())el('text',{x:tx,y:ty+i*3.4,fill:c,'font-family':'monospace','font-size':3},t);}
$('clock').textContent=new Date(Math.floor(Sim.time)*1000).toISOString().slice(11,19);const traffic=$('traffic');traffic.replaceChildren();for(const a of Sim.aircraft){const d=document.createElement('div');d.className='traffic-row';const b=document.createElement('strong');b.textContent=a.id+' ';d.append(b, a.out?'OUT OF SECTOR': 'FL'+Math.round(a.fl)+' → '+a.tfl+' · HDG '+String(Math.round(a.h)%360||360).padStart(3,'0')+' · IAS '+Math.round(a.ias));traffic.append(d);}}
function log(who,msg,kind=''){const d=document.createElement('div');d.className='entry '+kind;const b=document.createElement('b');b.textContent=who+': ';d.append(b,msg);$('log').append(d);$('log').scrollTop=$('log').scrollHeight;}
function controls(){$('radioCheck').disabled=Radio.busy||Radio.listening;$('replay').disabled=!lastRead||Radio.busy||Radio.listening;ptt.disabled=Radio.busy||!Radio.supported;ptt.setAttribute('aria-pressed',String(Radio.listening));ptt.textContent=Radio.listening?'■ Finish transmission':Radio.busy?'RX · Pilot transmitting':'● Transmit';$('clearance').disabled=Radio.busy||Radio.listening;$('command').querySelector('button').disabled=Radio.busy||Radio.listening;}
function playReadback(text,aircraft){status.textContent='Pilot readback';const g=generation;Radio.speak(text,aircraft,error=>{if(g===generation){status.textContent=error||'Frequency clear';if(error)log('AUDIO',error,'error');controls();}});controls();}
function command(t){if(!t.trim())return;log('ATC',t);const r=Phraseology.interpret(t,Sim.aircraft,Sim.fixes);if(r.ok)Sim.apply(r);else log('SYSTEM',r.error,'error');if(r.read){log(r.aircraft?.id||'PILOT',r.read,'pilot');lastRead={text:r.read,aircraft:r.aircraft};playReadback(r.read,r.aircraft);}else status.textContent='No readback — check callsign';controls();draw();}
$('radioCheck').onclick=()=>{Radio.init();playReadback('Lufthansa one two three, readability five.',Sim.aircraft[0]);};
$('replay').onclick=()=>{if(lastRead){Radio.init();playReadback(lastRead.text,lastRead.aircraft);}};
function handleVoice(candidates){
 const top=candidates[0].transcript;
 $('heard').textContent=top;
 log('HEARD',top);
 const primary=Phraseology.interpret(top,Sim.aircraft,Sim.fixes);
 if(primary.ok){command(top);return;}
 const alternatives=candidates.slice(1).map(c=>({text:c.transcript,parsed:Phraseology.interpret(c.transcript,Sim.aircraft,Sim.fixes)})).filter(c=>c.parsed.ok);
 const unique=new Map(alternatives.map(c=>[c.parsed.aircraft.id+'|'+JSON.stringify(c.parsed.ops)+'|'+c.parsed.read,c.text]));
 if(unique.size===1){const proposal=unique.values().next().value;$('clearance').value=proposal;log('REVIEW','Possible interpretation: '+proposal,'error');status.textContent='Review suggested clearance and tap Send, or transmit again.';}
 else{$('clearance').value=top;log('SYSTEM',primary.error+(unique.size>1?' — multiple possible clearances':''),'error');status.textContent='Review transcript or transmit again. No clearance applied.';}
}
ptt.onclick=()=>{
 if(Radio.listening){status.textContent='Finishing transmission…';Radio.stop();return;}
 pending=null;$('heard').textContent='';const g=generation;
 const mobile=/iPhone|iPad|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 Radio.listen({lang:$('recognitionLang').value,continuous:!mobile,result:c=>{if(g===generation)pending=c;},preview:t=>{if(g===generation)$('heard').textContent=t;},status:t=>{if(g===generation)status.textContent=t;},end:info=>{if(g!==generation)return;controls();if(pending){const c=pending;pending=null;handleVoice(c);}else if(!info.failed){status.textContent='No final speech recognised — try again after microphone is active';log('RECOGNITION','No final transcript received','error');}else log('RECOGNITION',status.textContent,'error');}});controls();
};
$('command').onsubmit=e=>{e.preventDefault();if(Radio.busy||Radio.listening)return;Radio.init();const t=$('clearance').value;$('clearance').value='';command(t);};run.onclick=()=>{Radio.init();running=!running;run.textContent=running?'Pause':'Start';};$('reset').onclick=()=>{generation++;pending=null;lastRead=null;$('heard').textContent='';Radio.cancel();running=false;Sim.reset();run.textContent='Start';$('log').replaceChildren();status.textContent='Exercise reset';controls();draw();};$('audio').onchange=e=>Radio.setMode(e.target.value);$('clearLog').onclick=()=>$('log').replaceChildren();
function tick(now){const dt=Math.min(.25,(now-last)/1000);last=now;if(running){Sim.step(dt*Number($('rate').value));draw();}requestAnimationFrame(tick);}draw();controls();if(!Radio.supported)status.textContent='Speech recognition unavailable — use typed instructions.';requestAnimationFrame(tick);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline cache unavailable',e));
})();