// Records from the source workbook are not active contracts or collectible balances.
export function scopeContains(scope,value) {
 if(scope==='*')return true;
 try {const xs=Array.isArray(scope)?scope:JSON.parse(scope||'[]');return Array.isArray(xs)&&xs.map(String).includes(String(value));} catch{return false;}
}
export function scopeImportedContract(user,row,managerPermitted=null) {
 if(!user||!row||user.is_active===false||!scopeContains(user.companies,row.company))return null;
 const targetCompany=String(row.review_data?.executing_company||row.company),targetId=String(row.review_data?.project_record_id||'');
 if(targetCompany!==row.company&&!scopeContains(user.companies,targetCompany))return null;
 if(targetId&&!scopeContains(user.projects,targetId))return null;
 const ids=Array.isArray(row.project_record_ids)?row.project_record_ids.map(String):[];
 const visible=ids.filter(id=>scopeContains(user.projects,id)&&(user.role!=='project_manager'||(typeof managerPermitted==='function'&&managerPermitted({company:row.company,project_record_id:id,project_name:row.project_name}))));
 return visible.length?{...row,project_record_ids:visible}:null;
}
export function sourceRowKey(row) {return [row.source_file_id,row.source_version,row.source_row].join(':');}
export function groupImportedContracts(rows) {
 const groups=new Map(), aliases=new Map();
 for(const row of rows) {
  if(row.alias_of_row!=null){const key=sourceRowKey({...row,source_row:row.alias_of_row});const list=aliases.get(key)||[];list.push(row);aliases.set(key,list);continue;}
  const key=JSON.stringify([row.company,[...row.project_record_ids].sort()]);
  const group=groups.get(key)||{key,company:row.company,project_name:row.project_name,project_record_ids:row.project_record_ids,entries:[]};
  group.entries.push(row);groups.set(key,group);
 }
 return [...groups.values()].map(group=>({...group,entries:group.entries.map(row=>({...row,aliases:aliases.get(sourceRowKey(row))||[]}))}));
}
export const contractImportColumns=["اسم العميل","اسم المشروع المقترح للاستبدال","المشروع حسب المنصة","رقم العقد","الشركة المنفذة","القسم","حالة المشروع","مكان المشروع","مدير المشروع","مهندس الموقع","قيمة المشروع غير شامل الضريبة","اجمالي العقد شامل الضريبة 15%","المبلغ الواصل","المبلغ الإجمالي المتبقي للمشروع","نسبة الإنجاز","مبلغ نسبة الإنجاز المستحق","المتبقي علي العميل حسب نسبة الإنجاز","تاريخ الاغلاق","تاريخ بداية المشروع","تاريخ نهاية المشروع","عدد الوحدات","نوع الوحدة /فلا -شقة -أدوار-مكتب-مسطح","تكلفة الفلا الواحدة =التكلفة الفعلية للمشروع/عدد الوحدات","تكلفة المشروع الفعلية","خصم قيمة اعمال الصيانة 0.005% من تكلفة المشروع","صافي الأرباح","نسبة الأرباح =صافي الربح/اجمالي التكلفة","ملحق العقد","ارفاق العقد","القسم المقترح","نوع العقد","تاريخ توقيع العقد","نسبة ضريبة القيمة المضافة %","هاتف العميل","بريد العميل","الرقم الضريبي للعميل","وصف أعمال العقد","رقم مرجع العميل","نسبة حجز الضمان %","ملاحظات","قيمة ضريبة العقد","نسبة خصم الصيانة %","عدد مرفقات العقد","الرصيد الافتتاحي المحصل شامل الضريبة","تاريخ الرصيد الافتتاحي","الدفعات الجديدة المستلمة"];

// Contract review fields correspond to the editable fields of the financial register.
// Calculated totals and all 46 source columns remain immutable evidence.
export const importedContractTypes=['سباكة وكهرباء','تشطيبات عامة','أعمال عظم','أعمال تكييف','أعمال دفاع مدني'];
import {contractUnitTypes,normalizeContractUnitType,inferContractUnitType} from './contract-unit-types.mjs';
export const importedUnitTypes=contractUnitTypes;
export const importedStatuses={active:'ساري / قيد التنفيذ',completed:'مكتمل / منتهي',suspended:'متوقف'};
export const importedDraftFields=[
 ['customer','اسم العميل','text',0,250],
 ['contract_no','رقم العقد','text',3,90],
 ['contract_type','تصنيف العقد','type',30],
 ['contract_status','حالة العقد','status',6],
 ['signed_date','تاريخ توقيع العقد','date',31],
 ['start_date','بداية المشروع','date',18],
 ['end_date','نهاية المشروع','date',19],
 ['project_manager','مدير المشروع في العقد','text',8,250],
 ['base_ex_vat','قيمة العقد قبل الضريبة (ر.س)','number',10,1e12],
 ['vat_rate','ضريبة القيمة المضافة %','number',32,100],
 ['opening_received','الرصيد الافتتاحي المحصل (ر.س)','number',43,1e12],
 ['opening_received_date','تاريخ الرصيد الافتتاحي','date',44],
 ['retention_percent','حجز الضمان % (اختياري، الافتراضي 0)','number',38,100],
 ['project_progress_percent','نسبة الإنجاز %','number',14,100],
 ['closure_date','تاريخ الإغلاق','date',17],
 ['unit_count','عدد الوحدات','number',20,2147483647],
 ['unit_type','نوع الوحدة','unit',21],
 ['actual_project_cost','التكلفة الفعلية للمشروع (ر.س)','number',23,1e12],
 ['maintenance_percent','خصم الصيانة %','number',41,100],
 ['site_location','مكان المشروع','text',7,400],
 ['department','القسم','text',5,250],
 ['proposed_department','القسم المقترح','text',29,250],
 ['site_engineer','مهندس الموقع','text',9,250],
 ['proposed_project_name','اسم المشروع المقترح في الملف','text',1,250],
 ['customer_phone','هاتف العميل','text',33,50],
 ['customer_email','بريد العميل','text',34,200],
 ['customer_vat_no','الرقم الضريبي للعميل','text',35,40],
 ['contract_subject','وصف أعمال العقد','textarea',36,1000],
 ['client_reference','رقم مرجع العميل','text',37,120],
 ['contract_addendum','ملحق العقد (وصف أو مرجع)','textarea',27,2000],
 ['contract_attachment_reference','مرجع إرفاق العقد','textarea',28,2000],
 ['notes','ملاحظات العقد','textarea',39,3000]
];
const statusMap={'قيد التنفيذ':'active','ساري':'active','منتهي':'completed','مكتمل':'completed','مغلق':'completed','متوقف':'suspended'};
const clean=v=>String(v??'').trim();
const sourceField=(r,i)=>r.source_values?.[contractImportColumns[i]];
const asDate=v=>{const s=clean(v);const m=s.match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.\d+)?Z?)?$/);if(!m)return '';const d=new Date(m[1]+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===m[1]?m[1]:''};
const options=(type)=>type==='type'?importedContractTypes:type==='status'?Object.keys(importedStatuses):type==='unit'?importedUnitTypes:null;
export function importedDraft(row) {
 const initial={executing_company:row.company,project_record_id:row.project_record_ids?.length===1?String(row.project_record_ids[0]):''};
 for(const [key,,type,index] of importedDraftFields){
  const raw=sourceField(row,index);let value=clean(raw);
  if(type==='date')value=asDate(raw);
  if(type==='status')value=statusMap[value]||'';
  if(type==='unit'&&value)value=normalizeContractUnitType(value)||'';
  if(type==='number'&&key==='project_progress_percent'&&typeof raw==='number')value=String(raw*100);
  const choices=options(type);if(choices&&!choices.includes(value))value='';
  initial[key]=value;
 }
 const merged={...initial,...(row.review_data||{})};
 if(clean(merged.unit_type))merged.unit_type=normalizeContractUnitType(merged.unit_type)||'';
 // Infer only for fresh imports; an explicitly reviewed blank remains blank.
 if(!clean(merged.unit_type)&&!Object.prototype.hasOwnProperty.call(row.review_data||{},'unit_type')&&Number(row.review_revision||0)===0)merged.unit_type=inferContractUnitType(row.project_name,merged.proposed_project_name,merged.contract_subject)||'';
 if(!clean(merged.maintenance_percent))merged.maintenance_percent='0.005';
 // The current operational default is zero; any explicit review entry remains editable.
 if(!clean(row.review_data?.retention_percent))merged.retention_percent='0';
 return merged;
}
export function importedReviewPermissions(user) {
 let p={};try{p=typeof user?.permissions==='string'?JSON.parse(user.permissions||'{}'):(user?.permissions||{})}catch{return {edit:false,approve:false}}
 if(!user||user.is_active===false||user.role==='project_manager')return {edit:false,approve:false};
 if(user.role==='admin')return {edit:true,approve:true};
 if(p['client_finance:view']===false)return {edit:false,approve:false};
 const visible=['finance','hr','projects_director'].includes(user.role)||p['client_finance:view']===true;
 const edit=visible&&p['client_finance:edit']!==false&&(user.role==='finance'||p['client_finance:edit']===true);
 const approve=visible&&p['client_finance:approve']!==false&&((user.role==='finance'&&p['client_finance:edit']!==false)||p['client_finance:approve']===true);
 return {edit,approve};
}
// Same deletion entitlement as the approved ledger; view/active scope is required.
export function importedReviewCanArchive(user) {
 if(!user||user.is_active===false||user.role==='project_manager')return false;
 let p={};try{p=typeof user.permissions==='string'?JSON.parse(user.permissions||'{}'):(user.permissions||{})}catch{return false;}
 if(user.role==='admin')return true;
 const visible=p['client_finance:view']!==false&&(['finance','hr','projects_director'].includes(user.role)||p['client_finance:view']===true);
 return visible&&p['client_finance:delete']!==false&&(user.role==='finance'||p['client_finance:delete']===true);
}
export function sanitizeImportedDraft(raw,row,allowedProjectIds=row.project_record_ids) {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('بيانات العقد غير صالحة');
 const draft={project_record_id:clean(raw.project_record_id)};
 const executing=clean(raw.executing_company||row.company);
 if(raw.executing_company!=null&&typeof raw.executing_company!=='string'||executing.length>250)throw Error('الشركة المنفذة غير صالحة');
 if(executing)draft.executing_company=executing;
 if(draft.project_record_id&&!allowedProjectIds.map(String).includes(draft.project_record_id))throw Error('المشروع المختار خارج نطاق تخصيص العقد أو الصلاحية');
 for(const [key,label,type,,max] of importedDraftFields){
  let value=clean(raw[key])||(key==='maintenance_percent'?'0.005':key==='retention_percent'?'0':'');
  if(type==='unit'&&value)value=normalizeContractUnitType(value)||value;
  if(raw[key]!=null&&typeof raw[key]!=='string'&&typeof raw[key]!=='number')throw Error('قيمة غير صالحة: '+label);
  if(type==='date'&&value&&!asDate(value))throw Error('أدخل تاريخًا كاملاً وصحيحًا: '+label);
  if(type==='number'&&value){const n=Number(value);if(!Number.isFinite(n)||n<0||n>max||(key==='unit_count'&&(!Number.isInteger(n)||n<1)))throw Error('قيمة غير صالحة: '+label);}
  const choices=options(type);if(choices&&value&&!choices.includes(value))throw Error('قيمة غير معتمدة: '+label);
  if(['text','textarea'].includes(type)&&value.length>max)throw Error('النص طويل جدًا: '+label);
  draft[key]=value;
 }
 return draft;
}
export const roundFinancial=value=>Math.round((value+Number.EPSILON)*100)/100;
export function validateImportedDraft(raw,row,today,allowedProjectIds=row.project_record_ids) {
 const d=sanitizeImportedDraft(raw,row,allowedProjectIds);
 const required=['project_record_id','customer','contract_no','contract_type','contract_status','signed_date','start_date','end_date','project_manager','base_ex_vat','vat_rate','opening_received'];
 const missing=required.filter(k=>!d[k]).map(k=>k==='project_record_id'?'رمز المشروع المعتمد':importedDraftFields.find(x=>x[0]===k)?.[1]||k);
 if(missing.length)throw Error('استكمل البيانات الإلزامية: '+missing.join('، '));
 if(!normalizeImportNumber(d.contract_no))throw Error('رقم العقد يجب أن يحتوي على أحرف أو أرقام');
 if(d.signed_date>today)throw Error('تاريخ توقيع العقد لا يكون مستقبليًا');
 if(d.end_date<d.start_date)throw Error('تاريخ نهاية المشروع يسبق بدايته');
 if(d.closure_date&&(d.closure_date<d.start_date||d.closure_date>today))throw Error('تاريخ الإغلاق يحتاج مراجعة');
 const base=roundFinancial(Number(d.base_ex_vat)),vat=Number(d.vat_rate)/100,opening=roundFinancial(Number(d.opening_received));
 if(base<=0)throw Error('قيمة العقد قبل الضريبة يجب أن تكون أكبر من صفر');
 const gross=roundFinancial(base*(1+vat));
 if(opening>gross)throw Error('الرصيد الافتتاحي يتجاوز إجمالي العقد؛ راجع التسوية');
 if(opening>0&&!d.opening_received_date)throw Error('حدد تاريخ الرصيد الافتتاحي عند وجود تحصيل سابق');
 if(d.opening_received_date&&d.opening_received_date>today)throw Error('تاريخ الرصيد الافتتاحي في المستقبل');
 return {...d,base_ex_vat:base,opening_received:opening,vat_rate:Number(d.vat_rate),retention_percent:Number(d.retention_percent)};
}
export function normalizeImportNumber(value){return clean(value).normalize('NFKC').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).toUpperCase().replace(/[^\p{L}\p{N}]/gu,'');}
export function findImportConflict(row,draft,contracts) {
 const code=normalizeImportNumber(draft.contract_no), name=clean(row.project_name).normalize('NFKC').replace(/\s+/g,' ');
 const targetCompany=draft.executing_company||row.company,ids=[...row.project_record_ids.map(String),...(draft.project_record_id?[String(draft.project_record_id)]:[])];
 return contracts.find(c=>c.company===targetCompany&&(code&&normalizeImportNumber(c.contract_no)===code||ids.includes(String(c.project_record_id||''))||(!c.project_record_id&&clean(c.project_name).normalize('NFKC').replace(/\s+/g,' ')===name)))||null;
}

export function pendingImportConflict(row,draft,rows) {
 const code=normalizeImportNumber(draft.contract_no), ids=new Set([...row.project_record_ids.map(String),...(draft.project_record_id?[String(draft.project_record_id)]:[])]),company=draft.executing_company||row.company;
 return rows.find(r=>{const d=importedDraft(r),rIds=[...r.project_record_ids.map(String),...(d.project_record_id?[String(d.project_record_id)]:[])];return r.id!==row.id&&r.alias_of_row==null&&r.review_status==='pending'&&(d.executing_company||r.company)===company&&((code&&normalizeImportNumber(d.contract_no)===code)||rIds.some(id=>ids.has(id)));})||null;
}
export function importReviewReadiness(row,contracts,rows,today) {
 if(row.alias_of_row!=null||row.review_status!=='pending')return {ready:false,reason:'ليس عقدًا رئيسيًا قيد المراجعة'};
 try{
  const ids=[...row.project_record_ids,...(row.review_data?.project_record_id?[row.review_data.project_record_id]:[])];
  const d=validateImportedDraft(importedDraft(row),row,today,ids);
  if(!row.reviewed_at||Number(row.review_revision)<1)throw Error('احفظ مسودة البيانات المراجعة أولًا');
  validateImportedDraft(row.review_data,row,today,ids);
  if(!(row.import_documents||[]).some(d=>d.document_type==='contract'&&!d.deleted_at))throw Error('أرفق نسخة العقد الفعلية');
  if(findImportConflict(row,d,contracts))throw Error('يوجد عقد مالي بنفس الرقم أو المشروع؛ راجع الربط');
  if(pendingImportConflict(row,d,rows))throw Error('تعارض مع سجل مستورد آخر بنفس الرقم أو المشروع');
  return {ready:true,reason:''};
 }catch(e){return {ready:false,reason:e.message};}
}


