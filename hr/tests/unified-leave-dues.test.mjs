import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedDuesGroups,unifiedDuesExport} from '../lib/unified-leave-dues.mjs';
const base={company:'مسكن',companyKey:'maskan',name:'موظف',employeeId:'e1',code:'001',year:'2026-04-01'};
const entries=[
 {...base,key:'year:1',kind:'year',stage:'balance',balance:22.69,work:false},
 {...base,key:'due:1',kind:'statement',stage:'returned',net:2500,reason:'تصحيح الراتب',work:true},
 {...base,key:'due:1',kind:'statement',stage:'returned',net:2500,work:true},
 {...base,key:'due:2',kind:'statement',stage:'finance',net:1800,work:false},
 {...base,key:'due:3',kind:'statement',stage:'paid',net:6000,work:false},
 {...base,key:'due:4',kind:'statement',stage:'approved',net:700,work:false},
 {...base,company:'رياح',companyKey:'reh',key:'due:5',kind:'statement',stage:'paid',net:100}
];
test('one employee/company group, no duplicate dues, distinct years and historical records',()=>{
 const groups=unifiedDuesGroups(entries);assert.equal(groups.length,2);assert.equal(groups.flatMap(g=>g.entries).length,6);
 assert.equal(groups.flatMap(g=>g.entries).filter(e=>e.key==='due:1').length,1);
 assert.equal(unifiedDuesExport(groups).length,7);
});
test('returned is not draft and waiting/paid are outside GM work',()=>{
 const work=unifiedDuesGroups(entries,'work').flatMap(g=>g.entries);assert.deepEqual(work.map(e=>e.key),['due:1']);
 assert.equal(unifiedDuesGroups(entries,'returned','تصحيح').flatMap(g=>g.entries).length,1);
 assert.equal(unifiedDuesGroups(entries,'finance').flatMap(g=>g.entries)[0].net,1800);
 assert.equal(unifiedDuesGroups(entries,'paid').flatMap(g=>g.entries).length,2);
 assert.equal(unifiedDuesGroups(entries,'balance').flatMap(g=>g.entries)[0].balance,22.69);
});
