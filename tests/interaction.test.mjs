import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isClick } from '../interaction.mjs';
test('small pointer movement is a click', () => assert.equal(isClick(0, 0, 3, 4), true));
test('drag movement is not a click', () => assert.equal(isClick(0, 0, 7, 0), false));
import * as THREE from '../vendor/three.module.js';
import { createSceneRaycaster } from '../interaction.mjs';
test('a distant tablet marking does not mask a folder click',()=>{const ray=createSceneRaycaster(THREE);ray.ray.set(new THREE.Vector3(0,0,5),new THREE.Vector3(0,0,-1));const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(.5,-.2,3),new THREE.Vector3(.5,.2,3)]),new THREE.LineBasicMaterial());const folder=new THREE.Mesh(new THREE.BoxGeometry(1,1,.1),new THREE.MeshBasicMaterial());folder.updateMatrixWorld();line.updateMatrixWorld();const hits=ray.intersectObjects([line,folder]);assert.equal(hits[0].object,folder)});
