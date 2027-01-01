import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialStructuralContract,structuralTotals,structuralValues,projectFields,partyFields} from '../lib/structural-contract.mjs';
const form=()=>({...initialStructuralContract(),...Object.fromEntries([...projectFields,...partyFields].map(([k])=>[k,'بيانات اختبار'])),area:'531.31',rate:'110.07',stopDays:'3',TAX_TERMS:'غير شامل الضريبة'});
test('13 stages total 100% and allocated halalas are exact',()=>{const f=form(),t=structuralTotals(f);assert.equal(f.payments.length,13);assert.equal(f.payments.reduce((a,b)=>a+Number(b.percent),0),100);assert.equal(t.estimate,Math.round(110.07*531.31*100));assert.equal(t.amounts.reduce((a,b)=>a+b,0),t.estimate);assert(t.amounts.every(n=>n>=0));});
test('reject invalid schedule and missing area or ambiguous interruption',()=>{let f=form();f.payments[0].percent='8';assert.throws(()=>structuralTotals(f),/100%/);f=form();f.area='';assert.throws(()=>structuralTotals(f));f=form();f.stopDays='';assert.throws(()=>structuralValues(f));});
test('all 68 named template markers generated; no fixed historical data',()=>{const v=structuralValues(form());assert.equal(Object.keys(v).length,68);assert.equal(v.PCT1,'7%');assert.equal(v.PCT13,'8%');assert.equal(v.FIRST,'بيانات اختبار');assert(v.AMT13);});
