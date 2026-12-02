// Train motion in arc-length metres; independent of graphics and frame rate.
export const CRUISE=18,DWELL=25,WAIT=12,APPROACH=420,CLEAR=900;
const ACCEL=.8,BRAKE=.85;
export function createService(stop){return {stop,s:stop-APPROACH,speed:CRUISE,phase:'approach',remaining:0,aboard:false,number:1,jump:true};}
export function board(t){if(t.phase!=='dwell')return false;t.aboard=true;return true;}
export function leave(t){if(t.phase!=='dwell')return false;t.aboard=false;return true;}
export function advance(t,dt,nextStop){
 t.jump=false;
 // Fixed small substeps, also for testing at variable frame intervals.
 const n=Math.max(1,Math.ceil(dt/.05)),h=dt/n;
 for(let i=0;i<n;i++){
   if(t.phase==='wait'){
     t.remaining-=h;
     if(t.remaining<=0){t.s=t.stop-APPROACH;t.speed=CRUISE;t.phase='approach';t.number++;t.jump=true;}
     continue;
   }
   if(t.phase==='dwell'){
     t.remaining-=h;
     if(t.remaining<=0){
       if(t.aboard){const next=nextStop(t.stop);if(!(next>t.stop+10))throw Error('Invalid next station');t.stop=next;t.phase='approach';}
       else t.phase='depart';
     }
     continue;
   }
   if(t.phase==='approach'){
     const distance=t.stop-t.s;
     const target=Math.min(CRUISE,Math.sqrt(Math.max(0,2*BRAKE*distance)));
     t.speed=Math.max(0,Math.min(CRUISE,t.speed+(target>t.speed?Math.min(ACCEL*h,target-t.speed):Math.max(-BRAKE*h,target-t.speed))));
     const move=t.speed*h;
     if(distance<=Math.max(.055,move)){t.s=t.stop;t.speed=0;t.phase='dwell';t.remaining=DWELL;}
     else t.s+=move;
   }else if(t.phase==='depart'){
     t.speed=Math.min(CRUISE,t.speed+ACCEL*h);t.s+=t.speed*h;
     if(t.s>=t.stop+CLEAR){t.phase='wait';t.remaining=WAIT;t.speed=0;}
   }
 }
}
