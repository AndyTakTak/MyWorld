// Stateless, frame-rate independent 3D flight movement (metres/second).
export const FLY_SPEED=20, BOOST_SPEED=180;
export function flightStep(position,yaw,pitch,input,dt){
  const f=input.forward,s=input.strafe,v=input.vertical;
  const cp=Math.cos(pitch),sp=Math.sin(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
  const dx=-sy*cp*f+cy*s,dy=sp*f+v,dz=-cy*cp*f-sy*s;
  const norm=Math.max(1,Math.hypot(dx,dy,dz));
  const scale=(input.boost?BOOST_SPEED:FLY_SPEED)*dt/norm;
  return {x:position.x+dx*scale,y:position.y+dy*scale,z:position.z+dz*scale};
}
