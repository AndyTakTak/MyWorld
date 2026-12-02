// Force-inspired bicycle dynamics, metric units. A simplified car, not a rigid-body simulator.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
export const MAX_FORWARD=36,MAX_REVERSE=6,WHEELBASE=2.58,WHEEL_RADIUS=.34;
export function driveStep(car,input,dt,ground){
 const oldHeading=car.heading,oldSpeed=car.speed;
 const grip=clamp(input.grip??.95,.25,1.1),speed=Math.abs(car.speed),oldYaw=car.yawRate||0;
 const maxSteer=.58/(1+speed*.085);
 car.steer=approach(car.steer,clamp(input.steer||0,-1,1)*maxSteer,2.1*dt);
 const dir=car.speed<0?-1:1,gear=car.speed<0?-1:Math.min(5,1+Math.floor(speed/7.5));
 car.gear=gear;car.rpm=clamp(850+speed/(gear<1?1:gear)*510,850,5900);
 const gradeAhead=ground(car.x-Math.sin(car.heading)*1.5,car.z-Math.cos(car.heading)*1.5,car.y);
 const grade=Number.isFinite(gradeAhead)?clamp((gradeAhead-car.y)/1.5,-.35,.35):0;
 const resistance=.16+.008*speed*speed+(1-grip)*.65;
 const torque=[0,3.8,3.1,2.45,1.95,1.5][Math.max(1,gear)]*(.7+.3*Math.sin(Math.min(1,car.rpm/5900)*Math.PI));
 let accel=0;
 if(input.brake||(input.forward&&input.reverse))car.speed=approach(car.speed,0,Math.min(10,grip*9.81)*dt);
 else if(input.forward&&car.speed<-.15||input.reverse&&car.speed>.15)car.speed=approach(car.speed,0,grip*8.3*dt);
 else{
   if(input.forward)accel=torque;
   else if(input.reverse)accel=-2.2;
   else if(speed>.04)accel=-dir*(resistance+.42);
   if(input.forward||input.reverse)accel-=dir*resistance;
   if(speed>.05||input.forward||input.reverse)accel-=9.81*grade;
   car.speed=clamp(car.speed+accel*dt,-MAX_REVERSE,MAX_FORWARD);
   if(!input.forward&&!input.reverse&&oldSpeed*car.speed<=0)car.speed=0;
 }
 const desired=car.speed*Math.tan(car.steer)/WHEELBASE;
 const limit=grip*9.81/Math.max(1,Math.abs(car.speed));
 car.yawRate=oldYaw+(clamp(desired,-limit,limit)-oldYaw)*(1-Math.exp(-dt*8));
 if(Math.abs(car.speed)<.025)car.yawRate=0;
 const delta=car.yawRate*dt,heading=car.heading+delta;
 const slip=clamp((desired-car.yawRate)*.16,-.25,.25);
 const travel=car.heading+delta/2-slip,d=car.speed*dt;
 const x=car.x-Math.sin(travel)*d,z=car.z-Math.cos(travel)*d,y=ground(x,z,car.y);
 if(Number.isFinite(y)&&Math.abs(y-car.y)<=Math.max(.20,Math.abs(d)*.7)){
   car.x=x;car.z=z;car.y=y;car.heading=Math.atan2(Math.sin(heading),Math.cos(heading));car.wheelAngle=(car.wheelAngle+d/WHEEL_RADIUS)%(Math.PI*2);
 }else{car.speed=0;car.yawRate=0;}
 car.acceleration=dt>0?(car.speed-oldSpeed)/dt:0;
 const pitchGoal=clamp(-grade-car.acceleration*.014,-.23,.23),rollGoal=clamp(car.speed*car.yawRate*.028,-.16,.16);
 car.pitch=(car.pitch||0)+(pitchGoal-(car.pitch||0))*(1-Math.exp(-dt*5));
 car.roll=(car.roll||0)+(rollGoal-(car.roll||0))*(1-Math.exp(-dt*5));
 return Math.atan2(Math.sin(car.heading-oldHeading),Math.cos(car.heading-oldHeading));
}
