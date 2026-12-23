import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entitlementRounding,wholeRiyalPayout,validateEntitlementRounding} from '../lib/financial-entitlement-rounding.mjs';
test('nearest whole SAR only after the precise final entitlement calculation',()=>{
 assert.deepEqual(entitlementRounding(3377.62),{net:3378,entitlement_rounding:{policy:'nearest_riyal',net_before:3377.62,adjustment:.38}});
 assert.deepEqual(entitlementRounding(1863.57),{net:1864,entitlement_rounding:{policy:'nearest_riyal',net_before:1863.57,adjustment:.43}});
 assert.equal(entitlementRounding(100.49).net,100);
 assert.equal(entitlementRounding(100.50).net,101);
 assert.deepEqual(entitlementRounding(100),{net:100,entitlement_rounding:null});
 assert.equal(entitlementRounding(0).net,0);
});
test('leave entitlement and settlement round the final net once and preserve the input components',()=>{
 const leave={salary_basis:5500,days:7,travel_amount:200,other_amount:0,deductions:50};
 const data={...leave,...entitlementRounding(leave.salary_basis/30*leave.days+leave.travel_amount-leave.deductions)};
 assert.equal(data.net,1433);
 assert.deepEqual(Object.fromEntries(Object.keys(leave).map(k=>[k,data[k]])),leave);
 assert.equal(validateEntitlementRounding(data),true);
 assert.equal(entitlementRounding(3210.72-210.37).net,3000);
 assert.equal(entitlementRounding(3210.72-210.37).entitlement_rounding.net_before,3000.35);
});
test('no invalid or negative payout, or mismatched rounding records',()=>{
 for(const invalid of [NaN,Infinity,-1,null,undefined,'',false])assert.throws(()=>entitlementRounding(invalid));
 assert.equal(validateEntitlementRounding({net:1433.33}),false);
 const d=entitlementRounding(1433.33);
 assert.equal(validateEntitlementRounding(d),true);
 assert.equal(validateEntitlementRounding({...d,net:1434}),false);
 assert.equal(validateEntitlementRounding({...d,entitlement_rounding:{...d.entitlement_rounding,adjustment:.67}}),false);
});
test('whole payout also requires bank plus cash to match; rejects existing fractional or missing values',()=>{
 assert.equal(wholeRiyalPayout({net:3378,bank_amount:0,cash_amount:3378},true),true);
 assert.equal(wholeRiyalPayout({net:3378,bank_amount:0.42,cash_amount:3377.58},true),false);
 assert.equal(wholeRiyalPayout({net:3378,bank_amount:0,cash_amount:3377},true),false);
 assert.equal(wholeRiyalPayout({net:3378,bank_amount:null,cash_amount:3378},true),false);
});
test('server uses the rounding rule for leave dues and settlements, and rejects unreviewed fractional payroll at finance boundaries',()=>{
 const e=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),p=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 assert.match(e,/Object.assign\(data,entitlementRounding\(Number\(data.salary_basis\)/);
 assert.match(e,/Object.assign\(data,entitlementRounding\(Number\(data.amount\)-Number\(data.deductions\)/);
 assert.match(e,/validateEntitlementRounding\(details\)/);
 assert.match(p,/!adjusting&&month>='2026-12'&&!wholeRiyalPayout\(d,true\)/);
 assert.match(p,/!wholeRiyalPayout\(row.data,true\)/);
});
