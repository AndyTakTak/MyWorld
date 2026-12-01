import test from 'node:test';
import assert from 'node:assert/strict';
import {newEconomy,service,consume,validEconomy} from '../walk/economy.js';
test('delivery requires different destination and pays once',()=>{const e=newEconomy();service(e,0,'job');const pay=e.job.pay;service(e,0,'job');assert.equal(e.money,40);service(e,1,'job');assert.equal(e.money,40+pay);assert.equal(e.job,null);assert.equal(e.deliveries,1);});
test('trade profit from Brzeziny to Kamienica',()=>{const e=newEconomy();service(e,0,'buy');service(e,1,'sell');assert.equal(e.money,44);assert.equal(e.goods,0);});
test('fuel and wear evolve with driving',()=>{const e=newEconomy();consume(e,1000);assert.ok(e.fuel<4);assert.ok(e.wear>18);assert.equal(e.km,1);});
test('service cannot overdraw funds or exceed capacity',()=>{const e=newEconomy();e.money=1;service(e,0,'fuel');assert.equal(e.money,1);e.money=100;e.fuel=19;service(e,0,'fuel');assert.equal(e.fuel,20);assert.equal(e.money,97);});
test('repair consumes cash and limits wear',()=>{const e=newEconomy();service(e,0,'repair');assert.equal(e.money,28);assert.equal(e.wear,0);});
test('invalid saved economy rejected',()=>{assert.equal(validEconomy(newEconomy()),true);assert.equal(validEconomy({...newEconomy(),fuel:-1}),false);assert.equal(validEconomy({...newEconomy(),goods:9}),false);});
