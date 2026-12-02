// Road overlay for the unchanged Golden Line landscape. All coordinates in world metres.
export const ROAD_HALF=3.1, CONNECT=600, OFFSETS=[39,104];
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function createRoadNetwork(world,minZ=-800){
 const {track,terrain}=world;
 const roadX=(lane,z)=>track.X(z)+OFFSETS[lane]+(lane===0?5*Math.sin(z/160):8*Math.sin(z/220));
 const branchZ=i=>i*CONNECT+300;
 const cache=new Map();
 function nearest(x,z){
   const a=Math.abs(x-roadX(0,z)),b=Math.abs(x-roadX(1,z));
   let best=a<=b?{distance:a,lane:0}:{distance:b,lane:1};
   const i=Math.round((z-300)/CONNECT),zz=branchZ(i);
   if(zz>=minZ){
     const x0=roadX(0,zz),x1=roadX(1,zz),xx=Math.max(x0,Math.min(x1,x));
     const d=Math.hypot(x-xx,z-zz);if(d<best.distance)best={distance:d,branch:i};
   }
   return best;
 }
 function raw(x,z){
   // Road deck sits above the terrain and water, leaving the original landforms intact.
   const h=terrain.height(x,z,true),water=terrain.waterLevelAt(x,z);
   return Math.max(h,water===null?-Infinity:water+.48);
 }
 function gradeAt(lane,k){
   const key=lane+':'+k;
   if(cache.has(key))return cache.get(key);
   const z=k*4,x=roadX(lane,z);
   let h=-Infinity;
   // A conservative smooth upper envelope, so water/terrain cannot intersect the road centre.
   for(let j=-4;j<=4;j++){const zz=z+j*4,xx=roadX(lane,zz);for(const d of [-3.6,0,3.6])h=Math.max(h,raw(xx+d,zz)-Math.abs(j*4)*.20);}
   h+=.24;
   if(cache.size>24000)cache.delete(cache.keys().next().value);
   cache.set(key,h);return h;
 }
 function laneY(lane,z){const k=Math.floor(z/4),t=z/4-k;return gradeAt(lane,k)*(1-t)+gradeAt(lane,k+1)*t;}
 function branchY(i,x){
   const z=branchZ(i),a=roadX(0,z),b=roadX(1,z),t=Math.max(0,Math.min(1,(x-a)/(b-a)));
   const join=laneY(0,z)*(1-t)+laneY(1,z)*t;
   const nearEdge=Math.min(Math.abs(x-a),Math.abs(x-b));
   const ground=Math.max(raw(x,z-3.5),raw(x,z),raw(x,z+3.5))+.24;
   return join+(Math.max(join,ground)-join)*smooth(nearEdge/12);
 }
 function deck(x,z){const n=nearest(x,z);return n.branch===undefined?laneY(n.lane,z):branchY(n.branch,x);}
 function surface(x,z){const d=nearest(x,z).distance,h=terrain.height(x,z,true);if(d>ROAD_HALF+1.3)return h;return h+(deck(x,z)-h)*(1-smooth((d-ROAD_HALF)/1.3));}
 function onRoad(x,z){return nearest(x,z).distance<=ROAD_HALF+.4;}
 function branches(z0,z1){const out=[];for(let i=Math.ceil((z0-300)/CONNECT);branchZ(i)<z1;i++)if(branchZ(i)>=minZ)out.push(i);return out;}
 // Only remove vegetation directly on the road. Original geometry, shaders and placements elsewhere are untouched.
 function clearPlants(data){
   const trees=data.trees?.data;
   if(trees)for(let k=0;k<trees.length;k+=8){if(nearest(trees[k],data.z0+trees[k+2]).distance<ROAD_HALF+2)trees[k+3]=.001;}
   const ground=data.ground?.data;
   if(ground)for(let j=0;j<101;j++){const z=data.z0+j*2,cx=track.X(z);for(let i=0;i<257;i++){if(nearest(cx+i-128,z).distance<ROAD_HALF+1.2){const p=(j*257+i)*4;ground[p+1]=0;ground[p+2]=0;}}}
 }
 return {roadX,laneY,branchZ,branchY,branches,nearest,deck,surface,onRoad,clearPlants};
}
