import {test} from 'node:test';
import assert from 'node:assert/strict';
import {casterPositions,keyboardRows} from '../craft.mjs';
test('five paired casters contact the plinth and sit at the spoke ends',()=>{let c=casterPositions();assert.equal(c.length,5);for(const wheel of c){assert.ok(Math.abs(wheel.y-wheel.radius-.11)<1e-9);assert.ok(Math.abs(Math.hypot(wheel.x,wheel.z-1.5)-.59)<1e-9)}});
test('keyboard rows have a wide space and an enter key',()=>{const rows=keyboardRows();const keys=rows.flat();assert.ok(keys.some(k=>k.label==='SPACE'&&k.width>=.45));assert.ok(keys.some(k=>k.label==='ENTER'&&k.width>.12))});
