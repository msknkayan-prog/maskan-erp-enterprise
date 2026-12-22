import {managerPayrollHandoffAccess,managerPayrollHandoffState} from './manager-payroll-handoff.mjs';

// Every authorized project manager/director (and an explicitly authorized
// finance manager) can open the same personal review workspace. The server's
// current assignment flag remains the only source of employee ownership.
export function ownManagerPayrollWorkspace(member,permission){
 return ['project_manager','projects_director','finance'].includes(member?.role)&&managerPayrollHandoffAccess(member,permission);
}
export function ownManagerPayrollRows(rows,batchFor,member){
 const review=[],history=[],seen=new Set();
 for(const row of rows){
  if(row.assigned_for_review!==true||row.data?.excluded||row.data?._deleted||row.data?._archived||seen.has(row.id))continue;
  const batch=batchFor(row);if(!batch)continue;
  seen.add(row.id);
  const state=managerPayrollHandoffState(row,batch,member?.email);
  if(state==='pending'||state==='reviewed')review.push(row);
  else history.push(row);
 }
 return {review,history};
}

// UI-only navigation: callers pass the same pre-existing access and filtered row counts.
export function payrollWorkspaceTabs({registerCount=0,managerCount=0,basketCount=0,financeCount=0,showOwnManager=false,ownManagerCount=0,showManagers=false,showBasket=false,showFinance=false,showInputs=false,reviewCount=0}={}){
 return [
  ...(showOwnManager?[{id:'own-manager',label:'موظفوني · المراجعة والإرسال',count:ownManagerCount}]:[]),
  {id:'register',label:'المسيرات والموظفون',count:registerCount},
  ...(showManagers?[{id:'managers',label:'طلبات المدراء',count:managerCount}]:[]),
  ...(showBasket?[{id:'basket',label:'سلة الاعتماد',count:basketCount}]:[]),
  ...(showFinance?[{id:'finance',label:'المالية والصرف',count:financeCount}]:[]),
  ...(showInputs||reviewCount?[{id:'inputs',label:'الاستحقاقات والمراجعة',count:reviewCount}]:[]),
  {id:'reports',label:'التقارير والتكاليف'}
 ];
}
export function payrollActiveTab(tabs,selected){
 return tabs.some(tab=>tab.id===selected)?selected:tabs[0]?.id||'register';
}
export function filterPayrollRegister(rows,search,identity,normalize){
 const query=normalize(search).trim();
 return query?rows.filter(row=>{const person=identity(row);return [person.name,person.number,person.workingCompany,row.company,row.current_employee_manager_name,row.current_project_manager_name].some(value=>normalize(value).includes(query));}):rows;
}
