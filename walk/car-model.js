import * as THREE from 'three/webgpu';
import {WHEEL_RADIUS} from './vehicle-physics.js';
// Original geometric compact sedan, dimensions in metres; local front is -Z.
export function createCarModel(){
  const root=new THREE.Group();root.name='Pogranicze sedan';const body=new THREE.Group();root.add(body);
  const mat=(color,roughness=.7,metalness=0)=>new THREE.MeshStandardNodeMaterial({color,roughness,metalness});
  const paint=mat(0x6e7952,.32,.38),trim=mat(0x252825,.8),glass=mat(0x263e48,.24,.18),rubber=mat(0x161719,.96),metal=mat(0xa6a7a0,.42,.65),lamp=mat(0xffe6ad,.35),red=mat(0x9a201a,.4),seat=mat(0x665144,.95);
  const box=(parent,w,h,d,x,y,z,m)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  // Chamfered body shell with separate panels and wheel arches suggested by dark recesses.
  const shape=new THREE.Shape();shape.moveTo(-.78,.38);shape.lineTo(.78,.38);shape.lineTo(.90,.48);shape.lineTo(.90,.74);shape.lineTo(.78,.88);shape.lineTo(-.78,.88);shape.lineTo(-.90,.74);shape.lineTo(-.90,.48);shape.closePath();
  const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:4.03,bevelEnabled:true,bevelThickness:.055,bevelSize:.045,bevelSegments:2,steps:1}),paint);shell.position.z=-2.015;shell.castShadow=true;shell.receiveShadow=true;body.add(shell);
  box(body,1.51,.10,4.05,0,.39,0,trim);
  for(const s of [-1,1]){
    for(const z of [-1.25,1.23])box(body,.055,.34,.80,s*.903,.48,z,trim);
    for(const z of [-.67,.43]){box(body,.018,.40,1.04,s*.905,.67,z,paint);box(body,.028,.024,.20,s*.922,.79,z+.34,metal);}
    box(body,.16,.12,.25,s*.96,1.03,-.52,trim);
  }
  for(let i=0;i<7;i++)box(body,.98,.014,.025,0,.58+i*.027,-2.105,metal);
  box(body,.45,.12,.03,0,.43,2.19,metal);box(body,.42,.09,.04,0,.43,2.21,mat(0xe4ddbd));
  box(body,.45,.12,.03,0,.43,-2.19,metal);
  box(body,1.77,.16,1.42,0,.88,-1.30,paint);
  box(body,1.76,.15,.85,0,.88,1.55,paint);
  box(body,1.85,.13,.15,0,.47,-2.10,metal);box(body,1.85,.13,.15,0,.47,2.10,metal);
  box(body,1.05,.26,.06,0,.68,-2.065,trim);
  for(let i=0;i<6;i++)box(body,.98,.014,.026,0,.58+i*.032,-2.105,metal);
  for(const s of [-1,1]){
    box(body,.36,.19,.075,s*.66,.74,-2.07,lamp);
    box(body,.34,.17,.075,s*.66,.73,2.07,red);
    box(body,.08,.08,.18,s*.89,.90,-.30,metal);
    box(body,.045,.10,2.6,s*.891,.55,.04,trim);
  }
  const cabin=new THREE.Group();body.add(cabin);const windows=new THREE.Group();cabin.add(windows);
  // Sloped glass and slender pillars are separate from the hood so first-person view can hide them.
  box(cabin,1.51,.10,1.42,0,1.56,.23,paint);
  const windshield=box(windows,1.48,.65,.045,0,1.23,-.67,glass);windshield.rotation.x=-.48;
  const back=box(windows,1.48,.64,.045,0,1.23,1.10,glass);back.rotation.x=.48;
  for(const s of [-1,1]){
    box(windows,.045,.59,1.47,s*.76,1.22,.23,glass);
    for(const z of [-.54,.23,1.0])box(cabin,.065,.63,.075,s*.765,1.23,z,paint);
    box(cabin,.10,.10,1.55,s*.74,1.53,.23,paint);
  }
  const interior=new THREE.Group();body.add(interior);
  box(interior,1.44,.15,.40,0,.93,-.62,trim);
  box(interior,.32,.12,.18,-.42,1.04,-.65,metal);
  for(const x of [-.50,-.35]){const dial=new THREE.Mesh(new THREE.CircleGeometry(.058,24),mat(0x222522));dial.position.set(x,1.112,-.56);dial.rotation.x=-.7;interior.add(dial);}
  box(interior,.07,.27,.07,0,.94,.06,trim);box(interior,.13,.06,.12,0,1.08,.06,metal);
  for(const s of [-1,1]){box(interior,.52,.13,.55,s*.39,.79,.05,seat);box(interior,.40,.09,.25,s*.39,.69,-.19,trim);}
  box(interior,1.38,.16,.45,0,.78,.85,seat);
  box(interior,.56,.47,.12,-.39,.99,.43,seat);box(interior,.56,.47,.12,.39,.99,.43,seat);
  const steering=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,8,24),trim);
  steering.rotation.x=-.45;steering.position.set(-.42,1.12,-.47);interior.add(steering);
  const wheels=[];
  for(const z of [-1.25,1.23])for(const x of [-.88,.88]){
    const pivot=new THREE.Group();pivot.position.set(x,WHEEL_RADIUS,z);root.add(pivot);
    const spin=new THREE.Group();pivot.add(spin);
    for(const [radius,width,m] of [[WHEEL_RADIUS,.21,rubber],[.19,.224,metal],[.08,.24,trim]]){
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,width,20),m);
      mesh.rotation.z=Math.PI/2;mesh.castShadow=true;spin.add(mesh);
    }
    wheels.push({pivot,spin,front:z<0});
  }
  return {root,update(car,originZ,firstPerson){
    root.position.set(car.x,car.y+.03,car.z-originZ);
    root.rotation.y=car.heading;body.rotation.x=car.pitch||0;body.rotation.z=car.roll||0;
    cabin.visible=true;windows.visible=!firstPerson;interior.visible=true;
    for(let i=0;i<wheels.length;i++){const w=wheels[i];w.pivot.rotation.y=w.front?car.steer:0;w.spin.rotation.x=-car.wheelAngle;w.pivot.position.y=WHEEL_RADIUS+(car.wheelTravel?.[i]||0);}
    steering.rotation.z=-car.steer*2.8;
  }};
}
