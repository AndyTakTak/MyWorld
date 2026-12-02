// Metric force-based bicycle approximation with real ratios, aerodynamic drag and terrain suspension.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
export const MAX_FORWARD=36,MAX_REVERSE=6,WHEELBASE=2.58,WHEEL_RADIUS=.34;
export const MASS=1080,GEARS=[3.70,2.14,1.36,1.0,.82],FINAL=3.9;
export function engineRPM(speed,gear){return Math.max(850,Math.abs(speed)/WHEEL_RADIUS*(gear<0?3.4:GEARS[gear-1]||GEARS[0])*FINAL*60/(2*Math.PI));}
export function driveStep(car,input,dt,ground){
 const oldHeading=car.heading,oldSpeed=car.speed,speed=Math.abs(oldSpeed),grip=clamp(input.grip??.95,.25,1.1);
 if(dt<=0)return 0;
 const maxSteer=.58/(1+speed*.064);
 car.steer=approach(car.steer,clamp(input.steer||0,-1,1)*maxSteer,2.2*dt);
 let gear=oldSpeed<-.12?-1:clamp(car.gear>0?car.gear:1,1,5);
 if(gear>0){if(engineRPM(speed,gear)>4800&&gear<5)gear++;else if(engineRPM(speed,gear)<1650&&gear>1)gear--;}
 if(input.reverse&&speed<.12)gear=-1;
 if(input.forward&&speed<.12)gear=1;
 car.gear=gear;car.rpm=clamp(engineRPM(speed,gear),850,5800);
 const sx=-Math.sin(car.heading),sz=-Math.cos(car.heading);
 const ahead=ground(car.x+sx*1.4,car.z+sz*1.4,car.y),behind=ground(car.x-sx*1.4,car.z-sz*1.4,car.y);
 const grade=Number.isFinite(ahead)&&Number.isFinite(behind)?clamp((ahead-behind)/2.8,-.4,.4):0;
 const ratio=gear<0?3.4:GEARS[gear-1];
 const torque=70+37*Math.sin(clamp((car.rpm-850)/4950,0,1)*Math.PI);
 const drive=Math.min(grip*MASS*9.81*.58,torque*ratio*FINAL*.86/WHEEL_RADIUS);
 const drag=.5*1.225*.74*speed*speed,rolling=MASS*9.81*(.014+(1-grip)*.033);
 let accel=0;
 if(input.brake||(input.forward&&input.reverse))car.speed=approach(car.speed,0,grip*9.81*.92*dt);
 else if((input.forward&&oldSpeed<-.12)||(input.reverse&&oldSpeed>.12))car.speed=approach(car.speed,0,grip*8.5*dt);
 else{
   const throttle=input.forward?1:input.reverse?-.72:0;
   const resistance=speed>.025?Math.sign(oldSpeed)*(drag+rolling+(throttle===0?130:0)):0;
   accel=(throttle*drive-resistance)/MASS;
   if(speed>.05||throttle)accel-=9.81*grade;
   car.speed=clamp(oldSpeed+accel*dt,-MAX_REVERSE,MAX_FORWARD);
   if(!throttle&&oldSpeed*car.speed<=0)car.speed=0;
 }
 const desired=car.speed*Math.tan(car.steer)/WHEELBASE;
 const limit=grip*9.81/Math.max(1,Math.abs(car.speed));
 const oldYaw=car.yawRate||0;
 car.yawRate=oldYaw+(clamp(desired,-limit,limit)-oldYaw)*(1-Math.exp(-dt*9));
 if(Math.abs(car.speed)<.025)car.yawRate=0;
 const delta=car.yawRate*dt,heading=oldHeading+delta;
 const slip=clamp((desired-car.yawRate)*.22,-.28,.28);
 const travel=oldHeading+delta/2-slip,d=car.speed*dt;
 const x=car.x-Math.sin(travel)*d,z=car.z-Math.cos(travel)*d,y=ground(x,z,car.y);
 if(Number.isFinite(y)&&Math.abs(y-car.y)<=Math.max(.22,Math.abs(d)*.8)){
   car.x=x;car.z=z;car.y=y;car.heading=Math.atan2(Math.sin(heading),Math.cos(heading));car.wheelAngle=(car.wheelAngle+d/WHEEL_RADIUS)%(Math.PI*2);
 }else{car.speed=0;car.yawRate=0;}
 car.acceleration=clamp((car.speed-oldSpeed)/dt,-12,6);
 // Four road contacts, body spring/damper approximation and anti-roll.
 const samples=[];for(const lz of [-1.25,1.23])for(const lx of [-.88,.88]){
   const h=ground(car.x+lx*Math.cos(car.heading)+lz*Math.sin(car.heading),car.z-lx*Math.sin(car.heading)+lz*Math.cos(car.heading),car.y);
   samples.push(Number.isFinite(h)?h-car.y:0);
 }
 const front=(samples[0]+samples[1])/2,rear=(samples[2]+samples[3])/2,left=(samples[0]+samples[2])/2,right=(samples[1]+samples[3])/2;
 const pitchGoal=clamp(Math.atan2(front-rear,WHEELBASE)+car.acceleration*.015,-.27,.27);
 const rollGoal=clamp(Math.atan2(right-left,1.76)-car.speed*car.yawRate*.027,-.22,.22);
 const spring=(key,goal)=>{const vk=key+'Velocity';car[vk]=(car[vk]||0)+(goal-(car[key]||0))*38*dt-(car[vk]||0)*9*dt;car[key]=clamp((car[key]||0)+car[vk]*dt,-.35,.35);};
 spring('pitch',pitchGoal);spring('roll',rollGoal);car.wheelTravel=samples.map(v=>clamp(v,-.22,.22));
 return Math.atan2(Math.sin(car.heading-oldHeading),Math.cos(car.heading-oldHeading));
}
