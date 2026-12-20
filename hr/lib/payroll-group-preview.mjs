// The UI may only confirm rows whose current preview has a server-issued receipt.
export const reviewItemPayload=({row_id,batch_id,revision,batch_revision})=>({row_id,batch_id,revision,batch_revision});
export function groupReviewCandidates(queue,entries,ids){
 if(!queue?.group||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return null;
 const byId=new Map(queue.items.map(item=>[item.row_id,item]));
 const selected=ids.map(id=>byId.get(id));
 return selected.every(item=>item&&(queue.stage||!item.already_reviewed)&&entries?.[item.row_id]?.preview&&entries[item.row_id].receipt&&!entries[item.row_id].error&&!entries[item.row_id].confirmed)?selected:null;
}
export async function loadPayrollPreviewPool(items,fetchPreview,onResult,isCurrent=()=>true,concurrency=4){
 let next=0;
 async function worker(){
  while(isCurrent()&&next<items.length){
   const item=items[next++];
   let result;
   try{result=await fetchPreview(item);if(!result?.preview||!result?.receipt)throw Error('تعذر تحميل نسخة المراجعة');}
   catch(e){result={error:e?.message||'تعذر تحميل بيانات الموظف'};}
   if(isCurrent())onResult(item,result);
  }
 }
 await Promise.all(Array.from({length:Math.min(items.length,Math.max(1,concurrency))},worker));
}
