import test from 'node:test';
import assert from 'node:assert/strict';
import {savedManagerAllocation,pendingManagerAllocation} from '../lib/manager-assignment.mjs';
import {readFileSync} from 'node:fs';
test('reopening allocation restores actually saved ownership and active staff independently',()=>{
 const target='manager@example.test',other='other@example.test',company='مسكن الكيان';
 const p=(id,manager_email)=>({id,module:'projects',company,data:{manager_email}});
 const e=(id,project_id,manager_email,employment_status='active')=>({id,module:'employees',company,data:{project_id,manager_email,employment_status}});
 const rows=[p('owned',target),p('empty',target),p('other',other),p('unused',other),
  e('a','owned',target),e('b','owned',other),e('c','other',target),e('d','owned',target,'inactive'),e('f','owned',target),
  {id:'s',module:'work_suspensions',status:'approved',data:{employee_id:'f',start_date:'2020-01-01'}}];
 const saved=savedManagerAllocation(rows,target);
 assert.deepEqual(saved.ids,['owned','empty','other']);
 assert.deepEqual(saved.employeeSelections,{owned:['a'],other:['c'],empty:[]});
 assert.deepEqual(saved.transferProjects,[]);
 assert.deepEqual(savedManagerAllocation(rows,'').ids,[]);
 const selections=[{project_id:'owned',mode:'staff',employees:[{id:'a'},{id:'new'}]},{project_id:'empty',mode:'staff',employees:[]},{project_id:'other',mode:'staff',employees:[{id:'c'}]}];
 assert.deepEqual(pendingManagerAllocation(selections,saved),[{project_id:'owned',mode:'staff',employees:[{id:'new'}]}]);
 const transfer={project_id:'owned',mode:'all',employees:[{id:'a'},{id:'b'}]};
 assert.deepEqual(pendingManagerAllocation([transfer],saved),[transfer]);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/openManagerAllocation\(m=null\)[\s\S]*?\.\.\.savedManagerAllocation\(rows,email\)/);
 assert.match(ui,/pendingManagerAllocation\(desiredSelections,savedManagerAllocation\(rows,email\)\)/);
 assert.match(ui,/project_ids:changedProjectIds,employee_selections:employeeSelections/);
});
