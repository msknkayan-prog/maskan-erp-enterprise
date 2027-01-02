// @ts-nocheck
'use client';
import {canonicalFinancialCustomerSave,customerMatchesQuery} from '../lib/customer-names.mjs';
import {customerStatementOptions,customerStatementData,buildCustomerStatementHtml} from '../lib/customer-account-statement.mjs';
import {companyOfficialName,companyLogoPath} from '../lib/company-brand.mjs';
import {installSinglePagePrint} from '../lib/single-page-print.mjs';
import {filterImportedContractGroups} from '../lib/contract-search.mjs';
import {uploadContractAttachment,handleAttachmentDownload} from '../lib/contract-attachment-upload.mjs';
import {Fragment,useEffect,useMemo,useRef,useState} from 'react';
import ContractAppendixCell from './contract-appendix-cell';
import ContractAttachmentActions from './contract-attachment-actions';
import ContractAddendumSection from './contract-addendum-section';
import {unifiedContractRows,groupUnifiedContracts,prioritizeAttachedContractGroups,visibleContractGroups,displayCompany,contractReviewNotes,unifiedContractValues} from '../lib/unified-contract-register.mjs';
import {buildContractsXlsx,contractColumns} from '../lib/client-contracts-xlsx.mjs';
import {scopeContains,groupImportedContracts,contractImportColumns,sourceRowKey,importedDraft,importedDraftFields,importedReviewPermissions,importedReviewCanArchive,importedContractTypes,importedUnitTypes,importedStatuses,validateImportedDraft,roundFinancial,importReviewReadiness} from '../lib/client-contract-import-review.mjs';

/* Pin the first three visual RTL columns. Explicit classes are necessary because
   grouped project/company cells span multiple rows; nth-child would pin the wrong cells. */
const pinnedColumnsCss=`
.cf-import-pinned {
 --cf-pin-select-width:42px; --cf-pin-project-width:210px; --cf-pin-company-width:100px;
 --cf-pin-project-right:42px; --cf-pin-company-right:252px;
}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > :is(.cf-pin-select,.cf-pin-project,.cf-pin-company) {
 position:sticky; box-sizing:border-box; white-space:normal!important;
 overflow-wrap:anywhere!important; word-break:normal!important;
}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > .cf-pin-select {
 right:0; width:var(--cf-pin-select-width); min-width:var(--cf-pin-select-width); max-width:var(--cf-pin-select-width)!important;
 text-align:center;
}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > .cf-pin-project {
 right:var(--cf-pin-project-right); width:var(--cf-pin-project-width); min-width:var(--cf-pin-project-width); max-width:var(--cf-pin-project-width)!important;
}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > .cf-pin-company {
 right:var(--cf-pin-company-right); width:var(--cf-pin-company-width); min-width:var(--cf-pin-company-width); max-width:var(--cf-pin-company-width)!important;
 box-shadow:-4px 0 6px -4px rgba(40,56,49,.45);
}
.cf-import-pinned > table > tbody > .cf-contract-summary-row > :is(.cf-pin-select,.cf-pin-project,.cf-pin-company) {z-index:1}
.cf-import-pinned > table > thead > tr > :is(.cf-pin-select,.cf-pin-project,.cf-pin-company) {z-index:3}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > :is(.cf-pin-select,.cf-pin-project) > .cf-contract-inline {
 display:flex!important; flex-wrap:wrap!important; width:100%!important; max-width:100%!important; gap:4px!important; white-space:normal!important;
}
.client-finance .cf-import-pinned > table > :is(thead,tbody) > tr > .cf-pin-project > .cf-contract-inline > :is(strong,small) {
 white-space:normal!important; overflow-wrap:anywhere!important; max-width:100%!important;
}
.client-finance .cf-import-pinned > table > thead > tr > .cf-pin-select > label {font-size:11px;line-height:1.2}
.client-finance .cf-import-pinned .cf-project-contract-options {width:100%;max-width:100%;font-size:11px;white-space:normal;text-align:start}
.client-finance .cf-import-pinned .cf-project-contract-options > summary {cursor:pointer;color:#6c5325;font-weight:700;line-height:1.4;padding:3px 4px}
.client-finance .cf-import-pinned .cf-project-contract-option {display:flex;flex-wrap:wrap;gap:4px;padding:5px 0;border-top:1px solid #e5decf}
.client-finance .cf-import-pinned .cf-project-contract-option > small {display:block;width:100%;white-space:normal;overflow-wrap:anywhere}
.client-finance .cf-unified-register .cf-import-pinned .cf-project-contract-option .cf-contract-row-actions {min-width:0!important;max-width:100%!important;width:100%;white-space:normal!important}
.client-finance .cf-import-pinned .cf-project-contract-option button {font-size:11px!important;padding:3px 5px!important;white-space:normal!important}

`;

const field=(row,index)=>row.source_values?.[contractImportColumns[index]];
const fmt=(value,index)=>{
 if(value===null||value===undefined||value==='')return 'غير مسجل';
 if(typeof value==='number'){
  if([14,26].includes(index))return (value*100).toLocaleString('en-US',{maximumFractionDigits:4})+'%';
  return value.toLocaleString('en-US',{maximumFractionDigits:8});
 }
 return String(value);
};
const money=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?'غير مسجل':Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const stateKey=r=>r.review_status==='archived'?'archived':r.review_status==='approved'?'approved':r.review_status==='linked'?'linked':Number(r.review_revision)>0?'draft':'pending';
const stateLabels={ready:'جاهز للاعتماد',pending:'قيد المراجعة',draft:'مسودة محفوظة',approved:'معتمد ماليًا',linked:'مرتبط بعقد قائم',archived:'العقود المحذوفة'};
const stateColors={ready:['#dceee2','#22593b'],pending:['#fff3da','#875d21'],draft:['#eaf0f6','#37536b'],approved:['#dceee2','#22593b'],linked:['#e6eee7','#31593f'],archived:['#f5e9e8','#8a3732']};
const statusBadge=(row,ready=false)=>{const k=ready?'ready':stateKey(row),c=stateColors[k];return <span style={{display:'inline-block',padding:'3px 5px',borderRadius:4,background:c[0],color:c[1],fontWeight:600,whiteSpace:'nowrap'}}>{row._financial&&k==='approved'&&!row._sources?.length?'مسجل ماليًا':stateLabels[k]}</span>};
const fieldSets=[
 ['بيانات العقد والمشروع',importedDraftFields.slice(0,8)],
 ['المبالغ والرصيد الافتتاحي',importedDraftFields.slice(8,14)],
 ['بيانات التنفيذ والتكاليف',importedDraftFields.slice(14,24)],
 ['بيانات العميل والمستندات',importedDraftFields.slice(24).filter(([key])=>key!=='contract_addendum')]
];
const laterReviewNote=value=>String(value||'').split(/\r?\n/).find(line=>/^(مراجعة لاحقة مطلوبة:|مراجعة إلزامية قبل المطالبة:|مراجعة لاحقة:|مراجعة مالية مطلوبة:)/.test(line.trim()))||'';
const amountStyle={whiteSpace:'nowrap',fontVariantNumeric:'tabular-nums',textAlign:'center'};
const noteStyle={color:'#a61b1b',fontWeight:600,whiteSpace:'normal',overflowWrap:'anywhere'};
// Short visible labels; the full meaning remains available as an accessible title.
const baseHeaders=[
 ['المشروع','المشروع المعتمد','identity'],['الشركة','الشركة المنفذة','identity'],['العميل','اسم العميل','identity'],['رقم العقد','رقم العقد','identity'],
 ['العقود','ملفات العقد الأساسي','documents'],['ملحق العقد','ملفات ملحقات العقد','documents'],['تصنيف العقد','تصنيف العقد','identity'],['مدير المشروع','مدير المشروع','identity'],
 ['المراجعة','حالة مراجعة العقد','review'],['الملاحظات','ملاحظات المراجعة','review'],
 ['قبل الضريبة (ر.س)','قيمة العقد قبل الضريبة (ر.س)','money'],['شامل الضريبة (ر.س)','إجمالي العقد شامل الضريبة (ر.س)','money'],['المحصّل (ر.س)','إجمالي المبلغ المحصّل (ر.س)','money'],['المتبقي (ر.س)','المتبقي من العقد (ر.س)','money'],['الإنجاز %','نسبة الإنجاز الفعلية %','money']
];
const extraColumns=[
 ['proposed_project_name','الاسم المقترح',null,'اسم المشروع المقترح'],['department','القسم'],['proposed_department','القسم المقترح'],['contract_status','حالة المشروع'],['site_location','الموقع',null,'مكان المشروع'],['site_engineer','مهندس الموقع'],
 ['signed_date','التوقيع',null,'تاريخ توقيع العقد'],['start_date','البداية',null,'تاريخ بداية المشروع'],['end_date','النهاية',null,'تاريخ نهاية المشروع'],['closure_date','الإغلاق',null,'تاريخ إغلاق المشروع'],
 ['unit_count','الوحدات',null,'عدد الوحدات'],['unit_type','نوع الوحدة'],['opening_received','الافتتاحي (ر.س)','money','الرصيد الافتتاحي المحصّل (ر.س)'],['opening_received_date','تاريخ الرصيد',null,'تاريخ الرصيد الافتتاحي'],['new_received','دفعات جديدة (ر.س)','money','الدفعات المحصلة الجديدة (ر.س)'],
 ['earned','المستحق (ر.س)','money','مبلغ الإنجاز المستحق (ر.س)'],['due','المتبقي المستحق (ر.س)','money','المتبقي المستحق حسب الإنجاز (ر.س)'],['unitCost','تكلفة الوحدة (ر.س)','money'],['actual_project_cost','التكلفة الفعلية (ر.س)','money','التكلفة الفعلية قبل الضريبة (ر.س)'],
 ['maintenance_percent','الصيانة %','percent','نسبة خصم الصيانة %'],['maintenance','خصم الصيانة (ر.س)','money'],['profit','الربح المتوقع (ر.س)','money','صافي الربح المتوقع (ر.س)'],['profitPercent','الربح/التكلفة %','percent','نسبة الربح إلى التكلفة %']

];
const hiddenDateColumns=new Set(['signed_date','start_date','end_date','closure_date']);
const textValue=v=>v===null||v===undefined||v===''?'—':String(v);
// Format displayed ratios only; retain the exact maintenance rate and original values for editing and Excel.
const percentText=(value,exact=false)=>value===null||value===undefined||value===''||!Number.isFinite(Number(value))?'—':Number(value).toLocaleString('en-US',{minimumFractionDigits:exact?2:0,maximumFractionDigits:2,useGrouping:false})+'%';
function RowText({value,className=''}){const text=textValue(value);return <span className={'cf-register-row-text '+className} title={text}>{text}</span>}

function NotesCell({notes}){if(!notes.length)return <small>—</small>;const caption=(notes.length>1?notes.length+' ملاحظات · ':'')+notes[0];return <div className="cf-register-notes" style={noteStyle}><details><summary className="cf-register-note-summary" title={caption}>{caption}</summary><ul style={{paddingInlineStart:18,margin:'4px 0'}}>{notes.map((note,i)=><li key={i} style={noteStyle}>{note}</li>)}</ul></details></div>}

function ImportedDetails({row,alias=false}){
 return <div className="cf-contract-source-panel" style={{margin:'10px 0',padding:12,border:'1px solid #d9d2bb',borderRadius:8,background:'#fff'}}>
  <strong>{alias?'اسم بديل محفوظ — لا يضاف كعقد مستقل':'سجل المصدر الأصلي'} · الصف {row.source_row}</strong>
  <div className="cf-contract-source-reasons" style={noteStyle}>{(row.review_reasons||[]).map(reason=><span key={reason}>{reason}</span>)}</div>
  <div style={noteStyle}><NotesCell notes={contractReviewNotes(row)}/></div>
  <div className="cf-table cf-contract-horizontal cf-contract-source-scroll" aria-label="جميع حقول المصدر الأصلي"><table><thead><tr>{contractImportColumns.map(name=><th key={name}>{name}</th>)}</tr></thead><tbody><tr>{contractImportColumns.map((name,i)=><td key={name}>{fmt(row.source_values?.[name],i)}</td>)}</tr></tbody></table></div>
 </div>;
}
function ReviewEditor({row,projects,contracts,permission,user,companyOptions,onClose,onReload,onApproved}){
 const [draft,setDraft]=useState(()=>importedDraft(row)),[note,setNote]=useState(row.review_note||''),[revision,setRevision]=useState(Number(row.review_revision)||0),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[existing,setExisting]=useState('');
 const [docs,setDocs]=useState(row.import_documents||[]);
 const reference=String(draft.contract_attachment_reference||'').trim();
 const refUrl=(()=>{try{const url=new URL(reference);return url.protocol==='https:'?url.href:''}catch{return ''}})();
 const upload=async (files,docType)=>{
  if(!permission.edit||busy||!files.length)return;
  setBusy(true);setError('');setNotice('');
  try{for(const file of files){
   const p=new URLSearchParams({action:'upload_import_review',review_id:row.id,name:file.name,document_type:docType});
   const j=await uploadContractAttachment(file,p);
   setDocs(prev=>prev.some(x=>x.id===j.document.id)?prev:[...prev,j.document]);
  }setNotice('تم حفظ المرفقات. ستنتقل مع العقد عند الاعتماد.');}
  catch(e){setError(e.message||'تعذر رفع المرفق');}finally{try{await onReload()}finally{setBusy(false)}}
 };
 const removeDoc=async id=>{
  if(!permission.edit||busy||!window.confirm('حذف المرفق من سلة المراجعة؟ لن يُحذف العقد أو بياناته.'))return;
  setBusy(true);setError('');
  try{const r=await fetch('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete_import_review_document',review_id:row.id,document_id:id})});const j=await r.json();if(!r.ok)throw Error(j.error);setDocs(prev=>prev.filter(d=>d.id!==id));await onReload()}catch(e){setError(e.message)}finally{setBusy(false)}
 };
 const executingCompany=draft.executing_company||row.company;
 const projectChoices=[...projects.values()].filter(p=>scopeContains(user.projects,String(p.id))&&(p.company===executingCompany||p.data?._shared_companies?.includes(executingCompany))).map(p=>({id:String(p.id),p})).sort((a,b)=>String(a.p.data?.name||'').localeCompare(String(b.p.data?.name||''),'ar'));
 const selectedProject=projects.get(String(draft.project_record_id));
 const incompatible=!!draft.project_record_id&&!projectChoices.some(x=>x.id===String(draft.project_record_id));
 const candidates=contracts.filter(c=>c.company===executingCompany&&(draft.project_record_id?[String(draft.project_record_id)]:row.project_record_ids.map(String)).includes(String(c.project_record_id||'')));
 const activeCandidates=candidates.filter(c=>c.contract_status!=='archived');
 const hasAmount=draft.base_ex_vat!==''&&draft.vat_rate!==''&&Number.isFinite(Number(draft.base_ex_vat))&&Number.isFinite(Number(draft.vat_rate));
 const gross=hasAmount?roundFinancial(Number(draft.base_ex_vat)*(1+Number(draft.vat_rate)/100)):null;
 const received=draft.opening_received!==''&&Number.isFinite(Number(draft.opening_received))?Number(draft.opening_received):null;
 const remaining=gross!=null&&received!=null?roundFinancial(gross-received):null;
 const change=(key,value)=>{setDraft(d=>({...d,[key]:value}));setDirty(true);setNotice('');setError('')};
 const changeCompany=value=>{setDraft(d=>{const p=projects.get(String(d.project_record_id));return {...d,executing_company:value,project_record_id:p&&(p.company===value||p.data?._shared_companies?.includes(value))?d.project_record_id:''};});setExisting('');setDirty(true);setNotice('');setError('');};
 const request=async(action,extra={})=>{
  setBusy(true);setError('');setNotice('');
  try{
   const response=await fetch('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(canonicalFinancialCustomerSave({action,review_id:row.id,expected_revision:revision,review_note:note,...extra})),signal:AbortSignal.timeout(45000)});
   const result=await response.json();if(!response.ok)throw Error(result.error||'تعذر حفظ المعاملة');
   if(action==='save_import_review'){setRevision(result.revision);setDirty(false);setNotice('تم حفظ مسودة العقد؛ يمكنك استكمال البيانات واعتمادها.');await onReload();}
   else {await onReload();onApproved(result.id);onClose();}
  }catch(e){setError(e.name==='TimeoutError'?'انتهت مهلة الطلب. أعد تحميل السجل للتحقق من نتيجة الحفظ قبل تكرار العملية.':e.message)}finally{setBusy(false)}
 };
 const submit=async e=>{e.preventDefault();if(busy||!permission.edit)return;await request('save_import_review',{draft})};
 const approve=async()=>{
  if(busy||!permission.approve)return;
  if(!docs.some(d=>d.document_type==='contract')){setError('أرفق نسخة العقد الأساسية أولًا.');return;}
  if(dirty||revision<1){setError('احفظ مسودة العقد أولًا ثم اعتمدها.');return}
  try{validateImportedDraft(draft,row,new Date(Date.now()+3*3600000).toISOString().slice(0,10),projectChoices.map(p=>p.id));if(!note.trim())throw Error('اكتب ملاحظة مراجعة العقد');}catch(e){setError(e.message);return}
  if(!window.confirm('اعتماد عقد '+draft.contract_no+' لشركة '+executingCompany+' بقيمة '+money(gross)+' ر.س شامل الضريبة ورصيد افتتاحي '+money(received)+' ر.س؟ سيضاف إلى السجل المالي، ولا تُصدر مطالبة أو سند صرف تلقائيًا.'))return;
  await request('approve_import_review',{confirmed:true});
 };
 const link=async()=>{
  if(!permission.approve||busy||!existing)return;
   if(dirty){setError('احفظ مسودة العقد وبيانات الملحق أولًا ثم اربط السجل.');return;}
  if(!note.trim()){setError('اكتب سبب ربط سجل المصدر بالعقد القائم.');return}
  const c=activeCandidates.find(x=>x.id===existing);if(!c)return;
  if(!window.confirm('ربط سجل المصدر بالعقد القائم '+c.contract_no+' دون تغيير مبالغ العقد أو إنشاء عقد آخر؟'))return;
  await request('link_import_review',{existing_contract_id:existing,confirmed:true});
 };
 const requiredKeys=new Set(['customer','contract_no','contract_type','contract_status','signed_date','start_date','end_date','project_manager','base_ex_vat','vat_rate','opening_received']);
 const input=([key,label,type,,max])=>{
  const list=type==='type'?importedContractTypes.map(x=>[x,x]):type==='status'?Object.entries(importedStatuses):type==='unit'?importedUnitTypes.map(x=>[x,x]):null;
  const disabled=!permission.edit||busy;
  return <label key={key} style={type==='textarea'?{gridColumn:'1/-1'}:undefined}>{label}{requiredKeys.has(key)?' *':''}
   {list?<select value={draft[key]??''} disabled={disabled} onChange={e=>change(key,e.target.value)}><option value="">غير محدد</option>{list.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>:type==='textarea'?<textarea value={draft[key]??''} maxLength={max} disabled={disabled} onChange={e=>change(key,e.target.value)} rows={2}/>:<input type={type==='number'?'number':type==='date'?'date':'text'} value={draft[key]??''} maxLength={type==='text'?max:undefined} min={type==='number'?(key==='unit_count'?1:0):undefined} max={type==='number'?max:undefined} step={type==='number'?(key==='unit_count'?'1':'any'):undefined} disabled={disabled} onChange={e=>change(key,e.target.value)}/>}
  </label>;
 };
 return <div className="cf-overlay" role="presentation"><div className="cf-modal" role="dialog" aria-modal="true" aria-label="مراجعة واعتماد العقد المستورد" style={{width:'min(1120px,96vw)',maxWidth:'96vw',maxHeight:'90vh',overflowY:'auto',padding:18}}>
  <div className="cf-head" style={{position:'sticky',top:0,background:'#fff',zIndex:3}}><div><h3>مراجعة واعتماد العقد المستورد</h3><small>{row.project_name} · {row.company} · الصف {row.source_row}</small></div><button type="button" disabled={busy} onClick={onClose}>إغلاق</button></div>
  <div className="cf-preview">الحقول المميزة بـ * إلزامية للاعتماد. لا تُعدّل بيانات ملف المصدر، ولا تخصيصات الموظفين أو المشاريع. مبالغ التحصيل السابقة تسجل كرصد افتتاحي فقط بعد تأكيد تاريخ الرصيد.</div>
  {error&&<div role="alert" className="cf-alert" style={{margin:'10px 0'}}>{error}</div>}{notice&&<div role="status" className="cf-ok">{notice}</div>}
  <form onSubmit={submit} noValidate>
   <div className="cf-form" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10,margin:'14px 0'}}>
    <label>الشركة المنفذة *<select value={executingCompany} disabled={!permission.edit||busy} onChange={e=>changeCompany(e.target.value)}>{[...new Set([executingCompany,...companyOptions])].map(c=><option key={c} value={c}>{c}</option>)}</select><small>شركة المصدر الأصلية: {row.company}</small></label><label>المشروع المركزي المرتبط *<select value={draft.project_record_id||''} disabled={!permission.edit||busy} onChange={e=>{change('project_record_id',e.target.value);setExisting('')}}><option value="">اختر رمز المشروع المرتبط</option>{incompatible&&<option value={draft.project_record_id}>غير متاح للشركة · {selectedProject?.data?.name||row.project_name}</option>}{projectChoices.map(({id,p})=><option key={id} value={id}>{p?.code||p?.data?.code||id.slice(0,8)} — {p?.data?.name||row.project_name}</option>)}</select></label>
    <label>المدير الحالي حسب سجل المشروع<input readOnly value={selectedProject?.data?.manager_name||selectedProject?.data?.project_manager_name||'غير مسجل'}/></label>
   </div>{incompatible&&<div role="alert" className="cf-alert">المشروع الحالي غير متاح للشركة المختارة. اختر الشركة الصحيحة أو مشروعًا متاحًا؛ لن تتغير تخصيصات الموظفين.</div>}
   {fieldSets.map(([label,fields])=><Fragment key={label}><div style={{border:'1px solid #deddd3',borderRadius:8,marginBottom:12,padding:12}}><h4 style={{margin:'0 0 10px',color:'#285143'}}>{label}</h4><div className="cf-form" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:10}}>{fields.map(input)}</div></div>{label==='المبالغ والرصيد الافتتاحي'&&<ContractAddendumSection value={draft.contract_addendum} onChange={value=>change('contract_addendum',value)} documents={docs} review editable={permission.edit} disabled={busy} onUpload={files=>upload(files,'contract_appendix')} onDelete={file=>removeDoc(file.id)} onError={setError}/>}</Fragment>)}
   <div style={{border:'1px solid #d9d2bb',borderRadius:8,padding:12,marginBottom:12}}><h4 style={{margin:'0 0 8px'}}>مرفقات العقد الفعلية — العقد الأساسي ({docs.filter(d=>d.document_type==='contract'&&!d.deleted_at).length})</h4><p>ترفع نسخة العقد الأساسي هنا قبل الاعتماد؛ تُرفع الملاحق في قسمها المستقل. لا يعتبر رابط المصدر ملفًا محفوظًا.</p>{refUrl&&<p><a href={refUrl} target="_blank" rel="noopener noreferrer">فتح مرجع المرفق الأصلي</a></p>}{permission.edit&&<div className="cf-controls" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}}><label>إرفاق العقد الأساسي (مطلوب)<input type="file" accept=".pdf,.png,.jpg,.jpeg" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';upload(files,'contract')}}/></label></div>}{docs.some(d=>d.document_type==='contract'&&!d.deleted_at)?<ul style={{paddingInlineStart:22}}>{docs.filter(d=>d.document_type==='contract'&&!d.deleted_at).map(d=><li key={d.id}><ContractAttachmentActions document={d} review onError={setError} onDelete={permission.edit?file=>removeDoc(file.id):null} deleteDisabled={busy}/> · {d.document_type==='contract'?'عقد أساسي':'ملحق'}</li>)}</ul>:<small>لم يرفع أي مستند بعد.</small>}</div>
   <div className="cf-brief" style={{marginTop:10}}><div><small>إجمالي العقد المحسوب شامل الضريبة</small><strong dir="ltr">{money(gross)}</strong></div><div><small>المحصل سابقًا</small><strong dir="ltr">{money(received)}</strong></div><div><small>المتبقي المحسوب قبل أي مطالبات جديدة</small><strong dir="ltr">{money(remaining)}</strong></div></div>
   <label style={{display:'grid',gap:5,margin:'12px 0'}}>ملاحظة المراجعة / سبب الاعتماد أو الربط<textarea value={note} onChange={e=>setNote(e.target.value)} disabled={busy} rows={3} maxLength={3000} style={noteStyle}/></label>
   <div className="cf-actions" style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}>{permission.edit&&<button type="submit" className="cf-primary" disabled={busy}>{busy?'جارٍ التنفيذ…':'حفظ مسودة العقد'}</button>}{permission.approve&&<button type="button" disabled={busy||dirty||incompatible||revision<1||!docs.some(d=>d.document_type==='contract')} onClick={approve} style={{background:'#285143',color:'#fff',borderColor:'#285143'}}>اعتماد وإضافة للسجل المالي</button>}<button type="button" disabled={busy} onClick={onClose}>إغلاق</button><small>{dirty?'توجد تعديلات غير محفوظة':revision>0?'المسودة محفوظة':'لم تحفظ المسودة بعد'}</small></div>
  </form>
  {permission.approve&&candidates.length>0&&<div style={{border:'1px solid #d9d2bb',padding:12,borderRadius:8,margin:'12px 0'}}><h4>ربط سجل المصدر بعقد مالي قائم دون تكرار</h4><p>الربط لا يعدّل قيمة أو أرصدة العقد القائم. ينتقل ملف الملحق إلى العقد المرتبط، ويظل وصفه محفوظًا في سجل المصدر؛ يمكن تحديث وصفه في العقد المالي من نافذة التعديل. عند وجود عقد مؤرشف، يجب مراجعته واستعادته وفق الصلاحيات قبل الربط.</p>{activeCandidates.length>0?<div className="cf-controls"><label>العقد المالي القائم<select value={existing} onChange={e=>setExisting(e.target.value)} disabled={busy}><option value="">اختر العقد</option>{activeCandidates.map(c=><option key={c.id} value={c.id}>{c.contract_no} — {c.customer} — {money(c.base_ex_vat)} ر.س قبل الضريبة</option>)}</select></label><button type="button" disabled={busy||!existing} onClick={link}>ربط بالعقد القائم</button></div>:<p>يوجد عقد سابق مؤرشف لهذا المشروع؛ لا يُنشأ عقد مكرر.</p>}</div>}
  <details><summary>عرض بيانات المصدر الأصلية الـ46 (للمقارنة)</summary><ImportedDetails row={row}/></details>
 </div></div>;
}
export default function ContractImportReview({rows,loading=false,error='',onReload,onRefresh=onReload,ledgerLoading=false,ledgerError='',onLedgerReload=onReload,company,profiles=[],user,contracts=[],documents=[],receipts=[],claims=[],summary=()=>({}),ledgerActions=()=>null,onEditLedger=()=>{},onEditCost=()=>{},ledgerEditable=false,ledgerBusy=false,canExport=false,canPrint=false,onPrintProject=()=>{},executingCompanies=[],onApproved=()=>{},onOpenContract=()=>{}}){
 const permission=importedReviewPermissions(user),canArchive=importedReviewCanArchive(user);
 const [open,setOpen]=useState(true),[query,setQuery]=useState(''),[filter,setFilter]=useState(''),[companyFilter,setCompanyFilter]=useState(''),[stateFilter,setStateFilter]=useState('all'),[managerFilter,setManagerFilter]=useState(''),[projectStatusFilter,setProjectStatusFilter]=useState(''),[limit,setLimit]=useState(50),[pageSize,setPageSize]=useState(50),[selected,setSelected]=useState(''),[editing,setEditing]=useState(null);
 const [expanded,setExpanded]=useState(false),[filtersOpen,setFiltersOpen]=useState(false),[bulkOpen,setBulkOpen]=useState(false),[datesVisible,setDatesVisible]=useState(false);
 const visibleExtraColumns=extraColumns.filter(([key])=>datesVisible||!hiddenDateColumns.has(key));
 const totalColumns=1+baseHeaders.length+visibleExtraColumns.length;
 const [notice,setNotice]=useState('');
 const [statementQuery,setStatementQuery]=useState(''),[statementKey,setStatementKey]=useState(''),[statementDetails,setStatementDetails]=useState(false);
 const [checked,setChecked]=useState([]),[batchNote,setBatchNote]=useState(''),[batchBusy,setBatchBusy]=useState(false),[batchResults,setBatchResults]=useState([]);
 const [archiveBusy,setArchiveBusy]=useState(''),[archiveError,setArchiveError]=useState('');
 const tableRef=useRef(null),selectAllRef=useRef(null),batchLock=useRef(false);
 useEffect(()=>{if(checked.length)setBulkOpen(true)},[checked.length]);
 useEffect(()=>{setLimit(pageSize);setSelected('');setChecked([]);setArchiveError('')},[company,query,filter,companyFilter,stateFilter,managerFilter,projectStatusFilter,pageSize]);
 useEffect(()=>{setCompanyFilter('')},[company]);
 const unified=useMemo(()=>unifiedContractRows(rows,contracts,documents,summary),[rows,contracts,documents,summary]);
 const scopeRows=useMemo(()=>unified.filter(row=>!company||displayCompany(row)===company),[unified,company]);
 const companyOptions=[...new Set(scopeRows.map(displayCompany))].sort((a,b)=>a.localeCompare(b,'ar'));
 const scoped=useMemo(()=>scopeRows.filter(row=>!companyFilter||displayCompany(row)===companyFilter),[scopeRows,companyFilter]);
 const statementOptions=useMemo(()=>canPrint?customerStatementOptions(scoped):[],[scoped,canPrint]);
 const statementMatches=statementOptions.filter(x=>customerMatchesQuery(x.customer,statementQuery)||customerMatchesQuery(x.company,statementQuery));
 const selectedStatement=statementMatches.find(x=>x.key===statementKey);
 const printCustomerStatement=()=>{
  if(!canPrint||loading||ledgerLoading||error||ledgerError||!selectedStatement)return;
  const d=customerStatementData(scoped,selectedStatement,receipts,claims);if(!d)return;
  const corporate=profiles.find(x=>x.module==='company_profiles'&&x.company===d.company)?.data||{},logo=companyLogoPath(d.company,profiles);
  const html=buildCustomerStatementHtml(d,{brand:companyOfficialName(d.company,profiles),logo:logo?new URL(logo,location.origin).href:'',corporate,printedAt:new Date(Date.now()+3*3600000).toISOString().slice(0,10),showTransactions:statementDetails});
  const win=window.open('','_blank');if(!win){setNotice('يرجى السماح بفتح نافذة كشف الحساب والطباعة');return;}
  win.opener=null;win.document.write(html);win.document.close();installSinglePagePrint(win,{landscape:true});
 };
 const projects=useMemo(()=>new Map(profiles.filter(p=>p.module==='projects'&&!p.data?._deleted&&!p.data?._archived).map(p=>[String(p.id),p])),[profiles]);
 const groups=useMemo(()=>groupUnifiedContracts(scoped).map(g=>({...g,name:g.project_record_ids.map(id=>projects.get(String(id))?.data?.name).find(Boolean)||g.project_name,codes:g.project_record_ids.map(id=>projects.get(String(id))?.code||projects.get(String(id))?.data?.code).filter(Boolean)})),[scoped,projects]);
 const today=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
 const readiness=useMemo(()=>new Map(rows.filter(r=>r.alias_of_row==null&&r.review_status==='pending').map(r=>{const d=importedDraft(r),p=projects.get(String(d.project_record_id)),c=d.executing_company||r.company;const ready=importReviewReadiness(r,contracts,rows,today);return [r.id,ready.ready&&(!p||!(p.company===c||p.data?._shared_companies?.includes(c)))?{ready:false,reason:'المشروع غير متاح للشركة المنفذة المختارة'}:ready]})),[rows,contracts,today,projects]);
 const stateOf=r=>readiness.get(r.id)?.ready?'ready':stateKey(r);
 const matchState=r=>stateFilter==='review'?r.review_status==='pending':stateFilter==='all'?r.review_status!=='archived':stateFilter==='reviewed'?['approved','linked'].includes(r.review_status):!stateFilter||stateOf(r)===stateFilter;
 const managerOf=r=>r.review_data?.project_manager||field(r,8)||'';
 const managerOptions=[...new Set(scoped.filter(r=>r.alias_of_row==null).map(managerOf).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'ar'));
 const filteredProjects=filterImportedContractGroups(groups,{query,matchState:r=>matchState(r)&&(!projectStatusFilter||unifiedContractValues(r).contract_status===projectStatusFilter)&&(filter!=='__notes'||contractReviewNotes(r,readiness.get(r.id)).length>0),managerFilter,managerOf,reasonFilter:filter==='__notes'?'':filter});
 const filtered=prioritizeAttachedContractGroups(filteredProjects);
 const visibleGroups=visibleContractGroups(filtered,limit);
 // Resolve against the full authorized group before attachment sorting, search or pagination.
 const printProject=shown=>{
  if(!canPrint||loading||ledgerLoading||error||ledgerError)return;
  const full=groups.find(g=>g.entries.some(r=>r.id===shown.entries[0]?.id));
  if(!full)return;
  const includeArchived=shown.entries.some(r=>r.review_status==='archived');
  onPrintProject({...full,entries:full.entries.filter(r=>r.review_status!=='archived'||includeArchived)});
 };
 const exportUnified=()=>{
  const entries=filtered.flatMap(g=>g.entries.map(r=>{
   const values=unifiedContractValues(r);values.project_name=g.name;
   const notes=contractReviewNotes(r,readiness.get(r.id)).join('\n');
   return [...contractColumns.map(([key])=>values[key]??''),stateLabels[stateOf(r)],notes,(r.import_documents||[]).map(d=>d.name).join(' · ')];
  }));
  const bytes=buildContractsXlsx(entries,false,true);
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const a=document.createElement('a');a.href=url;a.download='سجل_العقود_الموحد_'+today+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const matchedRows=filtered.reduce((count,group)=>count+group.entries.length,0);
 const mainRows=scoped.filter(r=>r.alias_of_row==null),mainCount=mainRows.length;
 const counts=mainRows.reduce((acc,row)=>{acc[stateOf(row)]++;return acc},{ready:0,pending:0,draft:0,approved:0,linked:0,archived:0});
 const selectableRows=filtered.flatMap(g=>g.entries).filter(r=>r.review_status==='pending');
 const readyFiltered=selectableRows.filter(r=>readiness.get(r.id)?.ready);
 const selectedRows=selectableRows.filter(r=>checked.includes(r.id));
 const selectedReady=readyFiltered.filter(r=>checked.includes(r.id));
 const selectedIncomplete=selectedRows.length-selectedReady.length;
 const allSelected=selectableRows.length>0&&selectedRows.length===selectableRows.length;
 useEffect(()=>{if(selectAllRef.current)selectAllRef.current.indeterminate=selectedRows.length>0&&!allSelected},[selectedRows.length,allSelected]);
 const archive=async(row,restoring=false)=>{
  if(!canArchive||batchBusy||archiveBusy||loading)return;
  const contractNo=row.review_data?.contract_no||row.source_contract_no||'غير مسجل';
  if(!window.confirm((restoring?'استعادة':'حذف من سلة المراجعة')+' العقد '+contractNo+' (صف '+row.source_row+') - '+row.company+'؟ '+(restoring?'سيعود العقد للمراجعة دون اعتماده.':'سيتم نقله إلى العقود المحذوفة مع حفظ جميع بياناته ومرفقاته؛ لا يتأثر المشروع أو أي عقد آخر.')))return;
  setArchiveBusy(row.id);setArchiveError('');setNotice('');
  try{
   const response=await fetch('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:restoring?'restore_import_review':'archive_import_review',review_id:row.id,expected_revision:Number(row.review_revision),confirmed:true}),signal:AbortSignal.timeout(45000)});
   const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error||'تعذر تنفيذ العملية');
   setChecked(prev=>prev.filter(id=>id!==row.id));setSelected('');setNotice(restoring?'تمت استعادة العقد إلى سلة المراجعة.':'تم نقل العقد إلى العقود المحذوفة؛ يمكن استعادته في أي وقت.');await onReload();
  }catch(e){setArchiveError(e.name==='TimeoutError'?'انتهت مهلة الطلب؛ حدّث السجل للتحقق قبل إعادة المحاولة.':e.message)}finally{setArchiveBusy('')}
 };
 const bulk=async eligible=>{
  if(!permission.approve||batchBusy||batchLock.current||archiveBusy||loading||!eligible.length)return;
  if(!window.confirm('تأكيد مراجعة واعتماد '+eligible.length+' عقدًا مكتملًا ونقل مرفقاتها للسجل المالي؟ العقود غير المكتملة تبقى في سلة المراجعة، ولن تصدر مطالبات أو تحصيلات تلقائيًا.'))return;
  batchLock.current=true;setBatchBusy(true);setBatchResults([]);setNotice('');
  const results=[];
  try{for(let i=0;i<eligible.length;i+=10){
   const entries=eligible.slice(i,i+10).map(r=>({review_id:r.id,expected_revision:Number(r.review_revision)}));
   const response=await fetch('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'bulk_approve_import_reviews',entries,confirmed:true,review_note:batchNote.trim()}),signal:AbortSignal.timeout(60000)});
   const j=await response.json();if(!response.ok)throw Error(j.error||'تعذر تنفيذ الدفعة');
   results.push(...j.results);setBatchResults([...results]);
  }
  setNotice('تم اعتماد '+results.filter(x=>x.ok&&!x.duplicate).length+' عقدًا جديدًا، '+results.filter(x=>x.ok&&x.duplicate).length+' معتمد سابقًا، '+results.filter(x=>!x.ok).length+' بقي للمراجعة.');
  }catch(e){setNotice('توقفت الدفعة: '+e.message+'؛ أعد تحميل السجل للتحقق من النتيجة قبل إعادة المحاولة.');}
  finally{setChecked([]);try{await onReload();await onApproved();}catch(e){setNotice(prev=>prev+' تعذر تحديث العرض؛ اضغط تحديث العقود المستوردة للتحقق من السجل.');}finally{batchLock.current=false;setBatchBusy(false)}}
 };
 useEffect(()=>{
  const el=tableRef.current;if(!el)return;
  const table=el.querySelector(':scope > table'),first=table?.querySelector('thead .cf-pin-select'),second=table?.querySelector('thead .cf-pin-project'),third=table?.querySelector('thead .cf-pin-company');
  const setPx=(name,value)=>{const next=value+'px';if(el.style.getPropertyValue(name)!==next)el.style.setProperty(name,next)};
  const syncLayout=()=>{
   const width=el.clientWidth;
   // The project column may grow to fit its complete horizontal label.
   // Pin it only when enough space remains to scroll the financial columns.
   setPx('--cf-pin-select-width',width<550?36:44);
   setPx('--cf-pin-project-width',Math.max(86,Math.min(215,Math.round(width*.27))));
   setPx('--cf-pin-company-width',Math.max(64,Math.min(105,Math.round(width*.17))));
   if(first&&second&&third){
    const a=first.getBoundingClientRect().width,b=second.getBoundingClientRect().width,c=third.getBoundingClientRect().width;
    setPx('--cf-pin-project-right',a);setPx('--cf-pin-company-right',a+b);
    const reserve=Math.max(84,Math.min(140,Math.round(width*.25)));
    el.toggleAttribute('data-project-columns-unpinned',a+b+c+reserve>width);
   }
  };
  syncLayout();const resize=new ResizeObserver(syncLayout);
  resize.observe(el);if(table)resize.observe(table);if(first)resize.observe(first);if(second)resize.observe(second);if(third)resize.observe(third);
  return ()=>resize.disconnect();
 },[open,expanded,filtersOpen,bulkOpen,filtered.length,limit,selected,datesVisible]);
 useEffect(()=>{if(!expanded)return;const prior=document.body.style.overflow;document.body.style.overflow='hidden';const onKey=e=>{if(e.key==='Escape'&&!document.querySelector('[role="dialog"][aria-modal="true"]'))setExpanded(false)};window.addEventListener('keydown',onKey);return()=>{document.body.style.overflow=prior;window.removeEventListener('keydown',onKey)}},[expanded]);
 const clear=()=>{setQuery('');setFilter('');setCompanyFilter('');setStateFilter('all');setManagerFilter('');setProjectStatusFilter('');setChecked([])};
 const approved=id=>{setNotice('تم اعتماد أو ربط السجل بالعقد المالي. افتح العقد المالي لمراجعة الدفعات والمطالبات.');onApproved(id)};
 const extraFilterCount=[managerFilter,projectStatusFilter,filter].filter(Boolean).length;
 return <section aria-label="سجل العقود الموحد" className={'cf-unified-register'+(expanded?' cf-register-expanded':'')}>
  <div className="cf-head cf-register-head"><div className="cf-register-title"><h3>سجل العقود الموحد <span>{loading&&!scopeRows.length?'…':mainCount-counts.archived}</span></h3><small role="status">{(loading||ledgerLoading)?'جارٍ تحميل السجل…':groups.length+' مشروعًا · '+counts.archived+' مؤرشف'}</small></div><div className="cf-actions cf-register-actions">
   <button type="button" disabled={loading||ledgerLoading} onClick={onRefresh}>تحديث السجل</button>{canExport&&<button type="button" disabled={loading||ledgerLoading||!!error||!!ledgerError||!matchedRows} onClick={exportUnified}>تصدير السجل الموحد Excel</button>}
   <button type="button" className="cf-primary" aria-pressed={expanded} onClick={()=>{setOpen(true);setExpanded(v=>!v)}}>{expanded?'إنهاء التوسيع':'توسيع الجدول'}</button>
   <button type="button" onClick={()=>{setExpanded(false);setOpen(v=>!v)}}>{open?'طي السجل':'عرض السجل'}</button></div></div>
  {open&&<div className="cf-register-body">
  <div className="cf-register-states" role="group" aria-label="تصفية حالة العقود">
   <button type="button" aria-pressed={stateFilter==='all'} onClick={()=>setStateFilter('all')}><span>كل العقود</span><strong>{mainCount-counts.archived}</strong></button>
   <button type="button" aria-pressed={stateFilter==='review'} onClick={()=>setStateFilter('review')}><span>غير المعتمدة</span><strong>{counts.ready+counts.pending+counts.draft}</strong></button>
   {Object.entries(stateLabels).map(([key,label])=><button key={key} type="button" data-state={key} aria-pressed={stateFilter===key} onClick={()=>setStateFilter(v=>v===key?'all':key)}><span>{label}</span><strong>{counts[key]}</strong></button>)}
  </div>
  {ledgerError&&<div role="alert" className="cf-alert">تعذر تحميل السجل المالي؛ قد يكون العرض غير مكتمل. <button type="button" onClick={onRefresh}>إعادة المحاولة</button></div>}{error&&<div role="alert" className="cf-alert">{error} <button type="button" onClick={onReload} disabled={loading}>إعادة المحاولة</button></div>}{notice&&<div role="status" className="cf-ok">{notice}</div>}{archiveError&&<div role="alert" className="cf-alert">{archiveError}</div>}
  {(loading||ledgerLoading)&&!scopeRows.length?<p role="status">جارٍ تحميل سجل العقود…</p>:!scoped.length&&!error&&!ledgerError?<div className="cf-empty">لا توجد عقود ضمن نطاق الشركة والصلاحيات المحددة.</div>:null}
  {scopeRows.length>0&&<>
  <div className="cf-controls cf-contract-toolbar" role="search" aria-label="البحث في العقود الموحدة">
   <input id="imported-contract-search" type="search" className="cf-contract-query" aria-label="البحث في العقود الموحدة" placeholder="العميل / المشروع / رقم العقد / رمز التخصيص" value={query} onChange={e=>setQuery(e.target.value)} autoComplete="off"/>
   {!company&&<select aria-label="الشركة المنفذة" title="الشركة المنفذة" className="cf-contract-filter" value={companyFilter} onChange={e=>setCompanyFilter(e.target.value)}><option value="">جميع الشركات</option>{companyOptions.map(c=><option key={c}>{c}</option>)}</select>}
   <select aria-label="حالة المراجعة" title="حالة المراجعة" className="cf-contract-filter cf-contract-state-filter" value={stateFilter} onChange={e=>setStateFilter(e.target.value)}><option value="all">جميع العقود (المعتمدة وغير المعتمدة)</option><option value="reviewed">المعتمدة / المرتبطة</option><option value="review">سلة المراجعة (غير المعتمدة)</option><option value="">جميع الحالات بما فيها المحذوفة</option>{Object.entries(stateLabels).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select>
   <button type="button" className="cf-gold-toggle" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}>فلاتر إضافية{extraFilterCount?' ('+extraFilterCount+')':''}</button>
   <button type="button" className="cf-gold-toggle" title="إظهار أو إخفاء تواريخ التوقيع والبداية والنهاية والإغلاق" aria-pressed={datesVisible} onClick={()=>setDatesVisible(v=>!v)}>{datesVisible?'إخفاء التواريخ':'إظهار التواريخ'}</button>
   <button type="button" className="cf-notes-toggle" aria-pressed={filter==='__notes'} onClick={()=>setFilter(v=>v==='__notes'?'':'__notes')}>عليها ملاحظات</button>
   {permission.approve&&<button type="button" className="cf-gold-toggle" aria-expanded={bulkOpen} onClick={()=>setBulkOpen(v=>!v)}>اعتماد جماعي ({checked.length?checked.length+' محدد':readyFiltered.length+' جاهز'})</button>}
   <button type="button" onClick={()=>setQuery('')} disabled={!query}>مسح البحث</button>
   <button type="button" onClick={clear}>مسح الفلاتر</button>
   <select aria-label="عدد الصفوف" title="عدد الصفوف" className="cf-contract-page-size" value={pageSize} onChange={e=>setPageSize(Number(e.target.value))}><option value={50}>50 صفًا</option><option value={100}>100 صف</option><option value={5000}>عرض الكل</option></select>
   <strong className="cf-contract-match" role="status" aria-live="polite">{filteredProjects.length} مشروع · {matchedRows} عقد مطابق</strong>
  </div>
  {canPrint&&<div className="cf-controls cf-contract-toolbar cf-customer-statement-toolbar" role="group" aria-label="كشف حساب العميل">
   <strong>كشف حساب العميل</strong><input type="search" className="cf-contract-query" aria-label="بحث عن عميل لكشف الحساب" placeholder="ابحث باسم العميل…" value={statementQuery} onChange={e=>{setStatementQuery(e.target.value);setStatementKey('')}} autoComplete="off"/>
   <select aria-label="العميل والشركة لكشف الحساب" className="cf-contract-filter" value={selectedStatement?.key||''} onChange={e=>setStatementKey(e.target.value)}><option value="">{statementMatches.length?'اختر العميل والشركة المنفذة':'لا توجد عقود معتمدة مطابقة'}</option>{statementMatches.map(x=><option value={x.key} key={x.key}>{x.customer} — {x.company} ({x.count} عقد)</option>)}</select>
   <label style={{display:'inline-flex',gap:5,alignItems:'center',whiteSpace:'nowrap'}}><input type="checkbox" checked={statementDetails} onChange={e=>setStatementDetails(e.target.checked)}/> تفاصيل التحصيلات</label>
   <button type="button" className="cf-primary" disabled={loading||ledgerLoading||!!error||!!ledgerError||!selectedStatement} onClick={printCustomerStatement}>معاينة وطباعة كشف الحساب</button>
  </div>}
  <div className="cf-controls cf-contract-toolbar cf-advanced-filters" hidden={!filtersOpen}>
   <select aria-label="مدير المشروع" title="مدير المشروع" className="cf-contract-filter" value={managerFilter} onChange={e=>setManagerFilter(e.target.value)}><option value="">جميع المدراء</option>{managerOptions.map(m=><option key={m}>{m}</option>)}</select>
   <select aria-label="حالة المشروع" title="حالة المشروع" className="cf-contract-filter" value={projectStatusFilter} onChange={e=>setProjectStatusFilter(e.target.value)}><option value="">كل حالات المشاريع</option>{[...new Set(scoped.map(r=>unifiedContractValues(r).contract_status).filter(Boolean))].map(v=><option key={v}>{v}</option>)}</select><select aria-label="سبب المراجعة" title="سبب المراجعة" className="cf-contract-filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">جميع السجلات</option><option value="__notes">عقود عليها ملاحظات</option><option value="رقم العقد غير مسجل">رقم العقد مفقود</option><option value="رقم العقد مكرر">رقم مكرر في الملف</option><option value="رقم العقد في الملف يختلف">اختلاف الرقم عن المشروع</option><option value="الرصيد الافتتاحي">الرصيد الافتتاحي</option><option value="يتجاوز">تسوية المبلغ</option><option value="عقد مؤرشف">عقد قائم مؤرشف</option><option value="عدة رموز">تعدد رموز التخصيص</option></select>
  </div>
  {permission.approve&&bulkOpen&&<>
   <div className="cf-controls cf-contract-toolbar cf-contract-bulk-toolbar" role="group" aria-label="الاعتماد الجماعي">
    <strong className="cf-contract-match">{selectedRows.length} محدد · {selectedReady.length} جاهز</strong>
    <input className="cf-contract-note" type="text" aria-label="ملاحظة الاعتماد الجماعي (اختيارية)" value={batchNote} onChange={e=>setBatchNote(e.target.value)} disabled={batchBusy||!!archiveBusy} maxLength={3000} placeholder="ملاحظة الاعتماد (اختيارية)"/>
    <button type="button" disabled={batchBusy||!!archiveBusy||!selectableRows.length} onClick={()=>setChecked(selectableRows.map(r=>r.id))}>تحديد جميع النتائج ({selectableRows.length})</button><button type="button" disabled={batchBusy||!!archiveBusy||!readyFiltered.length} onClick={()=>setChecked(readyFiltered.map(r=>r.id))}>تحديد المكتملة ({readyFiltered.length})</button><button type="button" disabled={batchBusy||!!archiveBusy||!checked.length} onClick={()=>setChecked([])}>مسح التحديد</button><button type="button" disabled={batchBusy||!!archiveBusy||loading||!selectedReady.length} onClick={()=>bulk(selectedReady)}>اعتماد وإضافة المحدد المكتمل ({selectedReady.length})</button><button type="button" className="cf-primary" disabled={batchBusy||!!archiveBusy||loading||!readyFiltered.length} onClick={()=>bulk(readyFiltered)}>{batchBusy?'جارٍ اعتماد العقود…':'اعتماد جميع المكتملة ('+readyFiltered.length+')'}</button>
   </div>
   {!readyFiltered.length&&<small style={{display:'block',color:'#a61b1b',margin:'2px 0 6px'}}>لا توجد عقود مكتملة ضمن نتائج البحث الحالية.</small>}{selectedIncomplete>0&&<small style={{display:'block',color:'#a61b1b',margin:'2px 0 6px'}}>{selectedIncomplete} عقد محدد غير مكتمل سيبقى في سلة المراجعة.</small>}
  </>}
  {batchResults.some(r=>!r.ok)&&<details open style={{margin:'8px 0'}}><summary>العقود التي بقيت للمراجعة ({batchResults.filter(r=>!r.ok).length})</summary><ul>{batchResults.filter(r=>!r.ok).map(r=><li key={r.review_id}>{scopeRows.find(x=>x.id===r.review_id)?.project_name||'العقد'}: {r.error}</li>)}</ul></details>}
  <style>{pinnedColumnsCss}</style>
  <div ref={tableRef} dir="rtl" tabIndex={0} role="region" aria-label="جدول العقود — التمرير الأفقي الطبيعي" className="cf-table cf-contract-dense cf-contract-horizontal cf-import-pinned" style={{width:'100%',overflow:'auto',border:'1px solid #d6d9d1',borderRadius:5}}><table className="cf-register-table" style={{minWidth:'100%',borderCollapse:'separate',borderSpacing:0}}><thead style={{position:'sticky',top:0,zIndex:2}}><tr><th scope="col" className="cf-pin-select" data-heading-group="identity" title="تحديد جميع العقود المطابقة" aria-label="تحديد العقود" style={{textAlign:'center'}}>{permission.approve?<input ref={selectAllRef} aria-label="تحديد جميع العقود المطابقة" title="تحديد الكل" type="checkbox" checked={allSelected} disabled={batchBusy||!!archiveBusy||!selectableRows.length} onChange={e=>setChecked(e.target.checked?selectableRows.map(r=>r.id):[])}/>:<span title="تحديد العقود">—</span>}</th>{[...baseHeaders,...visibleExtraColumns.map(([key,label,format,full])=>[label,full||label,format==='money'||format==='percent'?'money':'project'])].map(([label,full,group],i)=><th scope="col" key={i} data-heading-group={group} title={full} aria-label={full} className={i===0?'cf-pin-project':i===1?'cf-pin-company':undefined}>{label}</th>)}</tr></thead><tbody>
  {visibleGroups.map((group,i)=><ReactFragment key={group.key} index={i} group={group} selected={selected} setSelected={setSelected} permission={permission} onEdit={setEditing} onOpenContract={id=>{setExpanded(false);onOpenContract(id)}} ledgerActions={c=>ledgerActions(c,()=>setExpanded(false))} onEditLedger={c=>{setExpanded(false);onEditLedger(c)}} onEditCost={c=>{setExpanded(false);onEditCost(c)}} canPrint={canPrint} printDisabled={loading||ledgerLoading||!!error||!!ledgerError} onPrintProject={printProject} ledgerEditable={ledgerEditable} ledgerBusy={ledgerBusy} onLedgerReload={onLedgerReload} onAttachmentRefresh={onRefresh} visibleExtraColumns={visibleExtraColumns} totalColumns={totalColumns} readiness={readiness} checked={checked} setChecked={setChecked} batchBusy={batchBusy||!!archiveBusy} onReload={onReload} canArchive={canArchive} onArchive={archive} archiveBusy={archiveBusy}/>)}
  {!filtered.length&&<tr><td colSpan={totalColumns}>لا توجد سجلات مطابقة للبحث والفلاتر الحالية. جرّب مسح البحث أو تغيير حالة المراجعة.</td></tr>}
  </tbody></table></div>
  <div className="cf-register-footer"><small>عرض {Math.min(limit,matchedRows)} من {matchedRows} عقدًا</small>{matchedRows>limit&&<button type="button" onClick={()=>setLimit(v=>v+pageSize)}>عرض المزيد</button>}</div>
  </>}
  </div>}
  {editing&&<ReviewEditor key={editing.id} row={editing} projects={projects} contracts={contracts} permission={permission} user={user} companyOptions={executingCompanies.filter(c=>scopeContains(user.companies,c))} onClose={()=>setEditing(null)} onReload={onReload} onApproved={approved}/>}
 </section>;
}
function ReactFragment({group,index,selected,setSelected,permission,onEdit,onOpenContract,readiness,checked,setChecked,batchBusy,onReload,canArchive,onArchive,archiveBusy,ledgerActions,onEditLedger,onEditCost,canPrint,printDisabled,onPrintProject,ledgerEditable,ledgerBusy,onLedgerReload,onAttachmentRefresh,visibleExtraColumns,totalColumns}){
 const entries=group.entries;
 const editableEntries=entries.filter(r=>r._financial?ledgerEditable&&r._financial.contract_status!=='archived'&&r.review_status!=='archived':permission.edit&&r.review_status==='pending');
 const editControls=r=><><button type="button" className="cf-primary" disabled={ledgerBusy||batchBusy} aria-label={'تعديل بيانات العقد '+unifiedContractValues(r).contract_no} onClick={()=>r._financial?onEditLedger(r._financial):onEdit(r)}>تعديل البيانات</button>{r._financial&&<button type="button" disabled={ledgerBusy||batchBusy} aria-label={'التكلفة الفعلية للعقد '+unifiedContractValues(r).contract_no} onClick={()=>onEditCost(r._financial)}>{r._financial.actual_project_cost==null?'إضافة التكلفة':'تعديل التكلفة'}</button>}</>;
 const aliasCount=entries.reduce((n,r)=>n+(r.aliases||[]).length+(r._sources||[]).reduce((m,s)=>m+(s.aliases||[]).length,0),0);
 const detail=entries.find(r=>r.id===selected);
 const bg=index%2?'#f7f9f7':'#fff';
 // Retain per-contract actions inside the pinned project cell, not in a separate column.
 const contractOptions=r=>{
  const financial=r._financial,pending=r.review_status==='pending',archived=r.review_status==='archived',number=unifiedContractValues(r).contract_no||'غير مسجل';
  return ( <div className="cf-contract-inline cf-contract-row-actions">
 {financial?ledgerActions(financial):['approved','linked'].includes(r.review_status)?(r.approved_contract_id&&<button type="button" onClick={()=>onOpenContract(r.approved_contract_id)}>فتح العقد المالي</button>):pending&&(permission.edit||permission.approve)&&<button type="button" className="cf-primary" disabled={batchBusy} onClick={()=>onEdit(r)}>{entries.length>1?'مراجعة الصف '+r.source_row:'تعديل واعتماد'}</button>}
 {!financial&&canArchive&&pending&&<button type="button" className="cf-delete-action" disabled={batchBusy} onClick={()=>onArchive(r,false)} aria-label={'حذف العقد '+number+' صف '+r.source_row}>{archiveBusy===r.id?'جارٍ التنفيذ…':'حذف العقد'}</button>}
 {!financial&&canArchive&&archived&&<button type="button" disabled={batchBusy} onClick={()=>onArchive(r,true)}>{archiveBusy===r.id?'جارٍ التنفيذ…':'استعادة العقد'}</button>}
 {(!financial||r._sources?.length>0)&&<button type="button" onClick={()=>setSelected(detail?.id===r.id?'':r.id)}>{detail?.id===r.id?'إغلاق التفاصيل':'عرض جميع الحقول'}</button>}
 </div>);
 };

 return <>{entries.map((r,i)=>{
 const financial=r._financial,pending=r.review_status==='pending',archived=r.review_status==='archived',ready=readiness.get(r.id)?.ready;
 const v=unifiedContractValues(r),number=v.contract_no||'غير مسجل',notes=contractReviewNotes(r,readiness.get(r.id));
 const target=financial?financial.id:r.id,docs=r.import_documents||[],disabled=batchBusy||ledgerBusy;
 const docEdit=financial?ledgerEditable&&!archived:permission.edit&&pending;
 return <tr className="cf-contract-summary-row" key={r.id||sourceRowKey(r)} style={{background:checked.includes(r.id)?'#edf6ed':bg}}>
 <td className="cf-pin-select" style={{textAlign:'center',verticalAlign:'middle',background:checked.includes(r.id)?'#edf6ed':bg}}>{permission.approve&&pending?<input type="checkbox" aria-label={'تحديد العقد '+number+' صف '+r.source_row} checked={checked.includes(r.id)} disabled={batchBusy} onChange={e=>setChecked(prev=>e.target.checked?[...new Set([...prev,r.id])]:prev.filter(id=>id!==r.id))} style={{width:18,height:18,accentColor:'#285143',cursor:'pointer'}}/>:'—'}</td>
 {i===0&&<><td className="cf-pin-project" rowSpan={entries.length} style={{padding:6,background:bg}}><div className="cf-contract-inline cf-register-project" title={group.name+' — '+(group.codes.join(' · ')||'معرّف المشروع غير مسجل')+(entries.length>1?' · عدة عقود للمشروع':'')+(aliasCount?' · '+aliasCount+' اسم بديل':'')}><strong title={group.name}>{group.name}</strong>{group.codes.length>0&&<small title={group.codes.join(' · ')}>{group.codes.join(' · ')}</small>}{canPrint&&<button type="button" aria-label={'طباعة المشروع '+group.name} disabled={printDisabled} onClick={()=>onPrintProject(group)} style={{fontSize:11,padding:'3px 6px',whiteSpace:'nowrap',color:'#73591f'}}>طباعة المشروع</button>}{editableEntries.length===1&&editControls(editableEntries[0])}{<details className="cf-project-contract-options"><summary aria-label={'خيارات عقود '+group.name}>خيارات العقد{entries.length>1?' ('+entries.length+')':''}</summary>{entries.map(entry=><div key={entry.id} className="cf-project-contract-option">{entries.length>1&&<small>{unifiedContractValues(entry).contract_no||'صف '+entry.source_row} — {unifiedContractValues(entry).customer}</small>}{editableEntries.length>1&&editableEntries.includes(entry)&&editControls(entry)}{contractOptions(entry)}</div>)}</details>}</div></td><td className="cf-pin-company" rowSpan={entries.length} style={{background:bg}}><RowText value={group.company}/></td></>}
 <td><RowText value={v.customer||'غير مسجل'}/></td><td dir="ltr" style={amountStyle}><span className="cf-contract-inline">{number}</span></td>
 <td style={{minWidth:108,verticalAlign:'middle'}}><ContractAppendixCell key={target+'-primary'} targetId={target} review={!financial} documentType="contract" documents={docs} editable={docEdit} disabled={disabled} onReload={financial?onLedgerReload:onReload} onDeleteReload={financial?onAttachmentRefresh:onReload} subject={number}/></td>
 <td style={{minWidth:108,verticalAlign:'middle'}}><ContractAppendixCell key={target} targetId={target} review={!financial} documents={docs} editable={docEdit} disabled={disabled} onReload={financial?onLedgerReload:onReload} onDeleteReload={financial?onAttachmentRefresh:onReload} subject={number}/></td>
 <td><RowText value={v.contract_type||'غير مسجل'}/></td><td><RowText value={v.project_manager||'غير مسجل'}/></td>
 <td><div className="cf-contract-inline cf-contract-row-status">{statusBadge(r,ready)}{!financial&&['approved','linked'].includes(r.review_status)&&<small style={noteStyle}>بيانات المصدر فقط — حدّث السجل المالي</small>}{archived&&r.archived_at&&<small>تاريخ الحذف: {String(r.archived_at).slice(0,10)}</small>}<small>{docs.length} مرفق محفوظ</small></div></td>
 <td><NotesCell notes={notes}/></td>

 {['base_ex_vat','total_inc_vat','amount_paid','amount_remaining'].map(key=><td key={key} dir="ltr" style={{...amountStyle,...(key==='amount_remaining'&&Number(v[key])<-.005?noteStyle:{})}}>{money(v[key])}</td>)}
 <td dir="ltr" style={amountStyle}>{v.project_progress_percent!==''&&v.project_progress_percent!=null?percentText(v.project_progress_percent):'غير مسجل'}</td>
 {visibleExtraColumns.map(([key,,format])=><td key={key} dir={format==='money'||format==='percent'?'ltr':undefined} style={format==='money'||format==='percent'?amountStyle:undefined}>{format==='money'?money(v[key]):format==='percent'?(key==='profitPercent'?percentText(v[key],true):v[key]===null||v[key]===undefined||v[key]===''?'—':v[key]+'%'):<RowText value={v[key]}/>} {key==='actual_project_cost'&&financial&&docEdit&&<button type="button" dir="rtl" disabled={disabled} aria-label={'تعديل التكلفة الفعلية '+number} onClick={()=>onEditCost(financial)} style={{display:'block',margin:'4px auto 0',fontSize:11,padding:'3px 6px'}}>{financial.actual_project_cost==null?'إضافة':'تعديل'}</button>}</td>)}
 </tr>;
 })}{detail&&<tr className="cf-contract-detail-row"><td colSpan={totalColumns}>{(detail._financial?detail._sources:[detail]).map(source=><div key={sourceRowKey(source)}><ImportedDetails row={source}/>{(source.aliases||[]).map(alias=><ImportedDetails key={sourceRowKey(alias)} row={alias} alias/>)}</div>)}</td></tr>}</>;
}


