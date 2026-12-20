// Explicit, revision-bound selection: never implicitly include a ready row.
export function payrollSelectionKey(row){return JSON.stringify([row.id,row.data?.batch_id,row.revision]);}
export function selectedReviewedPayroll(ready,selection){const keys=new Set(selection||[]);return ready.filter(row=>keys.has(payrollSelectionKey(row)));}
export function togglePayrollSelection(selection,row,checked){const key=payrollSelectionKey(row),keys=new Set(selection||[]);if(checked)keys.add(key);else keys.delete(key);return [...keys];}
export function selectAllReviewedPayroll(ready){return ready.map(payrollSelectionKey);}
export function managerProfileFieldEnabled(row,key,permission,fields){
 return row?.can_edit_employee_profile===true&&fields.some(([field])=>field===key)&&(key!=='name'||permission('employee_name','edit'))&&(key!=='employment_status'||row.can_edit_employee_status===true&&permission('employee_status','edit'));
}
