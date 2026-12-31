import test from 'node:test';
import assert from 'node:assert/strict';
import {unifiedDuesGroups,unifiedDuesExport,annualReviewAction,unifiedEntitlementPeriod} from '../lib/unified-leave-dues.mjs';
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

test('forwarded years have no preparation/edit action unless a separate confirmed candidate exists',()=>{
 const forwarded={year:'2023-04-01',remaining:19,taken:0,inFinance:[{id:'due',data:{net:1800}}]};
 assert.deepEqual(annualReviewAction(forwarded,{ticketAvailable:false},true),{canSend:false,forwarded:true,locked:true,canReview:false,stage:'finance'});
 assert.equal(annualReviewAction({...forwarded,taken:3},{ticketAvailable:false},true).canReview,true);
 assert.equal(annualReviewAction(forwarded,{ticketAvailable:true},false).locked,true);
 assert.equal(annualReviewAction(forwarded,{ticketAvailable:true},true).canSend,true);
 assert.equal(annualReviewAction({...forwarded,inFinance:[]},{ticketAvailable:false},true).stage,'balance');
 assert.equal(annualReviewAction({...forwarded,inFinance:[],unallocated:true},{ticketAvailable:false},true).canReview,false);
});
test('service-year display ends before the anniversary key and export keeps the actual period',()=>{
 const e={...entries[0],year:'2022-04-01',from:'2021-04-01',hireDate:'2021-04-01'};
 assert.equal(unifiedEntitlementPeriod(e),'2021-04-01 — 2022-03-31');
 assert.equal(unifiedEntitlementPeriod({...e,from:''}),'2021-04-01 — 2022-03-31');
 assert.equal(unifiedEntitlementPeriod({year:'2024-02-29',hireDate:'2020-02-29'}),'2023-02-28 — 2024-02-28');
 assert.equal(unifiedDuesExport(unifiedDuesGroups([e]))[1][3],'2021-04-01 — 2022-03-31');
});
