// Simple deterministic kinematic bicycle model. Units: metres, seconds, radians.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
export const MAX_FORWARD=25,MAX_REVERSE=6,WHEELBASE=2.48,WHEEL_RADIUS=.34;
export function driveStep(car,input,dt,ground){
  const oldHeading=car.heading;
  const maxSteer=.52/(1+Math.abs(car.speed)*.065);
  car.steer=approach(car.steer,clamp(input.steer,-1,1)*maxSteer,2.4*dt);
  const oldSpeed=car.speed;
  if(input.brake)car.speed=approach(car.speed,0,10*dt);
  else if(input.forward)car.speed=car.speed<0?approach(car.speed,0,9*dt):Math.min(MAX_FORWARD,car.speed+3.1*dt);
  else if(input.reverse)car.speed=car.speed>0?approach(car.speed,0,9*dt):Math.max(-MAX_REVERSE,car.speed-2.0*dt);
  else car.speed=approach(car.speed,0,(.65+.014*car.speed*car.speed)*dt);
  if(input.forward&&input.reverse)car.speed=approach(oldSpeed,0,9*dt);
  const delta=car.speed*Math.tan(car.steer)/WHEELBASE*dt;
  const heading=car.heading+delta;
  const distance=car.speed*dt;
  const x=car.x-Math.sin(car.heading+delta/2)*distance;
  const z=car.z-Math.cos(car.heading+delta/2)*distance;
  const y=ground(x,z,car.y);
  if(Number.isFinite(y)&&Math.abs(y-car.y)<=Math.max(.20,Math.abs(distance)*.9)){
    car.x=x;car.z=z;car.y=y;car.heading=Math.atan2(Math.sin(heading),Math.cos(heading));
    car.wheelAngle=(car.wheelAngle+distance/WHEEL_RADIUS)%(Math.PI*2);
  }else car.speed=0;
  return Math.atan2(Math.sin(car.heading-oldHeading),Math.cos(car.heading-oldHeading));
}
