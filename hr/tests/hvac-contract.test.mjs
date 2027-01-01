import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contractTotals,initialContract,contractValues,textFields,fillContractXml} from '../lib/hvac-contract.mjs';
function sample(){
 const f=initialContract();for(const [key] of textFields)f[key]='تجربة & بيانات';f.net='100000.03';return f;
}
test('contract totals sum exactly, including residual halalas',()=>{
 const f=sample();const t=contractTotals(f);assert.equal(t.total,11500003);assert.equal(t.amounts.reduce((a,b)=>a+b,0),t.total);
 assert.equal(t.vat,1500000);
 assert.equal(t.amounts.reduce((a,b)=>a+b,0),t.total);
});
test('rejects inconsistent days, proportions, missing values',()=>{
 const f=sample();f.payments[0].days='11';assert.throws(()=>contractValues(f),/مجموع أيام/);
 f.payments[0].days='10';f.payments[0].percent='29';assert.throws(()=>contractValues(f),/100/);
 f.payments[0].percent='30';f.CLIENT='';assert.throws(()=>contractValues(f),/الطرف الأول/);
});
test('template keys are resolved and XML safely escaped',()=>{
 const f=sample(),v=contractValues(f),xml=Object.keys(v).map(k=>'{{'+k+'}}').join(' ');
 assert.equal(Object.keys(v).length,55);const out=fillContractXml(xml,v);assert.match(out,/&amp;/);assert.doesNotMatch(out,/\{\{/);
 assert.throws(()=>fillContractXml(xml+' {{UNKNOWN}}',v));
});
