// 거리별 모양 고르기(crowd.js) 점검. 사용: node src/crowd.test.js
import assert from 'node:assert'; import * as THREE from 'three'; import { crowd, herd, stepOf, STEPS } from './crowd.js';
assert.deepEqual([5,20,50,90].map(d=>stepOf(d,0)),[0,1,2,3]); assert.equal(stepOf(STEPS[0]*0.97,1),1); assert.equal(stepOf(STEPS[0]*0.9,1),0); assert.equal(stepOf(STEPS[0]*1.01,0),1);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1.7,.1,500),g=()=>new THREE.BoxGeometry(),L=[g(),g(),g(),g()],M=[5,20,50,90,300,-60].map(d=>new THREE.Matrix4().makeTranslation(0,0,-d)); M.push(new THREE.Matrix4().makeTranslation(400,0,-20));
crowd(scene,L,new THREE.MeshBasicMaterial(),M,{cast:true,receive:true,mirror:false,far:170}); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const sun=new THREE.Vector3(.4,.7,.3).normalize();
const n=()=>scene.children.map(m=>m.count); const v=herd(cam,sun); assert.deepEqual(n().slice(0,4),[1,1,1,1]); assert.equal(herd(cam,sun),v);  const sh=n().slice(4).reduce((a,b)=>a+b); assert(sh>=2 && sh<7,'그림자 창 '+n());
cam.position.z=-15; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); assert.equal(herd(cam,sun),v+1); assert.deepEqual(n().slice(0,4),[1,0,1,1]); console.log('거리별 모양 고르기 통과');
