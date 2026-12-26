import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MYCAREER_ATTRIBUTE_BUDGET,MYCAREER_SKILL_GROUPS,createDefaultMyCareerBuild,
  getMyCareerBuildStorageKey,getMyCareerOverall,getMyCareerPointsSpent,
  normalizeMyCareerBuild,updateMyCareerAttribute
} from '../src/lib/mycareerBuild.js';

test('MyCareer starter build contains every editable skill and a valid overall rating',()=>{
 const build=createDefaultMyCareerBuild();
 assert.equal(MYCAREER_SKILL_GROUPS.flatMap(group=>group.skills).length,15);
 assert.ok(getMyCareerOverall(build)>=60);
 assert.equal(getMyCareerPointsSpent(build.attributes),225);
});

test('MyCareer attribute upgrades spend points and cannot exceed the build budget',()=>{
 let build=createDefaultMyCareerBuild();
 build=updateMyCareerAttribute(build,'threePoint',95);
 assert.equal(build.attributes.threePoint,95);
 assert.equal(getMyCareerPointsSpent(build.attributes),255);
 build=updateMyCareerAttribute(build,'threePoint',99);
 assert.equal(build.attributes.threePoint,99);
 assert.ok(getMyCareerPointsSpent(build.attributes)<=MYCAREER_ATTRIBUTE_BUDGET);
});

test('MyCareer build normalizer clamps ratings and validates the player profile',()=>{
 const normalized=normalizeMyCareerBuild({
  name:'A very long MyPlayer name that should be cut off',position:'INVALID',number:150,
  weight:500,height:'not a real height',
  attributes:{threePoint:120,block:10,ballHandle:87},
  appearance:{skinTone:'#000000',hairStyle:'Not a style'},
 });
 assert.equal(normalized.name.length,24);
 assert.equal(normalized.position,'PG');
 assert.equal(normalized.number,99);
 assert.equal(normalized.weight,300);
 assert.equal(normalized.attributes.threePoint,99);
 assert.equal(normalized.attributes.block,50);
 assert.equal(normalized.attributes.ballHandle,87);
});

test('MyCareer saves are isolated by account',()=>{
 assert.notEqual(getMyCareerBuildStorageKey('developer-a'),getMyCareerBuildStorageKey('developer-b'));
 assert.equal(getMyCareerBuildStorageKey(null),'courtside-mycareer-build-v2:developer');
});
