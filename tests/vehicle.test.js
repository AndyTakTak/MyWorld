import test from 'node:test';
import assert from 'node:assert/strict';
import {driveStep,MAX_FORWARD,MAX_REVERSE} from '../walk/vehicle-physics.js';
const flat=()=>0;
const make=()=>({x:0,z:0,y:0,heading:0,speed:0,steer:0,wheelAngle:0});
function simulate(c,input,seconds,ground=flat,dt=1/120){for(let i=0;i<Math.round(seconds/dt);i++)driveStep(c,input,dt,ground);}
test('accelerates forward and limits speed',()=>{const c=make();simulate(c,{forward:true,steer:0},20);assert.equal(c.speed,MAX_FORWARD);assert.ok(c.z<0);});
test('brake stops without reversing',()=>{const c=make();simulate(c,{forward:true,steer:0},3);simulate(c,{brake:true,steer:0},3);assert.equal(c.speed,0);});
test('reverse speed is bounded',()=>{const c=make();simulate(c,{reverse:true,steer:0},8);assert.equal(c.speed,-MAX_REVERSE);assert.ok(c.z>0);});
test('steering changes heading and reverses yaw when backing',()=>{const a=make(),b=make();simulate(a,{forward:true,steer:1},2);simulate(b,{reverse:true,steer:1},2);assert.ok(a.heading>0);assert.ok(b.heading<0);});
test('blocked terrain stops the car',()=>{const c=make();simulate(c,{forward:true,steer:0},2,()=>NaN);assert.equal(c.speed,0);assert.equal(c.z,0);});
test('substep sizes produce similar distances',()=>{const a=make(),b=make();simulate(a,{forward:true,steer:0},4,flat,1/120);simulate(b,{forward:true,steer:0},4,flat,1/60);assert.ok(Math.abs(a.z-b.z)<.2);});
