import test from 'node:test';
import assert from 'node:assert/strict';
import {isAuthorizedProjectManagerAccount} from '../lib/project-manager-roster.mjs';
import {visible,isRequestStageActor,isRequestFinanceActor} from '../lib/modules.mjs';
test('linked finance manager keeps finance access and receives only assigned staff for direct approval',()=>{
 const company='مسكن الكيان',email='altoom1900@gmail.com';
 const u={role:'finance',email,employee_id:'finance-employee',companies:'*',projects:'*',is_active:true};
 const p={id:'p',module:'projects',company,data:{manager_email:'other@example.com'}};
 const a={id:'a',module:'employees',company,data:{project_id:'p',manager_email:email}};
 const b={id:'b',module:'employees',company,data:{project_id:'p',manager_email:'other@example.com'}};
 for (const module of ['leave','advances','resignations']) for (const status of ['draft','project_manager']) {
  const ra={module,company,status,data:{employee_id:'a'}},rb={...ra,data:{employee_id:'b',direct_manager:{email}}};
  assert.equal(visible(u,ra,[p,a,b],true),true);
  assert.equal(visible(u,rb,[p,a,b],true),false);
  assert.equal(visible(u,rb,[p,a,b]),true);
 }
 assert.equal(isAuthorizedProjectManagerAccount(u),true);
 assert.equal(isAuthorizedProjectManagerAccount({...u,employee_id:null}),false);
 assert.equal(isAuthorizedProjectManagerAccount({...u,email:'other@example.com'}),false);
 assert.equal(isAuthorizedProjectManagerAccount({...u,is_active:false}),false);
 assert.equal(isRequestStageActor(u,'project_manager'),true);
 assert.equal(isRequestStageActor({...u,email:'other@example.com'},'project_manager'),false);
 assert.equal(isRequestFinanceActor(u),true);
});
