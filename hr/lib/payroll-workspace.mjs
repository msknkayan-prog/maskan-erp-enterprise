// UI-only navigation: callers pass the same pre-existing access and filtered row counts.
export function payrollWorkspaceTabs({registerCount=0,managerCount=0,basketCount=0,financeCount=0,showManagers=false,showBasket=false,showFinance=false,showInputs=false,reviewCount=0}={}){
 return [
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
