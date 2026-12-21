import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalCompany} from '../lib/employee-project-company.mjs';
// Expression-level regressions against the actual source; not SQL or end-to-end tests.
const source=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
const pairs=[["master.data.working_company","master.company"],["d.working_company","employee.company"],["e.data.working_company","e.company"],["m.data.working_company","m.company"],["d.working_company","original.company"],["employeeMaster.working_company","linkedEmployee.company"],["employee.data.working_company","employee.company"]];
const A='مسكن الكيان', B='رياح الاعمار', C='المعايير العصرية';
const cases=[['ASCII spaces','   ',B,B],['Unicode spaces','\u00a0\t\n',B,B],['null',null,B,B],['undefined',undefined,B,B],['empty','',B,B],['explicit work company',A,B,A],['canonical alias',' شركة المعايير العصرية لأعمال التكييف ',B,C],['both absent',' ',' ','']];
for(const [a,b] of pairs){
 const old='canonicalCompany('+a+'||'+b+')';
 const fixed='(canonicalCompany('+a+')||canonicalCompany('+b+'))';
 for(const [label,work,company,expected] of cases)test(a+' / '+b+' / '+label,()=>{
  assert.ok(source.includes(fixed),'expected canonical fallback in payroll source');
  assert.ok(!source.includes(old),'legacy raw-value fallback remains');
  const evaluate=new Function('canonicalCompany','work','company','return '+fixed.replace(a,'work').replace(b,'company'));
  assert.equal(evaluate(canonicalCompany,work,company),expected);
 });
}
