import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {terminationFileProjection,terminationReviewIssue} from '../lib/termination-file.mjs';
const data={employee_id:'emp-test',date:'2027-04-04',notes:'انتهاء التكليف',handover:'تسليم العهد',resignation_id:'res-test',case_status:'draft',document_no:'TER-0001',project_id:'p-1',salary:12000,iban:'restricted',employee_snapshot:{employee_id:'emp-test',name:'موظف اختبار',code:'40190',job:'مشرف',salary:12000,bank_amount:1000,iban:'restricted'},direct_manager:{name:'مدير',email:'manager@example.test',private_finance:'restricted'},project_manager:{name:'مدير المشروع',email:'project@example.test'}};
test('authorized HR users without salary access receive all termination form fields but no financial data',()=>{
 const result=terminationFileProjection(data);
 for(const key of ['employee_id','date','notes','handover','resignation_id','case_status','document_no','project_id'])assert.equal(result[key],data[key]);
 assert.equal(result.employee_snapshot.name,'موظف اختبار');
 assert.equal(result.employee_snapshot.code,'40190');
 assert.equal(result.direct_manager.email,'manager@example.test');
 assert.equal(result.project_manager.name,'مدير المشروع');
 assert.doesNotMatch(JSON.stringify(result),/salary|iban|bank_amount|restricted/);
 assert.equal(data.employee_snapshot.salary,12000);
});
test('a snapshot referring to a different employee is never projected',()=>{
 assert.equal(terminationFileProjection({...data,employee_snapshot:{...data.employee_snapshot,employee_id:'other'}}).employee_snapshot,undefined);
});
test('approval must match the complete saved file, revision, employee, company and date',()=>{
 const row={id:'term',module:'terminations',company:'company',revision:1,data:terminationFileProjection(data)};
 assert.equal(terminationReviewIssue(row,row),'');
 assert.ok(terminationReviewIssue({...row,data:{}},row));
 assert.ok(terminationReviewIssue({...row,data:{...row.data,date:'2027-04-05'}},row));
 assert.ok(terminationReviewIssue({...row,data:{...row.data,notes:'تعديل'}},row));
 assert.ok(terminationReviewIssue({...row,data:{...row.data,date:'2027-02-30'}},row));
 assert.ok(terminationReviewIssue({...row,company:'other'},row));
 assert.ok(terminationReviewIssue({...row,revision:2},row));
 assert.ok(terminationReviewIssue(row,null));
});
test('termination projection is used before the generic no-salary blanking fallback',()=>{
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const gate=backend.indexOf("if(!permission(u,'salary_data','view'))");
 const projection=backend.indexOf("if(r.module==='terminations'&&permittedRead(u,r.module))");
 const fallback=backend.indexOf("if(!['projects','project_managers','company_profiles'].includes(r.module))return {...r,data:{}}",gate);
 assert.ok(gate>=0&&projection>gate&&fallback>projection);
 assert.match(backend,/data:terminationFileProjection\(r.data\)/);
 assert.match(ui,/terminationReviewIssue\(r,saved\)/);
 assert.match(ui,/disabled=\{saving\|\|Boolean\(issue\)\}/);
});
