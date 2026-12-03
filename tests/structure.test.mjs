import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chairShape, scarfProfile, plantBranches } from '../structure.mjs';
test('back reclines away from the desk in chair-local coordinates',()=>{const s=chairShape(); assert.ok(s.recline>0); assert.ok(90+s.recline*180/Math.PI>=100 && 90+s.recline*180/Math.PI<=105)});
test('scarf wraps closely over the top and has a longer back tail',()=>{const s=chairShape(), p=scarfProfile(s); assert.ok(p.at(-1).y<p[0].y); assert.ok(Math.max(...p.map(v=>v.y))<=s.backHeight+.022); assert.ok(p.some(v=>v.z<0)&&p.some(v=>v.z>0));});
test('each plant leaf is attached to a defined stem',()=>{const branches=plantBranches();assert.equal(branches.leaves.length,9);for(const leaf of branches.leaves){assert.ok(branches.stems[leaf.stem]);assert.ok(leaf.t>0&&leaf.t<1)}});

test('free rear scarf tail follows world vertical under backrest tilt',()=>{const s=chairShape(),p=scarfProfile(s),tail=p.slice(-3),worldZ=v=>Math.sin(s.recline)*v.y+Math.cos(s.recline)*v.z;assert.ok(Math.max(...tail.map(worldZ))-Math.min(...tail.map(worldZ))<.004)});

