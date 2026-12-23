import test from 'node:test';
import assert from 'node:assert/strict';
import {financeApprovedUnpaidRows} from '../lib/dashboard-follow-up.mjs';
const row=(id,extras={},meta={})=>({id,revision:4,status:'draft',data:{net:100,individual_finance_approved_at:'2026-12-23',individual_finance_approved_revision:4,...extras},...meta});
const batch={status:'draft',revision:5,data:{}};
test('current financial approval only, paid, stale, held, excluded and duplicate rows omitted',()=>{
 const current=row('current'),pending=row('pending',{individual_finance_approved_at:null}),stale=row('stale',{individual_finance_approved_revision:3});
 assert.deepEqual(financeApprovedUnpaidRows([current,current,pending,stale,row('paid',{paid_at:'today'}),row('excluded',{excluded:true}),row('deleted',{_deleted:true}),row('archived',{_archived:true}),row('held',{}, {payroll_return_hold:true}),row('inactive',{}, {payroll_employee_eligible:false}),row('zero',{net:0}),row('paid-status',{}, {status:'paid'})],()=>batch).map(r=>r.id),['current']);
});
test('valid batch finance approval is included, stale or paid batch is excluded',()=>{
 const r=row('batch',{individual_finance_approved_at:null});
 const approved={status:'finance_approved',revision:5,data:{finance_approved_at:'today',finance_approved_revision:5}};
 assert.deepEqual(financeApprovedUnpaidRows([r],()=>approved),[r]);
 assert.deepEqual(financeApprovedUnpaidRows([r],()=>({...approved,revision:6})),[]);
 assert.deepEqual(financeApprovedUnpaidRows([r],()=>({...approved,status:'paid'})),[]);
 assert.deepEqual(financeApprovedUnpaidRows([row('a')],()=>null),[]);
});
