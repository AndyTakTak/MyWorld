import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld2D,wantedTiles,TILE,RAIL_X,RAIL_Y} from '../walk/world2d.js';
const w=createWorld2D(1927);
test('seed deterministic across all quadrants',()=>{const v=createWorld2D(1927);for(const [x,z] of [[-500,-900],[500,-900],[-900,500],[900,500]])assert.equal(w.surface(x,z),v.surface(x,z));});
test('tile neighbourhood follows both axes',()=>{const t=wantedTiles(-513,-1,1);assert.equal(t.length,9);assert.equal(t[0].key,'-2,-1');assert.ok(t.some(v=>v.key==='-3,0'));});
test('continuous road centerlines in both directions',()=>{for(const t of [-3000,-512,0,512,3000]){assert.ok(w.onRoad(w.roadX(-3,t),t));assert.ok(w.onRoad(t,w.roadZ(2,t)));}});
test('height continuous across tile boundaries',()=>{for(const x of [-TILE,0,TILE])assert.ok(Math.abs(w.surface(x-.001,137)-w.surface(x+.001,137))<.01);});
test('rail independent and supports negative Z',()=>{const f=w.track.frameAt(-2000);assert.equal(f.x,RAIL_X);assert.equal(f.y,RAIL_Y);assert.equal(f.z,-2000);});
test('road is dry and railbed graded',()=>{for(let z=-3000;z<3000;z+=71){assert.ok(w.surface(w.roadX(0,z),z)>0);assert.ok(Math.abs(w.surface(RAIL_X,z)-(RAIL_Y-.66))<.1);}});

test('road deck approaches rail smoothly and meets rail height',()=>{for(const j of [-3,0,2]){const z=w.crossingZ(j);assert.ok(Math.abs(w.roadSurface(RAIL_X,z)-(RAIL_Y-.025))<.001);for(let x=RAIL_X-12;x<RAIL_X+12;x+=.1)assert.ok(Math.abs(w.driveSurface(x+.1,z)-w.driveSurface(x,z))<.12);}});
test('trees excluded from carriageway',()=>{for(const t of w.treesAt(-1,0))assert.ok(w.roadDistance(t.x,t.z)>=11);});
