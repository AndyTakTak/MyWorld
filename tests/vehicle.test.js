import test from 'node:test';
import assert from 'node:assert/strict';
import {driveStep,MAX_FORWARD,MAX_REVERSE,engineRPM} from '../walk/vehicle-physics.js';
const flat=()=>0,make=()=>({x:0,z:0,y:0,heading:0,speed:0,steer:0,wheelAngle:0});
function run(c,input,t,ground=flat,dt=1/120){for(let i=0;i<Math.round(t/dt);i++)driveStep(c,input,dt,ground);}
test('engine accelerates and stays within cap',()=>{const c=make();run(c,{forward:true,steer:0},20);assert.ok(c.speed>8&&c.speed<=MAX_FORWARD&&c.z<0);assert.ok(c.gear>=2&&c.rpm>=850);});
test('brake stops',()=>{const c=make();run(c,{forward:true},3);run(c,{brake:true},4);assert.equal(c.speed,0);});
test('reverse bounded',()=>{const c=make();run(c,{reverse:true},8);assert.ok(c.speed<0&&c.speed>=-MAX_REVERSE&&c.z>0);});
test('steering and reverse yaw',()=>{const a=make(),b=make();run(a,{forward:true,steer:1},2);run(b,{reverse:true,steer:1},2);assert.ok(a.heading>0&&b.heading<0);});
test('obstacle stops car',()=>{const c=make();run(c,{forward:true},2,()=>NaN);assert.equal(c.speed,0);assert.equal(c.z,0);});
test('wet surface increases braking distance',()=>{const a={...make(),speed:12},b={...make(),speed:12};run(a,{brake:true,grip:.95},3);run(b,{brake:true,grip:.45},3);assert.ok(Math.abs(b.z)>Math.abs(a.z));});
test('physics substeps converge',()=>{const a=make(),b=make();run(a,{forward:true},4,flat,1/120);run(b,{forward:true},4,flat,1/60);assert.ok(Math.abs(a.z-b.z)<.5);});

test('actual gear ratio reduces RPM in higher gear',()=>assert.ok(engineRPM(15,2)>engineRPM(15,4)));
test('four wheel contacts and spring state are bounded',()=>{const c=make();run(c,{forward:true,steer:0},2,(x,z)=>x*.04);assert.equal(c.wheelTravel.length,4);assert.ok(c.wheelTravel.every(v=>Number.isFinite(v)&&Math.abs(v)<=.22));assert.ok(Math.abs(c.roll)<=.35);});
