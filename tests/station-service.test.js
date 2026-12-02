import test from 'node:test';
import assert from 'node:assert/strict';
import {createService,advance,board,leave,DWELL} from '../walk/station-service.js';
const next=s=>s+3000;
function until(t,p,limit=400){for(let i=0;i<limit*20;i++){if(p(t))return;advance(t,.05,next);}throw Error('timeout '+t.phase);}
test('arrives and stops exactly at platform',()=>{const t=createService(5000);until(t,t=>t.phase==='dwell');assert.equal(t.s,5000);assert.equal(t.speed,0);assert.equal(t.remaining,DWELL);});
test('missed service leaves then returns as a new train',()=>{const t=createService(5000);until(t,t=>t.phase==='wait');assert.equal(t.aboard,false);until(t,t=>t.number===2);assert.equal(t.phase,'approach');assert.ok(t.s<5000);until(t,t=>t.phase==='dwell');assert.equal(t.s,5000);});
test('boarding only allowed at a stop and carries passenger onward',()=>{const t=createService(5000);assert.equal(board(t),false);until(t,t=>t.phase==='dwell');assert.equal(board(t),true);until(t,t=>t.stop===8000&&t.phase==='dwell');assert.equal(t.aboard,true);assert.equal(leave(t),true);until(t,t=>t.number===2);assert.equal(t.stop,8000);});
test('passing a stop while onboard never despawns the train',()=>{const t=createService(5000);until(t,t=>t.phase==='dwell');board(t);for(let i=0;i<10000;i++){advance(t,.05,next);assert.notEqual(t.phase,'wait');}assert.equal(t.number,1);});
