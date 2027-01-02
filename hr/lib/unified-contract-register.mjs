// A presentation-only join. Financial contracts are authoritative once linked.
// Never merge by project name or contract number: distinct contracts can share a project.
import {sourceRowKey,contractImportColumns,importedDraft,importedStatuses} from './client-contract-import-review.mjs';
import {projectMetrics} from './contract-project-metrics.mjs';
const sourceField=(r,i)=>r.source_values?.[contractImportColumns[i]];
export const displayCompany=r=>r._financial?.company||r.review_data?.executing_company||r.company;
export function unifiedContractRows(imported=[],contracts=[],documents=[],summary=()=>({})){
 const byId=new Map(contracts.map(c=>[String(c.id),c])),sources=new Map(),aliases=new Map();
 for(const r of imported)if(r.alias_of_row!=null){const k=sourceRowKey({...r,source_row:r.alias_of_row});aliases.set(k,[...(aliases.get(k)||[]),r]);}
 const main=imported.filter(r=>r.alias_of_row==null).map(r=>({...r,aliases:aliases.get(sourceRowKey(r))||[]}));
 const result=[];
 for(const r of main){
   const id=String(r.approved_contract_id||'');
   if(['approved','linked'].includes(r.review_status)&&byId.has(id)){
     sources.set(id,[...(sources.get(id)||[]),r]);
   }else result.push(r);
 }
 const docsById=new Map();
 for(const d of documents)if(!d.deleted_at){const k=String(d.contract_id);docsById.set(k,[...(docsById.get(k)||[]),d]);}
 for(const c of byId.values()){
   const ss=sources.get(String(c.id))||[],first=ss[0],docs=docsById.get(String(c.id))||[];
   const draft={...c,executing_company:c.company,vat_rate:c.vat_rate==null?'':Number(c.vat_rate)*100};
   result.push({...first,id:'ledger:'+c.id,company:c.company,project_name:c.project_name,customer:c.customer,source_contract_no:c.contract_no,
    project_record_ids:c.project_record_id?[String(c.project_record_id)]:[],review_revision:1,review_status:c.contract_status==='archived'?'archived':ss.some(s=>s.review_status==='approved')?'approved':ss.length?'linked':'approved',
    approved_contract_id:c.id,review_data:draft,review_reasons:[],source_values:first?.source_values||{},import_documents:docs,aliases:[],_sources:ss,_financial:c,_summary:summary(c)});
 }
 return result;
}
export function groupUnifiedContracts(rows){
 const groups=new Map();
 for(const r of rows){
   const ids=[...(r.project_record_ids||[])].map(String).sort();
   const company=displayCompany(r);
   const key=JSON.stringify([company,ids.length?ids:['unassigned:'+r.id]]);
   const g=groups.get(key)||{key,company,project_name:r.project_name,project_record_ids:ids,entries:[]};
   g.entries.push(r);groups.set(key,g);
 }
 return [...groups.values()];
}
// Order actual active contract files before missing files. A reference or unrelated
// financial document is not a contract attachment.
export function contractAttachmentPriority(row){
 const docs=(row.import_documents||[]).filter(d=>!d.deleted_at);
 return docs.some(d=>d.document_type==='contract')?0:docs.some(d=>d.document_type==='contract_appendix')?1:2;
}
// Partition each project presentation group, not the underlying records. A mixed
// project may appear in multiple sections, but every contract appears exactly once.
export function prioritizeAttachedContractGroups(groups){
 const tiers=[[],[],[]];
 for(const group of groups){
  const entriesByTier=[[],[],[]];
  for(const row of group.entries)entriesByTier[contractAttachmentPriority(row)].push(row);
  entriesByTier.forEach((entries,priority)=>{
   if(entries.length)tiers[priority].push({...group,key:JSON.stringify([group.key,priority]),entries});
  });
 }
 return tiers.flat();
}
export function visibleContractGroups(groups,limit){
 const visible=[];
 let remaining=Math.max(0,limit);
 for(const group of groups){
  if(!remaining)break;
  const entries=group.entries.slice(0,remaining);
  if(entries.length)visible.push({...group,entries});
  remaining-=entries.length;
 }
 return visible;
}
export const uniqueNotes=values=>[...new Set(values.flatMap(x=>String(x??'').split(/\r?\n/)).map(x=>x.trim()).filter(Boolean))];
export function contractReviewNotes(row,readiness){
 const b=row._summary||{};
 const sourceNotes=r=>[r.review_note,r.review_data?.notes,sourceField(r,39),...(r.aliases||[]).flatMap(a=>[a.review_note,a.review_data?.notes,sourceField(a,39)])];
 const notes=row._financial?[row._financial.notes,...(row._sources||[]).flatMap(sourceNotes)]:[...sourceNotes(row),...(row.review_reasons||[])];
 if(row.review_status==='pending'&&!readiness?.ready&&readiness?.reason)notes.push(readiness.reason);
 if(row._financial&&Number(b.remaining)<-.005)notes.push('زيادة التحصيل: '+Number(-b.remaining).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س — للمراجعة المالية.');
 return uniqueNotes(notes);
}
export function unifiedContractValues(row){
 const c=row._financial,b=row._summary||{},d=c?row.review_data:importedDraft(row);
 // Draft amounts are recalculated from the reviewed inputs, never stale spreadsheet formulas.
 const number=v=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v):null;
 const round=v=>Math.round((v+Number.EPSILON)*100)/100;
 const ex=number(d.base_ex_vat),rate=number(d.vat_rate),opening=number(d.opening_received);
 const exCents=ex===null?null:Math.round(ex*100);
 const vatCents=exCents!==null&&rate!==null?Math.round(exCents*rate/100):null;
 const vat=vatCents===null?null:vatCents/100;
 const gross=exCents!==null&&vatCents!==null?(exCents+vatCents)/100:null;
 const remaining=gross!==null&&opening!==null?round(gross-opening):null;
 const draftMetrics=ex!==null?projectMetrics(d,{ex,all:gross,paid:opening}):{};
 // Missing VAT or cash does not imply a zero value.
 if(!c){
  if(gross===null)draftMetrics.earned=null;
  if(gross===null||opening===null)draftMetrics.due=null;
 }
 const progress=c?b.progress:draftMetrics.progress??(number(d.project_progress_percent));
 const status=importedStatuses[d.contract_status]||({archived:'مؤرشف'}[d.contract_status])||d.contract_status||sourceField(row,6)||'';
 return {...d,company:displayCompany(row),project_name:row.project_name,customer:d.customer||row.customer,contract_no:d.contract_no||row.source_contract_no,
  contract_status:status,base_ex_vat:c?b.ex:ex,total_inc_vat:c?b.all:gross,
  vat_amount:c?b.vat:vat,amount_paid:c?b.paid:opening,amount_remaining:c?b.remaining:remaining,project_progress_percent:progress,
  earned:c?b.earned:draftMetrics.earned,due:c?b.due:draftMetrics.due,unitCost:c?b.unitCost:draftMetrics.unitCost,maintenance:c?b.maintenance:draftMetrics.maintenance,profit:c?b.profit:draftMetrics.profit,profitPercent:c?b.profitPercent:draftMetrics.profitPercent,
  opening_received:c?b.opening:opening,new_received:c?b.newPaid:null,contract_attachment_count:(row.import_documents||[]).filter(x=>x.document_type==='contract').length};
}
