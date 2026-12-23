// Selection is revision-bound and accepts only currently eligible deduction rows.
const keyFor=row=>row.id+'@'+row.revision;
export function financeDeductionSelectedRows(items,selection){
 const keys=new Set(selection),seen=new Set();
 return items.filter(i=>i.canApprove&&keys.has(keyFor(i.row))&&!seen.has(keyFor(i.row))&&seen.add(keyFor(i.row))).map(i=>i.row);
}
export function financeDeductionSelection(selection,items,checked){
 const keys=new Set(selection);
 for(const item of items)if(item.canApprove){const key=keyFor(item.row);if(checked)keys.add(key);else keys.delete(key);}
 return [...keys];
}
