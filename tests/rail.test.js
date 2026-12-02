import test from 'node:test';
import assert from 'node:assert/strict';
import {trainFrontNear,crossingClosed,TRAIN_SPEED,TRAIN_INTERVAL,RAIL_X,createWorld2D} from '../walk/world2d.js';
test('train schedule continues independently in both directions',()=>{const t=20,z=-3100;assert.equal(trainFrontNear(z,t+1)-trainFrontNear(z,t),TRAIN_SPEED);assert.equal(trainFrontNear(z+TRAIN_INTERVAL,t)-trainFrontNear(z,t),TRAIN_INTERVAL);});
test('crossing closes before arrival and reopens after train',()=>{assert.equal(crossingClosed(0,0),false);assert.equal(crossingClosed(0,10),true);assert.equal(crossingClosed(0,20),true);assert.equal(crossingClosed(0,30),false);});
test('gate prevents entering but allows exiting',()=>{const w=createWorld2D(1927),z=w.crossingZ(0),time=(z+200)/TRAIN_SPEED;assert.equal(w.railBlocked(RAIL_X+4,z,RAIL_X+7,time,1),true);assert.equal(w.railBlocked(RAIL_X+4,z,RAIL_X+2,time,1),false);});
