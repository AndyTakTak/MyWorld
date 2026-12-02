// North is +Z. Map coordinates are absolute world metres, never floating-origin render coordinates.
export function project(x,z,v){return {x:v.w/2+(x-v.x)/v.scale,y:v.h/2-(z-v.z)/v.scale};}
export function unproject(x,y,v){return {x:v.x+(x-v.w/2)*v.scale,z:v.z-(y-v.h/2)*v.scale};}
export function zoomAt(v,x,y,scale){const p=unproject(x,y,v);return {...v,scale,x:p.x-(x-v.w/2)*scale,z:p.z+(y-v.h/2)*scale};}
export function createWorldMap({world,sites,player,car,fly,economy,isFlying,minZ,onClose,roads,trainAt}){
 const panel=document.getElementById('mapPanel'),canvas=document.getElementById('mapCanvas'),ctx=canvas.getContext('2d');
 const info=document.getElementById('mapInfo');
 const {terrain,track}=world;
 let v={x:player.x,z:player.z,scale:3,w:800,h:500},open=false,queued=false,drag=null;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function bound(){v.z=clamp(v.z,minZ,Math.max(minZ,player.z,fly.z,...sites.map(s=>s.z))+8000);const cx=track.X(v.z);v.x=clamp(v.x,cx-3500,cx+3500);}
 function resize(){const r=canvas.getBoundingClientRect();v.w=Math.max(1,r.width);v.h=Math.max(1,r.height);const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(v.w*dpr);canvas.height=Math.round(v.h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
 function draw(){
  if(!open)return;
  resize();bound();
  const {w,h,scale}=v;
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#c9c3aa';ctx.fillRect(0,0,w,h);
  // Coarse terrain sampling directly from the deterministic generator, not the live render mesh.
  const cell=Math.max(12,Math.ceil(Math.max(w,h)/54));
  for(let py=0;py<h;py+=cell)for(let px=0;px<w;px+=cell){
    const p=unproject(px+cell/2,py+cell/2,v);
    if(p.z<minZ||Math.abs(p.x-track.X(p.z))>2600){ctx.fillStyle='#b9b6aa';}
    else{
      const elev=terrain.height(p.x,p.z,false),water=terrain.waterLevelAt(p.x,p.z);
      const rel=elev-track.Y(p.z);
      if(water!==null&&elev<water+.3)ctx.fillStyle='#729ca6';
      else if(rel>100)ctx.fillStyle='#a5a18e';
      else if(rel>45)ctx.fillStyle='#aeb095';
      else if(rel>14)ctx.fillStyle='#99a484';
      else if(rel< -8)ctx.fillStyle='#c1c49b';
      else ctx.fillStyle='#b7bf96';
    }
    ctx.fillRect(px,py,cell+.5,cell+.5);
  }
  const grid=scale<=1?100:scale<=3?250:scale<=7?500:1000;
  const tl=unproject(0,0,v),br=unproject(w,h,v);
  ctx.strokeStyle='#59654b26';ctx.lineWidth=1;ctx.beginPath();
  for(let x=Math.ceil(tl.x/grid)*grid;x<=br.x;x+=grid){const p=project(x,0,v);ctx.moveTo(p.x,0);ctx.lineTo(p.x,h);}
  for(let z=Math.ceil(br.z/grid)*grid;z<=tl.z;z+=grid){const p=project(0,z,v);ctx.moveTo(0,p.y);ctx.lineTo(w,p.y);}
  ctx.stroke();
  function path(fn,from,to,color,width){
    if(to<from)return;const n=Math.max(1,Math.ceil((to-from)/Math.max(4,scale*3)));ctx.beginPath();
    for(let i=0;i<=n;i++){const q=fn(from+(to-from)*i/n),p=project(q.x,q.z,v);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  }
  const lo=Math.max(minZ,br.z),hi=tl.z;
  for(let lane=0;lane<2;lane++){const fn=z=>({x:roads.roadX(lane,z),z});path(fn,lo,hi,'#645a49',5);path(fn,lo,hi,'#e7d4a0',3);}
  for(const i of roads.branches(lo,hi)){const z=roads.branchZ(i);path(x=>({x,z}),roads.roadX(0,z),roads.roadX(1,z),'#645a49',5);path(x=>({x,z}),roads.roadX(0,z),roads.roadX(1,z),'#e7d4a0',3);}
  ctx.setLineDash([6,4]);path(z=>({x:track.X(z),z}),lo,hi,'#53505a',2);
  const dest=economy.job?sites[economy.job.to]:null;
  if(dest){const a=Math.max(lo,Math.min(player.z,dest.z)),b=Math.min(hi,Math.max(player.z,dest.z));path(z=>({x:roads.roadX(0,z),z}),a,b,'#d28129',4);}
  ctx.setLineDash([]);
  function label(p,t,color,offset=12){ctx.font='600 13px system-ui';ctx.lineWidth=4;ctx.strokeStyle='#eee6d0';ctx.strokeText(t,p.x+offset,p.y-7);ctx.fillStyle=color;ctx.fillText(t,p.x+offset,p.y-7);}
  function dot(x,z,color,t,r=6){const p=project(x,z,v);if(p.x<0||p.x>w||p.y<0||p.y>h)return;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#f8efd9';ctx.lineWidth=2;ctx.stroke();if(t)label(p,t,color);}
  for(const s of sites)dot(s.x,s.z,s===dest?'#b16d18':'#68543b',s.name+(s===dest?' • CEL':''),8);
  const train=trainAt?.();if(train)dot(train.x,train.z,'#52505a','Pociąg',6);
  const together=Math.hypot(car.x-player.x,car.z-player.z)<2*scale;
  dot(car.x,car.z,'#7e412e',together?'':'Samochód',7);
  dot(player.x,player.z,'#245d92',together?'Ty / auto':'Ty',5);
  if(isFlying())dot(fly.x,fly.z,'#6f4791','Kamera');
  ctx.fillStyle='#383d30';ctx.font='bold 15px system-ui';ctx.fillText('N ↑',18,27);
  const len=grid/scale;ctx.lineWidth=2;ctx.strokeStyle='#383d30';ctx.beginPath();ctx.moveTo(18,h-23);ctx.lineTo(18+len,h-23);ctx.moveTo(18,h-28);ctx.lineTo(18,h-18);ctx.moveTo(18+len,h-28);ctx.lineTo(18+len,h-18);ctx.stroke();ctx.font='12px system-ui';ctx.fillText(grid+' m',18,h-32);
  info.textContent=(dest?'Cel: '+dest.name+' • '+Math.round(Math.hypot(player.x-dest.x,player.z-dest.z))+' m w linii prostej':'Brak aktywnego zlecenia')+' | X '+Math.round(v.x)+' / Z '+Math.round(v.z);
 }
 function request(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;draw();});}
 function center(){const p=isFlying()?fly:player;v.x=p.x;v.z=p.z;request();}
 function fit(){const ps=[player,car,...sites];if(isFlying())ps.push(fly);const xs=ps.map(p=>p.x),zs=ps.map(p=>p.z);v.x=(Math.min(...xs)+Math.max(...xs))/2;v.z=(Math.min(...zs)+Math.max(...zs))/2;v.scale=clamp(Math.max(1,(Math.max(...xs)-Math.min(...xs)+240)/v.w,(Math.max(...zs)-Math.min(...zs)+240)/v.h),.4,18);request();}
 function zoom(factor,x=v.w/2,y=v.h/2){v=zoomAt(v,x,y,clamp(v.scale*factor,.4,18));request();}
 canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();zoom(Math.exp(clamp(e.deltaY,-200,200)*.003),e.clientX-r.left,e.clientY-r.top);},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;v.x-=(e.clientX-drag.x)*v.scale;v.z+=(e.clientY-drag.y)*v.scale;drag.x=e.clientX;drag.y=e.clientY;request();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
 document.getElementById('mapIn').onclick=()=>zoom(.7);document.getElementById('mapOut').onclick=()=>zoom(1.4);document.getElementById('mapCenter').onclick=center;document.getElementById('mapFit').onclick=fit;document.getElementById('mapClose').onclick=()=>onClose(true);
 addEventListener('resize',()=>{if(open)request();});
 return {show(){open=true;panel.hidden=false;resize();center();fit();},hide(){open=false;panel.hidden=true;drag=null;}};
}
