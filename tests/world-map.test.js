import test from 'node:test';
import assert from 'node:assert/strict';
import {project,unproject,zoomAt} from '../walk/world-map.js';
const v={x:123,z:6500,scale:3,w:800,h:500};
test('projection uses absolute metres and north up',()=>{assert.deepEqual(project(123,6500,v),{x:400,y:250});assert.ok(project(123,6600,v).y<250);});
test('projection round trip',()=>{const p=project(600,5900,v);assert.deepEqual(unproject(p.x,p.y,v),{x:600,z:5900});});
test('zoom retains location under cursor',()=>{const p=unproject(180,420,v),next=zoomAt(v,180,420,1.5);assert.deepEqual(unproject(180,420,next),p);});
