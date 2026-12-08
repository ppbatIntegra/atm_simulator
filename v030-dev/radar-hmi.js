'use strict';
window.RadarHMI=(()=>{
 const defaults={vector:1,history:5,routes:true,fixes:true,sectors:true,frequencies:true};
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const colour=a=>a.warning?'#ff986c':a.background?'#637e8c':a.radio==='transferred'?(a.released===false?'#e8c279':'#89979e'):a.radio==='transferring'?'#e8c279':a.identified&&(!a.manualPending)?'#87e8ae':a.radio==='contacted'?'#76c5f5':'#e6e9eb';
 function prefs(input){const p={...defaults};if(!input||typeof input!=='object')return p;if([0,1,2,3,5,10].includes(input.vector))p.vector=input.vector;if([0,3,5,8].includes(input.history))p.history=input.history;for(const k of ['routes','fixes','sectors','frequencies'])if(typeof input[k]==='boolean')p[k]=input[k];return p;}
 function camera(bounds,width,height,zoom=1,center=bounds.map(v=>v/2)){
  const scale=Math.min(width/bounds[0],height/bounds[1])*zoom;
  return {scale,project:([x,y])=>[width/2+(x-center[0])*scale,height/2+(y-center[1])*scale],unproject:([x,y])=>[center[0]+(x-width/2)/scale,center[1]+(y-height/2)/scale]};
 }
 function zoomAt(bounds,width,height,z,center,p,factor){const old=camera(bounds,width,height,z,center),world=old.unproject(p),zoom=clamp(z*factor,.65,8),newScale=camera(bounds,width,height,zoom,center).scale;return {zoom,center:[world[0]-(p[0]-width/2)/newScale,world[1]-(p[1]-height/2)/newScale]};}
 function measure(a,b){const dx=b[0]-a[0],dy=b[1]-a[1];return {nm:Math.hypot(dx,dy),bearing:(Math.atan2(dx,-dy)*180/Math.PI+360)%360};}
 const heading=n=>String(Math.round(n)%360||360).padStart(3,'0');
 const speedLabel=a=>'I'+Math.round(a.ias);
 function create(sim,svg,ui){
  const bounds=sim.config.bounds,ns='http://www.w3.org/2000/svg',storageKey='atm-sandbox-hmi-v029';
  let p;try{p=prefs(JSON.parse(localStorage.getItem(storageKey)));}catch{p=prefs(null);}
  let zoom=1,center=bounds.map(v=>v/2),width=800,height=520,selected=null,offsets=new Map(),mode=false,ends=[],drag=null,rendering=false,menuId=null;
  const $=id=>document.getElementById(id);
  const scope=ui.scope,menu=$('aircraftMenu');
  // Radar interactions deliberately move focus away from stale form controls.
  const focusRadar=()=>{try{svg.focus({preventScroll:true});}catch{svg.focus?.();}};
  const active=()=>sim.aircraft.filter(a=>!a.out);
  const aircraft=id=>active().find(a=>a.id===id);
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(p));}catch{}};
  function el(tag,attrs={},text,parent=svg){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!=null)n.textContent=text;parent.append(n);return n;}
  function cam(){return camera(bounds,width,height,zoom,center);}
  const pos=e=>{const r=svg.getBoundingClientRect();return [(e.clientX-r.left)*width/Math.max(1,r.width),(e.clientY-r.top)*height/Math.max(1,r.height)];};
  const text=(x,y,t,fill='#91aeb5',size=11,parent=svg,extra={})=>el('text',{x,y,fill,'font-size':size,'font-family':'ui-monospace, SFMono-Regular, Menlo, monospace','pointer-events':'none',...extra},t,parent);
  function line(a,b,stroke,extra={},parent=svg){return el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke,'stroke-width':1,...extra},null,parent);}
  const point=k=>typeof k==='string'?sim.fixes[k]:k;
  function poly(points,stroke,extra={},parent=svg){if(points.length>1)el('polyline',{points:points.map(v=>v.join(',')).join(' '),fill:'none',stroke,'stroke-width':1,...extra},null,parent);}
  function plan(a){return [ [a.x,a.y],...a.remaining.map(point).filter(Boolean) ];}
  function cleared(a){if(a.nav==='direct'&&a.fix){const q=sim.fixes[a.fix],i=a.remaining.indexOf(a.fix);return [[a.x,a.y],q,...(i>=0?a.remaining.slice(i+1).map(point):[])];}if(a.nav==='heading'){const r=a.th*Math.PI/180;return [[a.x,a.y],[a.x+Math.sin(r)*60,a.y-Math.cos(r)*60]];}return plan(a);}
  function endpoint(e){if(!e)return null;if(e.id){const a=aircraft(e.id);return a?[a.x,a.y]:null;}return e.world;}
  function sync(){
   $('viewZoom').textContent=Math.round(zoom*100)+'%';
   $('vectorTime').value=String(p.vector);$('historyCount').value=String(p.history);
   for(const k of ['routes','fixes','sectors','frequencies'])$('layer-'+k).checked=p[k];
   $('measureMode').setAttribute('aria-pressed',String(mode));$('measureMode').textContent=mode?'Measure: on':'Measure';
   $('measureHint').textContent=mode?(ends.length===0?'Pick first point or aircraft · drag labels freely':ends.length===1?'Pick second point or aircraft · drag labels freely':'Click for new measurement · drag labels freely'):'';
  }
  function draw(){
   if(rendering)return;rendering=true;
   try{
    const r=svg.getBoundingClientRect();width=Math.max(1,r.width||800);height=Math.max(1,r.height||520);svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.replaceChildren();
    const C=cam(),P=C.project;
    // World geometry uses projected coordinates; symbols and labels remain fixed screen size.
    el('rect',{x:0,y:0,width,height,fill:'#08191f','data-background':'1'});
    const [W,H]=bounds;
    for(let x=0;x<=W;x+=10)line(P([x,0]),P([x,H]),'#20353d',{'stroke-width':.5,'pointer-events':'none'});
    for(let y=0;y<=H;y+=10)line(P([0,y]),P([W,y]),'#20353d',{'stroke-width':.5,'pointer-events':'none'});
    for(const sec of sim.config.sectors){
     const isCentral=sec.id===sim.central.id;
     if(p.sectors)el('polygon',{points:sec.polygon.map(P).map(v=>v.join(',')).join(' '),fill:isCentral?'#12333f':'none','fill-opacity':.55,stroke:isCentral?'#9bbdcc':'#506b78','stroke-width':isCentral?1.5:1,'stroke-dasharray':isCentral?'none':'6 5','pointer-events':'none'});
     const [x,y]=P(sec.label);
     if(p.sectors)text(x,y,sec.id,'#8ba4b0',isCentral?13:11,svg,{'text-anchor':'middle'});
     if(p.frequencies)text(x,y+(p.sectors?14:0),sec.frequency,'#8ba4b0',11,svg,{'text-anchor':'middle'});
    }
    if(p.routes)for(const [id,route] of Object.entries(sim.config.routes))if(!id.startsWith('BG_'))poly(route.map(point).filter(Boolean).map(P),'#49636e',{'stroke-dasharray':'5 5','pointer-events':'none'});
    if(p.fixes)for(const [name,q] of Object.entries(sim.fixes)){const [x,y]=P(q);el('path',{d:'M'+x+' '+(y-5)+'l-5 10h10z',stroke:'#7899a1',fill:'none','stroke-width':1,'pointer-events':'none'});text(x+7,y-5,name,'#91aeb5',10);}
    if(selected&&!aircraft(selected))selected=null;if(menuId&&!aircraft(menuId))closeMenu();else if(menuId){const a=aircraft(menuId);$('menuAssume').disabled=!sim.canAssume(a);$('menuRelease').disabled=!sim.canRelease(a);}
    ui.onSelect?.(selected);
    const sel=aircraft(selected),displaySel=sel?(ui.displayAircraft?.(sel)||sel):null;
    if(displaySel){poly(plan(displaySel).map(P),'#86cce9',{'stroke-width':1.4,'stroke-dasharray':'7 5','pointer-events':'none'});if(displaySel.nav!=='route')poly(cleared(displaySel).map(P),'#e2d59a',{'stroke-width':1.4,'pointer-events':'none'});}
    const bad=new Set(sim.conflicts().flat());
    for(const a of active().sort((a,b)=>Number(a.id===selected)-Number(b.id===selected))){
     const [x,y]=P([a.x,a.y]),c=bad.has(a.id)?'#ff986c':colour({...a,manualPending:sim.manualControl&&!sim.assumed(a)}),r=a.h*Math.PI/180;
     if(p.history)for(const q of a.trail.slice(-p.history)){const [tx,ty]=P(q);el('circle',{cx:tx,cy:ty,r:1.6,fill:c,opacity:.48,'pointer-events':'none'});}
     if(p.vector){const d=a.gs*p.vector/60;line([x,y],P([a.x+Math.sin(r)*d,a.y-Math.cos(r)*d]),c,{'stroke-width':2.4,'stroke-linecap':'round','pointer-events':'none'});}
     if(a.id===selected)el('circle',{cx:x,cy:y,r:10,stroke:'#e8f4ff',fill:'none','stroke-width':1.3,'pointer-events':'none'});
     el('path',{d:'M'+x+' '+(y-4)+'l4 4 -4 4 -4 -4z',fill:c,'pointer-events':'none'});
     el('circle',{cx:x,cy:y,r:10,fill:'transparent','data-aircraft':a.id,'data-part':'symbol',cursor:'pointer'});
     const off=offsets.get(a.id)||[x>width-145?-128:15,y<48?18:-18];
     const display=ui.displayAircraft?.(a)||a;
     const tx=x+off[0],ty=y+off[1],e=sim.nextExit(display),sector=a.radio==='transferred'?a.transferTo:a.entered&&a.sector!==sim.central.id?a.sector:e?.sector;
     const exit=[...display.remaining].reverse().find(k=>typeof k==='string')||[...sim.config.routes[a.route]].reverse().find(k=>typeof k==='string')||'—';
     const trend=display.tfl>Math.round(a.fl)?'↑':display.tfl<Math.round(a.fl)?'↓':'=';
     const entry=!a.entered&&!a.background&&sim.settings?sim.config.routes[a.route][0]+' > ':'';
     const lines=[a.id+' '+a.type,Math.round(a.fl)+' '+trend+' '+display.tfl+'  '+speedLabel(a)+(ui.showAssignedSpeed?.()&&!a.background?' S'+Math.round(display.tias):''),(a.background?'EXT / '+(a.sector||'—'):entry+exit+' / '+(sector||'—'))+(a.radio==='transferred'?(a.released?' XFR':' REL?'):a.radio==='transferring'?' XFR?':sim.manualControl&&sim.canAssume(a)?' ASM?':'')];
     const editable=ui.canEditData?.(a),listLabel=ui.listLabels?.()&&!a.background;if(listLabel)lines.push('NAV '+(display.nav==='direct'?'DCT '+display.fix:display.nav==='heading'?heading(display.th):'ROUTE'));const labelW=Math.max(...lines.map(v=>v.length))*6.6+10;
     line([x,y],[tx+(off[0]<0?labelW-5:0),ty],c,{'stroke-width':.8,'pointer-events':'none'});
     const g=el('g',{'data-aircraft':a.id,'data-part':'label',cursor:'move'});
     el('rect',{x:tx-4,y:ty-12,width:labelW,height:listLabel?55:42,rx:2,fill:'#08191f','fill-opacity':.78,stroke:a.id===selected?'#9bbdcc':'none','stroke-width':.8},null,g);
     lines.forEach((v,i)=>text(tx,ty+i*13,v,c,11,g));
     if(editable){const hit=(field,x0,y0,w)=>el('rect',{x:x0,y:y0,width:w,height:13,fill:'transparent','data-field':field,cursor:'pointer'},null,g);const prefix=String(Math.round(a.fl))+' '+trend+' ';hit('cfl',tx+prefix.length*6.6,ty+1,24);const beforeSpeed=prefix+display.tfl+'  '+speedLabel(a)+' ';hit('ias',tx+beforeSpeed.length*6.6,ty+1,32);hit('nav',tx,ty+27,labelW-5);}
    }
    if(ends.some(e=>!endpoint(e))){ends=[];sync();}
    for(const e of ends){const [x,y]=P(endpoint(e));el('circle',{cx:x,cy:y,r:6,fill:'none',stroke:'#f5d477','stroke-width':1.5,'pointer-events':'none'});}
    if(ends.length===2){const a=endpoint(ends[0]),b=endpoint(ends[1]),m=measure(a,b),pa=P(a),pb=P(b);line(pa,pb,'#f5d477',{'stroke-width':1.5,'stroke-dasharray':'4 3','pointer-events':'none'});const x=(pa[0]+pb[0])/2,y=(pa[1]+pb[1])/2;el('rect',{x:x-69,y:y-21,width:138,height:18,rx:2,fill:'#08191f','pointer-events':'none'});text(x,y-8,m.nm.toFixed(1)+' NM / '+(m.nm<.001?'—':heading(m.bearing)+'°'),'#f5d477',12,svg,{'text-anchor':'middle'});$('measurement').textContent=m.nm.toFixed(1)+' NM · '+(m.nm<.001?'—':heading(m.bearing)+'° true');}else $('measurement').textContent='';
    if(sel){const e=sim.nextExit(displaySel);$('selectedInfo').textContent=sel.id+' '+sel.type+' · FL'+Math.round(sel.fl)+' → '+displaySel.tfl+' · HDG '+heading(sel.h)+' · IAS '+Math.round(sel.ias)+' kt'+(ui.showAssignedSpeed?.()&&!sel.background?' · Assigned IAS '+Math.round(displaySel.tias)+' kt':'')+' · '+(displaySel.nav==='route'?'ROUTE':displaySel.nav==='direct'?'DIRECT '+displaySel.fix:'VECTOR '+heading(displaySel.th))+' · '+(sel.background?'EXTERNAL / '+(sel.sector||'—'):e?.sector||sel.transferTo||'—')+(e?' '+Math.round(e.distance)+' NM':'');}else $('selectedInfo').textContent='Select an aircraft to show its remaining route.';
    // Fixed screen scale bar and north indicator.
    const nm=[10,5,2,1].find(n=>n*C.scale<=Math.min(140,width-45))||1,d=nm*C.scale;line([15,height-18],[15+d,height-18],'#9bbdcc',{'stroke-width':1.5,'pointer-events':'none'});line([15,height-22],[15,height-14],'#9bbdcc');line([15+d,height-22],[15+d,height-14],'#9bbdcc');text(15,height-26,nm+' NM','#9bbdcc',10);text(width-27,19,'N ↑','#9bbdcc',12);
   }finally{rendering=false;}
  }
  function pick(id){selected=aircraft(id)?id:null;draw();}
  function zoomBy(factor,at=[width/2,height/2]){const r=zoomAt(bounds,width,height,zoom,center,at,factor);zoom=r.zoom;center=r.center;sync();draw();}
  function resetView(){zoom=1;center=bounds.map(v=>v/2);sync();draw();}
  function resetExercise(){closeMenu();selected=null;offsets.clear();ends=[];mode=false;drag=null;sync();draw();}
  function finish(e,cancel=false){if(!drag||drag.pointer!==e.pointerId)return;const d=drag;drag=null;try{if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);}catch{}if(!cancel&&!d.moved){if(mode){if(ends.length>=2)ends=[];ends.push(d.id?{id:d.id}:{world:cam().unproject(pos(e))});sync();}else{selected=d.id||null;if(d.field&&d.id&&ui.canEditData?.(aircraft(d.id))){openMenu(e,d.id,d.field);return;}}}draw();}
  svg.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;closeMenu();e.preventDefault();focusRadar();const node=e.target.closest?.('[data-aircraft]'),id=node?.getAttribute('data-aircraft'),part=node?.getAttribute('data-part'),field=e.target.closest?.('[data-field]')?.getAttribute('data-field'),q=pos(e),a=aircraft(id);
   drag={pointer:e.pointerId,id:a?id:null,part,field,from:q,center:[...center],moved:false,off:a?(offsets.get(id)||[cam().project([a.x,a.y])[0]>width-145?-128:15,cam().project([a.x,a.y])[1]<48?18:-18]):null};
   svg.setPointerCapture(e.pointerId);});
  svg.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;const q=pos(e),dx=q[0]-drag.from[0],dy=q[1]-drag.from[1];if(!drag.moved&&Math.hypot(dx,dy)<4)return;drag.moved=true;
   // Label movement is independent of measurement. A drag must not add or replace an endpoint.
   if(drag.id&&drag.part==='label'){offsets.set(drag.id,[drag.off[0]+dx,drag.off[1]+dy]);if(!mode)selected=drag.id;}else if(mode)return;else if(!drag.id){const sc=cam().scale;center=[drag.center[0]-dx/sc,drag.center[1]-dy/sc];}draw();});
  svg.addEventListener('pointerup',e=>finish(e));svg.addEventListener('pointercancel',e=>finish(e,true));svg.addEventListener('lostpointercapture',e=>finish(e,true));
  svg.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1),-300,300)*.002),pos(e));},{passive:false});
  function closeMenu(){if(menuId&&menu.contains?.(document.activeElement))document.activeElement?.blur?.();menuId=null;menu.hidden=true;ui.onCloseMenu?.();}
  function openMenu(e,id,field){const a=aircraft(id);if(!a||a.background||(!sim.manualControl&&!ui.canEditData?.(a)))return;e?.preventDefault?.();focusRadar();selected=id;menuId=id;$('menuCallsign').textContent=id;const assume=sim.canAssume(a),release=sim.canRelease(a);$('menuAssume').disabled=!assume;$('menuRelease').disabled=!release;$('menuAssume').hidden=!sim.manualControl;$('menuRelease').hidden=!sim.manualControl;$('menuHint').textContent=assume?'Establish identification separately by radio.':release?'Frequency readback completed; release electronically.':ui.canEditData?.(a)?'Record flight data; entries do not issue clearances.':'No electronic action available in this state.';menu.hidden=false;ui.onOpenMenu?.(a,field);const rect=scope.getBoundingClientRect();menu.style.left=Math.max(4,Math.min((e?.clientX??rect.right)-rect.left,rect.width-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min((e?.clientY??rect.top+60)-rect.top,rect.height-menu.offsetHeight-4))+'px';draw();}
  svg.addEventListener('contextmenu',e=>{const node=e.target.closest?.('[data-aircraft]'),a=aircraft(node?.getAttribute('data-aircraft'));if(node&&(sim.manualControl||ui.canEditData?.(a)))openMenu(e,a?.id);});
  document.addEventListener('pointerdown',e=>{if(menuId&&!e.target.closest?.('#aircraftMenu'))closeMenu();});
  function menuAction(action){const a=aircraft(menuId);closeMenu();if(a)ui.onControl?.(action,a);focusRadar();draw();}
  $('menuAssume').onclick=()=>menuAction('assume');$('menuRelease').onclick=()=>menuAction('release');$('menuClose').onclick=()=>{closeMenu();focusRadar();};
  $('zoomIn').onclick=()=>zoomBy(1.25);$('zoomOut').onclick=()=>zoomBy(.8);$('resetView').onclick=resetView;$('resetLabels').onclick=()=>{offsets.clear();draw();};
  $('vectorTime').onchange=e=>{p=prefs({...p,vector:Number(e.target.value)});save();sync();draw();};
  $('historyCount').onchange=e=>{p=prefs({...p,history:Number(e.target.value)});save();sync();draw();};
  for(const k of ['routes','fixes','sectors','frequencies'])$('layer-'+k).onchange=e=>{p[k]=e.target.checked;save();draw();};
  $('measureMode').onclick=()=>{mode=!mode;if(!mode)ends=[];focusRadar();sync();draw();};$('clearMeasure').onclick=()=>{ends=[];mode=false;focusRadar();sync();draw();};
  const workstation=$('workstation');
  const expandTarget=()=>ui.expandWorkstation?.()?workstation:scope;
  const expanded=()=>[scope,workstation].find(n=>n&&(document.fullscreenElement===n||n.classList.contains('radar-expanded')));
  function focusState(){const on=!!expanded(),whole=expandTarget()===workstation;$('fullscreenRadar').textContent=on?'Exit expanded':'Expand radar';$('fullscreenRadar').title=on?'Return to normal view':whole?'Expand radar and traffic data together':'Expand radar only';$('fullscreenRadar').setAttribute('aria-pressed',String(on));requestAnimationFrame(draw);}
  $('fullscreenRadar').onclick=async()=>{const current=expanded();if(current){if(document.fullscreenElement===current){await document.exitFullscreen();return;}current.classList.remove('radar-expanded');focusState();return;}const target=expandTarget();try{if(!target.requestFullscreen)throw Error('Fullscreen unavailable');await target.requestFullscreen();}catch{target.classList.add('radar-expanded');focusState();}};
  document.addEventListener('fullscreenchange',focusState);window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(menuId){closeMenu();focusRadar();return;}const current=expanded();if(current){if(current.classList.contains('radar-expanded')){current.classList.remove('radar-expanded');focusState();}return;}if(mode){mode=false;ends=[];sync();draw();}}});
  if(window.ResizeObserver)new ResizeObserver(()=>draw()).observe(svg);else window.addEventListener('resize',draw);
  sync();draw();focusState();return {draw,pick,resetExercise,resetView,closeMenu,openMenu,focusState,get selected(){return selected;}};
 }
 return {create,prefs,camera,zoomAt,measure,colour,speedLabel};
})();