import test from 'node:test';
import assert from 'node:assert/strict';
import {departmentChoices,departmentNames,reviewDepartment} from '../lib/department-review.mjs';

test('all defined departments are selectable even without registered employees',()=>{
 const choices=departmentChoices();
 assert.equal(choices.length,Object.keys(departmentNames).length-1);
 for(const [key,label] of Object.entries(departmentNames))if(key!=='other')assert.ok(choices.includes(label),label);
});

test('sparse company retains its existing labels and gains every missing department',()=>{
 const existing=['أعمال العزل','السباكة والكهرباء','قسم التكييف'];
 const choices=departmentChoices(existing);
 for(const label of existing)assert.ok(choices.includes(label),label);
 for(const key of Object.keys(departmentNames).filter(k=>k!=='other'))assert.ok(choices.some(label=>reviewDepartment(label)===key),key);
 assert.equal(choices.length,12);
 assert.ok(!choices.includes('قسم السباكة والكهرباء'));
});

test('current and custom department labels remain selectable without writing or renaming records',()=>{
 const values=['قسم خاص','قسم خاص',''];
 const choices=departmentChoices(values,'قسم قديم');
 assert.ok(choices.includes('قسم خاص'));
 assert.ok(choices.includes('قسم قديم'));
 assert.equal(choices.filter(v=>v==='قسم خاص').length,1);
 assert.deepEqual(values,['قسم خاص','قسم خاص','']);
});

test('opening the catalog for a selected department retains every department across all sparse company datasets',()=>{
 const registered=['أعمال العزل','السباكة والكهرباء','قسم التكييف'];
 for(const current of ['',...registered,'المكتب الفني','قسم خاص']){
  const choices=departmentChoices(registered,current);
  for(const key of Object.keys(departmentNames).filter(k=>k!=='other'))assert.ok(choices.some(label=>reviewDepartment(label)===key),key);
  if(current)assert.ok(choices.includes(current));
 }
});
