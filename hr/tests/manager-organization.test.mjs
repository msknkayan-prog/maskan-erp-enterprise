import test from 'node:test';
import assert from 'node:assert/strict';
import {organizationDirectory,organizationGroups,matchingManager,approvedPayrollNotice} from '../lib/manager-organization.mjs';
const company='مسكن الكيان',p={id:'p',module:'projects',company,data:{name:'مشروع',manager_email:'a@example.com',manager_name:'أ'}};
const employee=(id,email,extra={})=>({id,module:'employees',company,data:{name:id,job:'مراقب',project_id:'p',manager_email:email,...extra}});
test('independent manager assignment overrides project owner and is printed once',()=>{
 const a=employee('one','b@example.com'),b=employee('two','a@example.com'),c=employee('three','b@example.com',{_archived:true});
 const rows=[p,a,b,c],dir=organizationDirectory(rows,[a,b,c],[p]);
 const owner=dir.find(d=>d.email==='a@example.com'),independent=dir.find(d=>d.email==='b@example.com');
 assert.ok(!matchingManager(a,rows,owner.key));assert.ok(matchingManager(a,rows,independent.key));
 const groups=organizationGroups(rows,[a,a,b,c],independent.key);
 assert.equal(groups.length,1);assert.deepEqual(groups[0].staff.map(s=>[s.name,s.job]),[['one','مشرف']]);
});
test('no WhatsApp sharing before approval or payroll personal data in notice',()=>{
 const batch={company,status:'draft',data:{month:'2026-12',net:9000,employee_name:'private'}};
 assert.equal(approvedPayrollNotice(batch,'https://example.com'),null);
 batch.status='finance_review'; const msg=approvedPayrollNotice(batch,'https://example.com');
 assert.match(msg,/2026-12/);assert.match(msg,/https:\/\/example.com\//);assert.doesNotMatch(msg,/9000|private/);
});

test('approved notice points to exact batch without including salary data',()=>{const batch={id:'batch-123',company,status:'finance_review',data:{month:'2026-12',salary:5500}};const msg=approvedPayrollNotice(batch,'https://example.com');assert.match(msg,/payroll_batch=batch-123/);assert.doesNotMatch(msg,/5500/);assert.equal(approvedPayrollNotice({...batch,status:'draft'},'https://example.com'),null);});
