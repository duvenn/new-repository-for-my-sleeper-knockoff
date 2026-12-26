import test from 'node:test';
import assert from 'node:assert/strict';
import {DEVELOPER_USER_ID,isDeveloperAccount,hasPrivateBetaAccess} from '../src/lib/dev.js';

test('trusted developer ID receives developer-only access',()=>{
 assert.equal(isDeveloperAccount({id:DEVELOPER_USER_ID,app_metadata:{role:'tester'}}),true);
 assert.equal(hasPrivateBetaAccess({id:DEVELOPER_USER_ID}),true);
});

test('server-managed developer role receives developer-only access',()=>{
 assert.equal(isDeveloperAccount({id:'another-user',app_metadata:{role:'developer'}}),true);
});

test('tester role receives beta access but not developer-only access',()=>{
 const tester={id:'tester-user',app_metadata:{role:'tester'}};
 assert.equal(isDeveloperAccount(tester),false);
 assert.equal(hasPrivateBetaAccess(tester),true);
});

test('user metadata cannot grant developer access',()=>{
 assert.equal(isDeveloperAccount({id:'user',user_metadata:{role:'developer'}}),false);
 assert.equal(hasPrivateBetaAccess({id:'user',user_metadata:{role:'tester'}}),false);
});
