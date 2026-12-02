// Stateless world coordinates in metres. Negative X and Z are supported.
export const TILE=512, STEP=8, ROAD_HALF=3.5, RAIL_X=-160, RAIL_Y=14;
export const TRAIN_SPEED=14, TRAIN_INTERVAL=3200, TRAIN_LENGTH=125;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function hash(x,z,seed=1927){let h=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(seed,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
export function trainFrontNear(z,time){const phase=-200+time*TRAIN_SPEED;return phase+Math.round((z-phase)/TRAIN_INTERVAL)*TRAIN_INTERVAL;}
export function crossingClosed(z,time){const front=trainFrontNear(z,time);return front>=z-105&&front<=z+TRAIN_LENGTH+18;}
export function createWorld2D(seed){
  function noise(x,z,span,salt=0){
    const u=x/span,v=z/span,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
    return lerp(lerp(hash(i,j,seed+salt),hash(i+1,j,seed+salt),a),lerp(hash(i,j+1,seed+salt),hash(i+1,j+1,seed+salt),a),b);
  }
  const bendX=z=>32*Math.sin(z/210)+12*Math.sin(z/91);
  const bendZ=x=>34*Math.sin(x/245)+10*Math.sin(x/107);
  const roadX=(i,z)=>i*TILE+bendX(z),roadZ=(j,x)=>j*TILE+bendZ(x);
  function roadDistance(x,z){return Math.min(Math.abs(x-roadX(Math.round((x-bendX(z))/TILE),z)),Math.abs(z-roadZ(Math.round((z-bendZ(x))/TILE),x)));}
  function base(x,z){return 5+36*(noise(x,z,950)-.5)+22*(noise(x,z,340,7)-.5)+6*(noise(x,z,90,17)-.5);}
  function height(x,z){
    let h=base(x,z),d=roadDistance(x,z),r=Math.abs(x-RAIL_X);
    // Dry, gently graded continuous roadbeds; broad railway embankment.
    const grade=10+12*(noise(x,z,1100,31)-.5)+5*(noise(x,z,380,42)-.5);
    h=lerp(grade,h,smooth((d-9)/45));
    return lerp(RAIL_Y-.66,h,smooth((r-5)/65));
  }
  // Match the triangles actually rendered by the terrain mesh.
  function surface(x,z){
    const a=Math.floor(x/STEP)*STEP,b=Math.floor(z/STEP)*STEP,u=(x-a)/STEP,v=(z-b)/STEP;
    const h00=height(a,b),h10=height(a+STEP,b),h01=height(a,b+STEP),h11=height(a+STEP,b+STEP);
    return u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
  }
  const waterLevelAt=(x,z)=>surface(x,z)<0?0:null;
  const onRoad=(x,z)=>roadDistance(x,z)<=ROAD_HALF+.6;
  function crossingNear(x,z){return Math.abs(x-RAIL_X)<12&&Math.abs(z-roadZ(Math.round((z-bendZ(RAIL_X))/TILE),RAIL_X))<9;}
  function roadSurface(x,z){
    const base=surface(x,z)+.13;
    if(!crossingNear(x,z))return base;
    const weight=1-smooth((Math.abs(x-RAIL_X)-2.4)/9);
    return lerp(base,RAIL_Y-.025,weight);
  }
  function driveSurface(x,z){
    const d=roadDistance(x,z);
    if(d<=ROAD_HALF+.2)return roadSurface(x,z);
    return lerp(surface(x,z),roadSurface(x,z),1-smooth((d-ROAD_HALF-.2)/1.2));
  }
  function crossingZ(j){return roadZ(j,RAIL_X);}
  function railBlocked(x,z,oldX,time,radius=1){
    const crossing=crossingZ(Math.round((z-bendZ(RAIL_X))/TILE));
    // Gate stops an approaching road user; someone already inside can leave.
    return Math.abs(x-RAIL_X)<4.4+radius&&Math.abs(oldX-RAIL_X)>=4.4+radius&&Math.abs(z-crossing)<12&&crossingClosed(crossing,time);
  }
  function treeCandidates(i,j){
    const out=[];
    for(let n=0;n<430;n++){
      const x=(i+hash(i*151+n,j,seed+81))*TILE,z=(j+hash(i,j*151+n,seed+83))*TILE;
      const h=surface(x,z),r=hash(i*157+n,j,seed+85);
      if(h<.8||roadDistance(x,z)<11||Math.abs(x-RAIL_X)<9||noise(x,z,270,5)<(n<135?.31:.57))continue;
      if(Math.hypot(x-(roadX(0,8)+12),z-8)<35||Math.hypot(x-(roadX(0,1024)+12),z-1024)<35)continue;
      out.push({x,z,y:h,size:3.8+r*6,type:r>.68?'leaf':'pine'});
    }
    return out;
  }
  const trees=new Map();
  function treesAt(i,j){const k=i+','+j;if(!trees.has(k)){if(trees.size>400)trees.delete(trees.keys().next().value);trees.set(k,treeCandidates(i,j));}return trees.get(k);}
  function blocked(x,z,radius=1){
    const i=Math.floor(x/TILE),j=Math.floor(z/TILE);
    const reach=radius+.4;
    for(let a=Math.floor((x-reach)/TILE);a<=Math.floor((x+reach)/TILE);a++)for(let b=Math.floor((z-reach)/TILE);b<=Math.floor((z+reach)/TILE);b++){
      for(const t of treesAt(a,b))if(Math.abs(t.x-x)<radius+.4&&Math.abs(t.z-z)<radius+.4&&Math.hypot(t.x-x,t.z-z)<radius+.4)return true;
    }
    return false;
  }
  // Original train module uses this track interface. Straight rail, independent of the roads.
  const track={X:()=>RAIL_X,Y:()=>RAIL_Y,slopeX:()=>0,slopeY:()=>0,sOfZ:z=>z,zOfS:s=>s,frameAt(s,out={}){return Object.assign(out,{s,x:RAIL_X,y:RAIL_Y,z:s,tx:0,ty:0,tz:1,sx:1,sz:0,heading:0,curvature:0});}};
  const terrain={height:surface,waterLevelAt,lineStateAt:()=>({bridge:false,tunnel:false,span:null}),perpendicularD:x=>x-RAIL_X};
  return {seed,track,terrain,height,surface,roadX,roadZ,roadDistance,onRoad,roadSurface,driveSurface,crossingZ,railBlocked,treesAt,blocked,noise};
}
export function wantedTiles(x,z,r=3){const i=Math.floor(x/TILE),j=Math.floor(z/TILE),out=[];for(let a=i-r;a<=i+r;a++)for(let b=j-r;b<=j+r;b++)out.push({i:a,j:b,key:a+','+b,d:(a-i)**2+(b-j)**2});return out.sort((a,b)=>a.d-b.d);}
