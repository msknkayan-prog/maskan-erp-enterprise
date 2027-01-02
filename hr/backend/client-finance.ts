// @ts-nocheck
import {env} from './runtime.ts';
import {contractUnitTypes,normalizeContractUnitType,inferContractUnitType} from '../lib/contract-unit-types.mjs';
import {Buffer} from 'node:buffer';
import {identity} from './erp.ts';
import {planContractCollection} from '../lib/contract-payment-forecast.mjs';
import {scopeContains,scopeImportedContract,importedReviewPermissions,importedReviewCanArchive,sanitizeImportedDraft,validateImportedDraft,findImportConflict,normalizeImportNumber,pendingImportConflict,importedDraft} from '../lib/client-contract-import-review.mjs';
const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store'}});
const allowed=(u,action='view')=>{
 const p=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):(u.permissions||{});
 if(u.role==='admin')return true;
 if(action==='view')return p['client_finance:view']!==false&&(['finance','hr','projects_director'].includes(u.role)||p['client_finance:view']===true);
 if(u.role==='project_manager')return action==='progress'&&p['client_finance_progress:edit']===true&&p['client_finance:view']===true;
 return p['client_finance:edit']!==false&&(u.role==='finance'||p['client_finance:edit']===true);
};
const scope=u=>{if(u.companies==='*'||!u.companies)return null;try{return JSON.parse(u.companies)}catch{return []}};
const checkCompany=(u,company)=>{const allowedCompanies=scope(u);if(allowedCompanies&&!allowedCompanies.includes(company))throw Error('ليس لديك صلاحية على هذه الشركة');};
const str=(s,n=250)=>String(s??'').trim().slice(0,n);
const amt=x=>{const n=Number(x);if(!Number.isFinite(n)||n<0||n>1e12)throw Error('قيمة مالية غير صالحة');return Math.round(n*100)/100};
const date=x=>{const s=str(x,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s)))throw Error('التاريخ غير صالح');return s};
// Optional project measurements remain null when unrecorded; maintenance defaults to 0.005 percent.
const projectMetrics=(b,prior={},start)=>{
 const get=k=>Object.prototype.hasOwnProperty.call(b,k)?b[k]:prior[k];
 const num=(k,max,integer=false)=>{const raw=get(k);if(raw===''||raw===null||raw===undefined)return null;const v=Number(raw);if(!Number.isFinite(v)||v<0||v>max||(integer&&(!Number.isInteger(v)||v<1)))throw Error('قيمة غير صالحة: '+k);return v;};
 const closure=get('closure_date')?date(get('closure_date')):null;
 if(closure&&start&&closure<start)throw Error('تاريخ الإغلاق يسبق بداية المشروع');
 const rawType=str(get('unit_type'),40);
 const type=rawType?normalizeContractUnitType(rawType):(!prior.id?inferContractUnitType(b.contract_subject,b.project_name,b.proposed_project_name):null);
 if(rawType&&(!type||!contractUnitTypes.includes(type)))throw Error('نوع الوحدة غير صالح');
 return [num('project_progress_percent',100),closure,num('unit_count',2147483647,true),type,num('actual_project_cost',1e12),(num('maintenance_percent',100)??0.005)];
};
const contractExtra=(b,prior={})=>[str(b.proposed_project_name??prior.proposed_project_name,250),str(b.department??prior.department,250),str(b.site_engineer??prior.site_engineer,250),str(b.proposed_department??prior.proposed_department,250),str(b.contract_addendum??prior.contract_addendum,2000),str(b.contract_attachment_reference??prior.contract_attachment_reference,2000)];
const unique=(r)=>r?.results||[];
const managerProjectScope=async(db,u)=>{
 if(u.role!=='project_manager')return null;
 let ids=[];try{const p=JSON.parse(u.projects||'[]');if(Array.isArray(p))ids=p.map(String);}catch{}
 const projects=unique(await db.prepare("SELECT id,company,data FROM records WHERE module='projects'").read()).map(r=>({...r,d:JSON.parse(r.data||'{}')})).filter(r=>!r.d._deleted&&!r.d._archived);
 return c=>{const matches=projects.filter(r=>(r.company===c.company||(r.d._shared_companies||[]).includes(c.company))&&(c.project_record_id?String(r.id)===String(c.project_record_id):String(r.d.name||'').trim()===String(c.project_name||'').trim()));if(matches.length!==1)return false;const p=matches[0];return (u.projects==='*'||ids.includes(String(p.id)))&&String(p.d.manager_email||'').trim().toLowerCase()===String(u.email||'').trim().toLowerCase();};
};
const canCertify=(u,p)=>u.role==='project_manager'&&u.is_active!==false&&!!u.email&&
 p['client_finance:view']===true&&p['client_installments:approve']===true;
const openingValues=(b,c={},total,allowUnchangedHistoricalExcess=false,allowConfirmedCorrectionExcess=false)=>{const raw=b.opening_received===undefined?c.opening_received:b.opening_received;const value=amt(raw||0);const cutoff=b.opening_received_date===undefined?c.opening_received_date:b.opening_received_date;const at=cutoff?date(cutoff):null;if(value>0&&!at)throw Error('حدد تاريخ الرصيد الافتتاحي');if(at&&at>new Date(Date.now()+3*3600000).toISOString().slice(0,10))throw Error('تاريخ الرصيد الافتتاحي في المستقبل');if(value>total+.005&&!allowConfirmedCorrectionExcess&&!(allowUnchangedHistoricalExcess&&value===Number(c.opening_received||0)&&String(at||'')===String(c.opening_received_date||'').slice(0,10)))throw Error('الرصيد الافتتاحي يتجاوز قيمة العقد');return [value,at];};
const row=async(db,id,u,lock=false)=>{const r=await db.prepare('SELECT * FROM client_contracts WHERE id=?'+(lock?' FOR UPDATE':'')).bind(id).first();if(!r)throw Error('العقد غير موجود');checkCompany(u,r.company);const permitted=await managerProjectScope(db,u);if(permitted&&!permitted(r))throw Error('ليس لديك صلاحية على هذا المشروع');return r};
const input=async req=>{const b=await req.text();if(b.length>850000)throw Error('ملف الاستيراد كبير جدًا؛ قسم العقود إلى مجموعات لا تتجاوز 500 عقد');return JSON.parse(b||'{}')};
const fail=e=>json({error:e.message||'تعذر إتمام العملية'},/صلاحية|403/.test(String(e.message))?403:400);
const addAudit=async(db,u,id,action,details)=>{await db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,id,action,new Date().toISOString(),JSON.stringify(details)).run()};
// The seal is retrieved only from the exact company's active identity and an already-issued claim.
const claimBrand=async(db,company)=>{
 const profile=await db.prepare("SELECT id,data FROM records WHERE module='company_profiles' AND company=? AND coalesce(data::jsonb->>'_deleted','false')<>'true' AND coalesce(data::jsonb->>'_archived','false')<>'true' ORDER BY updated_at DESC LIMIT 1").bind(company).first();
 if(!profile)return {identity:{},stamp:null};
 const p=typeof profile.data==='string'?JSON.parse(profile.data):profile.data||{};
 const stamp=await db.prepare("SELECT id,key,mime FROM files WHERE record_id=? AND name LIKE 'COMPANY-STAMP-%' AND mime IN ('image/png','image/jpeg','image/webp') ORDER BY at DESC,id DESC LIMIT 1").bind(profile.id).first();
 const identity=Object.fromEntries(['name','english_name','commercial_registration','bank_name','iban','bank_account'].map(k=>[k,str(p[k],300)]));
 return {identity,stamp};
};
const checkTotal=async(db,c,additional=0)=>{
 const a=await db.prepare("SELECT kind,amount_ex_vat,approved_at FROM client_adjustments WHERE contract_id=?").bind(c.id).all();
 const extra=unique(a).filter(x=>x.approved_at).reduce((n,x)=>n+(x.kind==='extra'?1:-1)*Number(x.amount_ex_vat),0);
 const final=Math.round((Number(c.base_ex_vat)+extra+additional)*100)/100;
 if(final<0)throw Error('قيمة العقد بعد الخصومات لا يمكن أن تكون سالبة');
 return final;
};
// Reprice only unapproved percentage schedules; preserve actual BOQ lines and fixed amounts.
const revisePendingSchedule=async(db,c,newCapacity)=>{
 const rows=unique(await db.prepare(`SELECT i.id,i.amount_ex_vat,i.payment_percent,i.percentage_basis,i.status,i.pm_approved_at,i.opening_credit_confirmed_at,
   coalesce((SELECT sum(t.amount_ex_vat) FROM client_installment_items t WHERE t.installment_id=i.id),0) AS item_total
   FROM client_installments i WHERE i.contract_id=? AND i.status<>'cancelled' ORDER BY i.sequence_no,i.id FOR UPDATE OF i`).bind(c.id).all());
 if(rows.some(i=>i.status!=='scheduled'||i.pm_approved_at||i.opening_credit_confirmed_at))throw Error('توجد دفعات نهائية أو تسويات؛ يجب تصحيح العقد بتسوية مالية موثقة دون تغييرها');
 const capacityCents=Math.round(newCapacity*100);let fixedCents=0;const percentages=[];
 for(const i of rows){
  if(i.payment_percent==null){fixedCents+=Math.round(Number(i.amount_ex_vat)*100);continue}
  const percent=Number(i.payment_percent);
  if(!Number.isFinite(percent)||percent<=0||percent>100)throw Error('نسبة دفعة غير صالحة؛ راجع جدول الدفعات أولًا');
  const exact=capacityCents*percent/100, cents=Math.floor(exact+1e-8);
  percentages.push({i,percent,exact,cents,rem:exact-cents});
 }
 const percentTotal=percentages.reduce((a,x)=>a+x.percent,0);
 if(percentTotal>100.000001)throw Error('مجموع نسب الدفعات يتجاوز 100%؛ راجع الجدول أولًا');
 const target=Math.round(percentages.reduce((n,x)=>n+x.exact,0));
 if(fixedCents+target>capacityCents)throw Error('الدفعات ثابتة القيمة ونسب الدفعات تتجاوز القيمة الجديدة؛ راجع جدول الدفعات');
 let residual=target-percentages.reduce((n,x)=>n+x.cents,0);
 const ranked=[...percentages].sort((a,b)=>b.rem-a.rem||String(a.i.id).localeCompare(String(b.i.id)));
 for(const x of ranked){if(residual<=0)break;x.cents++;residual--;}
 const changes=[];
 for(const {i,cents} of percentages){
  if(cents<=0||Math.round(Number(i.item_total||0)*100)>cents)throw Error('القيمة الجديدة للدفعة أقل من بنودها أو غير موجبة؛ راجع البنود أولًا');
  const amount=cents/100;
  if(Math.abs(amount-Number(i.amount_ex_vat))<.005&&Math.abs(newCapacity-Number(i.percentage_basis))<.005)continue;
  changes.push({id:i.id,previous_amount:Number(i.amount_ex_vat),amount,previous_basis:i.percentage_basis,basis:newCapacity});
 }
 return changes;
};
// Reuploads of the same signed file share a draft and may only seed one schedule.
const contractSource=async(db,contractId,id)=>{
 const doc=await db.prepare(`SELECT d.id,d.contract_id,d.name,d.mime,d.size,d.document_type,d.content_hash,
   (SELECT s.ai_draft FROM client_documents s WHERE s.contract_id=d.contract_id AND (s.id=d.id OR s.content_hash=d.content_hash)
    AND s.deleted_at IS NULL AND s.ai_draft IS NOT NULL ORDER BY s.created_at DESC LIMIT 1) AS draft,
   EXISTS(SELECT 1 FROM client_ai_imports a JOIN client_documents s ON s.id=a.document_id
    WHERE a.contract_id=d.contract_id AND (s.id=d.id OR s.content_hash=d.content_hash)) AS imported
   FROM client_documents d WHERE d.id=? AND d.contract_id=? AND d.deleted_at IS NULL
   AND d.document_type IN ('contract','contract_appendix') FOR UPDATE`).bind(id,contractId).first();
 if(!doc)throw Error('حدد مرفق عقد نشطًا من هذا العقد');
 return doc;
};
// The imported source register is independently readable and never reconciles or issues claims.
const importDocumentProjection="COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'mime',d.mime,'size',d.size,'document_type',d.document_type,'created_at',d.created_at,'financial_document_id',d.financial_document_id) ORDER BY d.created_at) FROM client_contract_import_documents d WHERE d.review_id=r.id AND d.deleted_at IS NULL AND (d.financial_document_id IS NULL OR EXISTS(SELECT 1 FROM client_documents fd WHERE fd.id=d.financial_document_id AND fd.deleted_at IS NULL))),'[]'::jsonb) AS import_documents";
const importedReview=async(db,u,permitted=undefined)=>{
 if(permitted===undefined)permitted=await managerProjectScope(db,u);
 const rows=unique(await db.prepare('SELECT r.*, '+importDocumentProjection+' FROM client_contract_import_review r ORDER BY source_file_id,source_version,source_row LIMIT 5000').read());
 return rows.map(r=>scopeImportedContract(u,r,permitted)).filter(Boolean);
};
const allData=async(db,u,includeReview=true)=>{
 const permitted=await managerProjectScope(db,u);
 const tables=['client_installments','client_installment_items','client_adjustments','client_claims','client_receipts'];
 // A consistent read-only snapshot replaces sequential transactions for each ledger.
 const batches=await db.readBatch([
  db.prepare('SELECT * FROM client_contracts ORDER BY created_at DESC LIMIT 5000'),
  ...tables.map(t=>t==='client_claims'?db.prepare(`SELECT cl.*, printed.at AS last_printed_at, printed.actor AS last_printed_by, printed.details::jsonb->>'status' AS last_printed_status,
   prepared.at AS last_email_prepared_at, prepared.details::jsonb->>'recipient' AS last_email_prepared_recipient,
   sent.at AS last_email_sent_at, sent.actor AS last_email_sent_by, sent.details::jsonb->>'recipient' AS last_email_recipient
   FROM client_claims cl
   LEFT JOIN LATERAL (SELECT at,actor,details FROM audit WHERE record_id=cl.id::text AND action='client_claim_print_confirmed' ORDER BY at DESC,id DESC LIMIT 1) printed ON true
   LEFT JOIN LATERAL (SELECT at,details FROM audit WHERE record_id=cl.id::text AND action='client_claim_email_prepared' ORDER BY at DESC,id DESC LIMIT 1) prepared ON true
   LEFT JOIN LATERAL (SELECT at,actor,details FROM audit WHERE record_id=cl.id::text AND action='client_claim_email_confirmed' ORDER BY at DESC,id DESC LIMIT 1) sent ON true
   ORDER BY cl.created_at DESC LIMIT 20000`):db.prepare('SELECT *'+(t==='client_installments'?', client_installment_contractual_gross(id) AS contractual_gross, client_installment_net_due(id) AS net_due':'')+' FROM '+t+' ORDER BY created_at DESC LIMIT 20000')),
  db.prepare(`SELECT d.id,d.contract_id,d.name,d.mime,d.size,d.document_type,d.created_at,d.adjustment_id,d.claim_id,d.receipt_id,d.replaces_document_id,d.uploaded_by,d.content_hash,
  d.ai_draft IS NOT NULL AS has_draft,
  EXISTS(SELECT 1 FROM client_ai_imports a JOIN client_documents s ON s.id=a.document_id WHERE a.contract_id=d.contract_id AND (s.id=d.id OR s.content_hash=d.content_hash)) AS imported
  FROM client_documents d WHERE d.deleted_at IS NULL ORDER BY d.created_at DESC LIMIT 20000`)
 ]);
 const cc=unique(batches[0]).filter(c=>{try{checkCompany(u,c.company);return !permitted||permitted(c)}catch{return false}});
 const ids=new Set(cc.map(x=>x.id));
 const get=i=>unique(batches[i]).filter(x=>ids.has(x.contract_id));
 const review=includeReview?await importedReview(db,u,permitted):[];
 return {contract_import_review:review,contracts:cc,installments:get(1),installment_items:get(2),adjustments:get(3),claims:get(4),receipts:get(5),documents:get(6)};
};
const downloadAttachment=async(db,doc,p)=>{
 if(p.get('download_info')==='1')return json({name:doc.name,mime:doc.mime,size:Number(doc.size)});
 if(p.has('download_part')){
  const part=Number(p.get('download_part')),chunk=2*1024*1024,size=Number(doc.size);
  if(!Number.isSafeInteger(part)||part<0||part>=Math.ceil(size/chunk))throw Error('جزء تنزيل غير صالح');
  const row=await db.prepare('SELECT substring(bytes from ? for ?) AS bytes FROM blobs WHERE key=?').bind(part*chunk+1,Math.min(chunk,size-part*chunk),doc.blob_key).readFirst();
  if(!row?.bytes)throw Error('ملف المرفق غير موجود');
  return new Response(new Uint8Array(row.bytes),{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 const blob=await env.BUCKET.get(doc.blob_key);if(!blob)throw Error('ملف المرفق غير موجود');
 return new Response(blob.body,{headers:{'Content-Type':doc.mime,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.name),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
};
export async function GET(req){
 try{const u=await identity();if(!allowed(u))throw Error('ليس لديك صلاحية عرض المطالبات');const db=env.DB;
 const p=new URL(req.url).searchParams;
 if(p.get('claim_stamp')){
  const perms=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
  if(u.role==='project_manager'&&perms['client_finance:print']!==true)throw Error('ليس لديك صلاحية طباعة المطالبات');
  const cl=await db.prepare("SELECT id,contract_id,status,certificate_data FROM client_claims WHERE id=? AND status='issued'").bind(p.get('claim_stamp')).readFirst();
  if(!cl)throw Error('الختم متاح للمطالبة الصادرة فقط');
  const c=await row(db,cl.contract_id,u);
  const snapshot=typeof cl.certificate_data==='string'?JSON.parse(cl.certificate_data):cl.certificate_data||{};
  const stampId=snapshot.stamp_file_id;
  if(!stampId)return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  const file=await db.prepare("SELECT f.key,f.mime FROM files f JOIN records p ON p.id=f.record_id WHERE f.id=? AND p.module='company_profiles' AND p.company=? AND f.name LIKE 'COMPANY-STAMP-%' AND f.mime IN ('image/png','image/jpeg','image/webp')").bind(stampId,c.company).readFirst();
  if(!file)return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  const object=await env.BUCKET.get(file.key);if(!object)return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  return new Response(object.body,{headers:{'Content-Type':file.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(p.get('import_review')==='1'){
  const contract_import_review=await importedReview(db,u);
  return json({contract_import_review});
 }
 if(p.get('import_download')){
  const doc=await db.prepare('SELECT * FROM client_contract_import_documents WHERE id=? AND deleted_at IS NULL').bind(p.get('import_download')).readFirst();
  if(!doc)throw Error('المرفق غير موجود');
  const entry=await db.prepare('SELECT * FROM client_contract_import_review WHERE id=?').bind(doc.review_id).readFirst();
  if(!entry||!scopeImportedContract(u,entry,await managerProjectScope(db,u)))throw Error('ليس لديك صلاحية على هذا العقد');
  // A promoted file has one authoritative active financial attachment. Never expose
  // its old import alias after it has been deleted or replaced.
  if(doc.financial_document_id){
   const financial=await db.prepare('SELECT * FROM client_documents WHERE id=? AND deleted_at IS NULL').bind(doc.financial_document_id).first();
   if(!financial)throw Error('المرفق غير موجود أو تم حذفه');
   await row(db,financial.contract_id,u);
   return await downloadAttachment(db,financial,p);
  }
  return await downloadAttachment(db,doc,p);
 }
 if(p.get('ai_document')){
  if(!allowed(u,'edit'))throw Error('ليس لديك صلاحية استخراج الدفعات');
  const c=await row(db,p.get('contract_id'),u);
  if(!['active','completed'].includes(c.contract_status))throw Error('لا يمكن تحليل مستندات عقد مؤرشف أو متوقف');
  const {draft,imported,...doc}=await contractSource(db,c.id,p.get('ai_document'));
  return json({document:doc,contract:{id:c.id,contract_no:c.contract_no,base_ex_vat:await checkTotal(db,c),vat_rate:c.vat_rate,start_date:c.start_date,end_date:c.end_date},already_imported:imported,draft});
 }
 if(p.get('download')){const doc=await db.prepare('SELECT * FROM client_documents WHERE id=? AND deleted_at IS NULL').bind(p.get('download')).first();if(!doc)throw Error('المرفق غير موجود');await row(db,doc.contract_id,u);return await downloadAttachment(db,doc,p);}
 // Only manager-approved installments can be reconciled.
 await db.prepare('SELECT auto_generate_client_claims()').first();
 return json(await allData(db,u,p.get('exclude_import_review')!=='1'));
 }catch(e){return fail(e)}
}
// Review approval is atomic, project-scoped and never changes employee/project records or issues claims.
const stagedDocuments=async(db,id)=>unique(await db.prepare('SELECT * FROM client_contract_import_documents WHERE review_id=? AND deleted_at IS NULL ORDER BY created_at').bind(id).all());
const promoteImportDocuments=async(db,documents,contractId)=>{
 for(const d of documents){
  const existing=await db.prepare('SELECT id FROM client_documents WHERE contract_id=? AND content_hash=? AND document_type=? AND deleted_at IS NULL ORDER BY created_at LIMIT 1').bind(contractId,d.content_hash,d.document_type).first();
  const id=existing?.id||crypto.randomUUID();
  if(!existing)await db.prepare('INSERT INTO client_documents(id,contract_id,name,mime,size,blob_key,uploaded_by,document_type,content_hash) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,contractId,d.name,d.mime,d.size,d.blob_key,d.uploaded_by,d.document_type,d.content_hash).run();
  await db.prepare('UPDATE client_contract_import_documents SET financial_document_id=? WHERE id=?').bind(id,d.id).run();
 }
};
const editableImportEntry=async(db,u,id)=>{
 if(!allowed(u,'view')||!importedReviewPermissions(u).edit)throw Error('ليس لديك صلاحية تعديل العقود المستوردة');
 const entry=await db.prepare('SELECT * FROM client_contract_import_review WHERE id=? FOR UPDATE').bind(str(id,40)).first();
 if(!entry||!scopeImportedContract(u,entry)||entry.alias_of_row!=null||entry.review_status!=='pending')throw Error('العقد غير متاح للتعديل أو ليس لديك صلاحية عليه');
 return entry;
};
// Preserve byte-exact attachments; multipart staging is scoped to the authenticated user,
// target and every attachment parameter. Temporary keys never appear in document registers.
const ATTACHMENT_MAX=25*1024*1024,ATTACHMENT_PART=2*1024*1024,ATTACHMENT_TTL=30*60*1000;
const attachmentMagic=mime=>mime==='application/pdf'?'255044462d':mime==='image/png'?'89504e470d0a1a0a':'ffd8ff';
const validMime=(hex,mime)=>typeof hex==='string'&&hex.startsWith(attachmentMagic(mime));
const uploadData=async(db,u,p,req,mime)=>{
 const phase=p.get('upload_phase');
 if(!phase){
  const bytes=Buffer.from(await req.arrayBuffer());
  if(!bytes.length||bytes.length>8388608)throw Error('استخدم الرفع المجزأ للملفات التي تتجاوز 8 ميجابايت');
  if(!validMime(bytes.subarray(0,8).toString('hex'),mime))throw Error('محتوى الملف لا يطابق نوع PDF أو الصورة');
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
  return {size:bytes.length,hash,store:key=>db.prepare("INSERT INTO blobs(key,bytes) VALUES(?,decode(?,'hex'))").bind(key,bytes.toString('hex')).run(),cleanup:async()=>{}};
 }
 const match=/^(\d{13})-([a-f0-9-]{36})$/i.exec(p.get('upload_id')||'');
 const size=Number(p.get('upload_size')),now=Date.now();
 if(!match||!Number.isSafeInteger(size)||size<=ATTACHMENT_PART||size>ATTACHMENT_MAX||Math.abs(now-Number(match[1]))>ATTACHMENT_TTL)throw Error('جلسة رفع غير صالحة أو انتهت؛ اختر الملف مجددًا');
 const scope=JSON.stringify([String(u.email).toLowerCase(),mime,size,...['action','review_id','contract_id','document_type','name','adjustment_id','claim_id','receipt_id','replaces_document_id'].map(k=>p.get(k)||'')]);
 const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope))).toString('hex');
 const prefix='client-upload/'+match[1]+'/'+digest+'/'+match[2]+'/';
 const pattern=prefix+'%',count=Math.ceil(size/ATTACHMENT_PART);
 const cleanup=()=>db.prepare('DELETE FROM blobs WHERE key LIKE ?').bind(pattern).run();
 if(phase==='abort'){await cleanup();return {reply:json({ok:true})};}
 if(phase==='part'){
  const index=Number(p.get('upload_part'));
  if(p.get('upload_part')===null||!Number.isSafeInteger(index)||index<0||index>=count)throw Error('رقم جزء المرفق غير صالح');
  const bytes=Buffer.from(await req.arrayBuffer());
  if(bytes.length!==Math.min(ATTACHMENT_PART,size-index*ATTACHMENT_PART))throw Error('حجم جزء المرفق غير مطابق');
  if(index===0){
   if(!validMime(bytes.subarray(0,8).toString('hex'),mime))throw Error('محتوى الملف لا يطابق نوع PDF أو الصورة');
   // Delete only expired transient parts, never document or other blob prefixes.
   await db.prepare("DELETE FROM blobs WHERE key LIKE 'client-upload/%' AND split_part(key,'/',2) < ?").bind(String(now-ATTACHMENT_TTL)).run();
  }
  await db.prepare("INSERT INTO blobs(key,bytes) VALUES(?,decode(?,'hex')) ON CONFLICT(key) DO UPDATE SET bytes=excluded.bytes").bind(prefix+String(index).padStart(3,'0'),bytes.toString('hex')).run();
  return {reply:json({ok:true,part:index})};
 }
 if(phase!=='commit')throw Error('مرحلة رفع غير معتمدة');
 const complete=await db.prepare("SELECT parts::int,octet_length(bytes)::int AS size,encode(sha256(bytes),'hex') AS hash,encode(substring(bytes from 1 for 8),'hex') AS magic FROM (SELECT count(*) AS parts,string_agg(bytes,''::bytea ORDER BY key) AS bytes FROM blobs WHERE key LIKE ?) b").bind(pattern).first();
 if(complete?.parts!==count||complete?.size!==size||!validMime(complete?.magic,mime))throw Error('المرفق غير مكتمل؛ أعد رفعه');
 return {size,hash:complete.hash,store:key=>db.prepare("INSERT INTO blobs(key,bytes) SELECT ?,string_agg(bytes,''::bytea ORDER BY key) FROM blobs WHERE key LIKE ?").bind(key,pattern).run(),cleanup};
};

const uploadImportDocument=async(db,u,p,req)=>{
 if(!allowed(u,'view')||!importedReviewPermissions(u).edit)throw Error('ليس لديك صلاحية رفع المستندات');
 const name=str(p.get('name'),180),mime=str(req.headers.get('content-type'),100),documentType=str(p.get('document_type')||'contract');
 if(!['contract','contract_appendix'].includes(documentType))throw Error('نوع المرفق غير معتمد');
 if(!name||!(/\.pdf$|\.png$|\.jpe?g$/i.test(name))||!['application/pdf','image/png','image/jpeg'].includes(mime))throw Error('يسمح بإرفاق PDF أو صورة JPG/PNG فقط');
 return db.transaction(async()=>{
  const entry=await editableImportEntry(db,u,p.get('review_id'));
  const upload=await uploadData(db,u,p,req,mime);if(upload.reply)return upload.reply;
  const hash=upload.hash;
  const docs=await stagedDocuments(db,entry.id),existing=docs.find(d=>d.content_hash===hash&&d.document_type===documentType);
  if(existing){await upload.cleanup();return json({ok:true,duplicate:true,document:{id:existing.id,name:existing.name,mime:existing.mime,size:existing.size,document_type:existing.document_type}});}
  if(docs.length>=30)throw Error('الحد الأقصى 30 مرفقًا للعقد');
  const id=crypto.randomUUID(),key='client-import/'+entry.id+'/'+id;
  await upload.store(key);
  await db.prepare('INSERT INTO client_contract_import_documents(id,review_id,name,mime,size,blob_key,content_hash,document_type,uploaded_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,entry.id,name,mime,upload.size,key,hash,documentType,u.email).run();
  await upload.cleanup();
  await addAudit(db,u,entry.id,'client_contract_import_document_uploaded',{id,name,document_type:documentType});
  return json({ok:true,document:{id,name,mime,size:upload.size,document_type:documentType}});
 });
};
const importedReviewAction=async(db,u,b,action)=>{
 const permission=importedReviewPermissions(u);
 const saving=action==='save_import_review',linking=action==='link_import_review';
 if(!allowed(u,'view')||!(saving?permission.edit:permission.approve))throw Error('ليس لديك صلاحية '+(saving?'تعديل':'اعتماد')+' العقود المستوردة');
 const entry=await db.prepare('SELECT * FROM client_contract_import_review WHERE id=? FOR UPDATE').bind(str(b.review_id,40)).first();
 if(!entry)throw Error('سجل العقد المستورد غير موجود');
 const scoped=scopeImportedContract(u,entry);
 if(!scoped)throw Error('ليس لديك صلاحية على هذا المشروع أو الشركة');
 if(entry.alias_of_row!=null)throw Error('هذا اسم بديل لسجل آخر؛ اعتمد السجل الرئيسي فقط');
 if(entry.review_status==='archived')throw Error('هذا السجل محذوف من المراجعة؛ استعده أولًا من الأرشيف');
 if(entry.review_status!=='pending'){
  if(!saving&&entry.approved_contract_id){
   if(entry.review_data?.project_record_id&&!scopeContains(u.projects,String(entry.review_data.project_record_id)))throw Error('ليس لديك صلاحية على العقد المالي المرتبط');
   return json({ok:true,id:entry.approved_contract_id,duplicate:true,status:entry.review_status});
  }
  throw Error('تم اعتماد هذا السجل مسبقًا؛ افتح العقد المالي لتعديله وفق صلاحياتك');
 }
 if(!Number.isInteger(b.expected_revision)||b.expected_revision!==Number(entry.review_revision))
  throw Error('تم تحديث السجل من مستخدم آخر؛ أعد تحميل العقود المستوردة قبل الحفظ');
 const getProject=async (id,company)=>{
  if(!id||!scopeContains(u.projects,String(id)))throw Error('المشروع خارج نطاق الصلاحية');
  if(!company||!scopeContains(u.companies,company))throw Error('ليس لديك صلاحية على الشركة المنفذة المختارة');
  const project=await db.prepare("SELECT id,company,data FROM records WHERE module='projects' AND id=? FOR SHARE").bind(id).first();
  const d=project?JSON.parse(project.data||'{}'):{};
  if(!project)throw Error('المشروع غير موجود أو خارج نطاق الصلاحية');
  if(d._deleted||d._archived||!String(d.name||'').trim()||
     (project.company!==company&&!(Array.isArray(d._shared_companies)&&d._shared_companies.includes(company))))throw Error('المشروع لم يعد متاحًا للشركة؛ راجع سجل المشاريع دون تغيير تخصيص الموظفين');
  return {...project,d};
 };
 if(saving){
  const company=str(b.draft?.executing_company||entry.company);
  if(!scopeContains(u.companies,company))throw Error('ليس لديك صلاحية على الشركة المنفذة المختارة');
  const target=str(b.draft?.project_record_id,90);
  if(target)await getProject(target,company);
  const draft=sanitizeImportedDraft(b.draft,scoped,[...scoped.project_record_ids,...(target?[target]:[])]);
  const note=str(b.review_note,3000);
  if((company!==entry.company||target&&!entry.project_record_ids.map(String).includes(target))&&!note)throw Error('سجل سبب تغيير الشركة أو المشروع في ملاحظة المراجعة');
  await db.prepare("UPDATE client_contract_import_review SET review_data=?::text::jsonb,review_note=?,review_revision=review_revision+1,reviewed_at=now(),reviewed_by=? WHERE id=? AND review_status='pending'").bind(JSON.stringify(draft),note,u.email,entry.id).run();
  await addAudit(db,u,entry.id,'client_contract_import_draft_saved',{source_row:entry.source_row,revision:Number(entry.review_revision)+1,changed_fields:Object.keys(draft).filter(k=>String(draft[k]??'')!==String(entry.review_data?.[k]??'')),contract_no:draft.contract_no});
  return json({ok:true,revision:Number(entry.review_revision)+1,status:'pending'});
 }
 if(b.confirmed!==true)throw Error('أكد مراجعة العقد والمبالغ قبل الاعتماد');
 const previousReviewNote=String(entry.review_note??'');
 const approvalNote=str(b.review_note,3000);
 // Preserve the original review evidence; store the full new batch note separately in audit.
 const note=b.bulk===true?[...new Set([previousReviewNote,approvalNote].filter(Boolean))].join('\n').slice(0,Math.max(3000,previousReviewNote.length)):str(b.review_note||entry.review_note,3000);
 if(!note)throw Error('سجل ملاحظة المراجعة أو سبب الربط قبل الاعتماد');
 let id,status,reviewData=entry.review_data||{};
 const assignedCompany=str(reviewData.executing_company||entry.company);
 if(!scopeContains(u.companies,assignedCompany))throw Error('ليس لديك صلاحية على الشركة المنفذة المختارة');
 let documents=[];
 if(linking){
  const c=await db.prepare('SELECT * FROM client_contracts WHERE id=? FOR UPDATE').bind(str(b.existing_contract_id,40)).first();
  if(!c||c.company!==assignedCompany||!(reviewData.project_record_id?[String(reviewData.project_record_id)]:scoped.project_record_ids.map(String)).includes(String(c.project_record_id||'')))throw Error('العقد المحدد لا ينتمي إلى الشركة والمشروع المرتبطين بالسجل');
  if(c.contract_status==='archived')throw Error('العقد مؤرشف؛ راجعه واستعده وفق الصلاحيات قبل الربط');
  await getProject(c.project_record_id,assignedCompany);
  reviewData={...reviewData,project_record_id:c.project_record_id};
  documents=await stagedDocuments(db,entry.id);
  id=c.id;status='linked';
 }else{
  if(!entry.reviewed_at||Number(entry.review_revision)<1)throw Error('احفظ مسودة العقد المستورد أولاً، ثم اعتمدها');
  const today=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
  const project=await getProject(reviewData.project_record_id,assignedCompany);
  const draft=validateImportedDraft(reviewData,scoped,today,[...scoped.project_record_ids,String(project.id)]);
  const existing=unique(await db.prepare('SELECT id,company,contract_no,project_name,project_record_id,contract_status FROM client_contracts WHERE company=? FOR SHARE').bind(assignedCompany).all());
  const conflict=findImportConflict(entry,draft,existing);
  if(conflict)throw Error('يوجد عقد مالي مرتبط بنفس المشروع أو رقم العقد ('+conflict.contract_no+'). لا يمكن إنشاء نسخة مكررة؛ استخدم ربط بعقد قائم بعد المراجعة.');
  if(b.bulk===true){
   const rows=unique(await db.prepare("SELECT * FROM client_contract_import_review WHERE COALESCE(NULLIF(review_data->>'executing_company',''),company)=? AND review_status='pending' AND alias_of_row IS NULL").bind(assignedCompany).all());
   if(pendingImportConflict(entry,draft,rows))throw Error('تعارض مع سجل آخر في سلة المراجعة؛ راجع رقم العقد والمشروع');
  }
  documents=await stagedDocuments(db,entry.id);
  if(!documents.some(d=>d.document_type==='contract'))throw Error('أرفق نسخة العقد الفعلية قبل الاعتماد');
  const number=str(draft.contract_no,90),vat=Number(draft.vat_rate)/100,base=draft.base_ex_vat;
  id=crypto.randomUUID();status='approved';
  await db.prepare('INSERT INTO client_contracts(id,company,customer,project_name,project_manager,start_date,end_date,contract_no,contract_type,signed_date,base_ex_vat,vat_rate,notes,created_by,customer_phone,customer_email,customer_vat_no,site_location,contract_subject,client_reference,retention_percent,project_progress_percent,closure_date,unit_count,unit_type,actual_project_cost,maintenance_percent,contract_status,opening_received,opening_received_date,project_record_id,proposed_project_name,department,site_engineer,proposed_department,contract_addendum,contract_attachment_reference) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(id,assignedCompany,draft.customer,str(project.d.name,250),draft.project_manager,draft.start_date,draft.end_date,number,draft.contract_type,draft.signed_date,base,vat,str(draft.notes,3000),u.email,str(draft.customer_phone,50),str(draft.customer_email,200),str(draft.customer_vat_no,40),str(draft.site_location,400),str(draft.contract_subject,1000),str(draft.client_reference,120),draft.retention_percent,...projectMetrics(draft,{},draft.start_date),draft.contract_status,...openingValues(draft,{},base*(1+vat)),project.id,...contractExtra(draft)).run();
  await addAudit(db,u,id,'client_contract_created_from_import_review',{source_review_id:entry.id,source_row:entry.source_row,contract_no:number,company:assignedCompany,source_company:entry.company,project_record_id:project.id});
 }
 await promoteImportDocuments(db,documents,id);
 await db.prepare("UPDATE client_contract_import_review SET review_status=?,review_data=?::text::jsonb,review_note=?,approved_contract_id=?,approved_at=now(),approved_by=?,review_revision=review_revision+1,reviewed_at=now(),reviewed_by=? WHERE id=? AND review_status='pending'").bind(status,JSON.stringify(reviewData),note,id,u.email,u.email,entry.id).run();
 await addAudit(db,u,entry.id,linking?'client_contract_import_linked':'client_contract_import_approved',{source_row:entry.source_row,contract_id:id,note,...(b.bulk===true?{batch_approval_note:approvalNote,previous_review_note:previousReviewNote}:{}),revision:Number(entry.review_revision)+1});
 return json({ok:true,id,status,revision:Number(entry.review_revision)+1});
};
// Reversible, row-specific archive. Never delete a project, financial contract or file.
const archiveImportReview=async(db,u,b,action)=>{
 if(!allowed(u,'view')||!importedReviewCanArchive(u))throw Error('ليس لديك صلاحية حذف أو استعادة العقود المستوردة');
 if(b.confirmed!==true)throw Error('أكد عملية الحذف أو الاستعادة');
 const entry=await db.prepare('SELECT * FROM client_contract_import_review WHERE id=? FOR UPDATE').bind(str(b.review_id,40)).first();
 if(!entry)throw Error('سجل العقد المستورد غير موجود');
 const scoped=scopeImportedContract(u,entry);
 if(!scoped||scoped.project_record_ids.length!==entry.project_record_ids.length)throw Error('ليس لديك صلاحية على جميع تخصيصات هذا العقد');
 if(entry.alias_of_row!=null||entry.approved_contract_id||!['pending','archived'].includes(entry.review_status))throw Error('لا يمكن حذف سجل معتمد أو مرتبط أو اسم بديل من سلة المراجعة');
 const restoring=action==='restore_import_review',target=restoring?'pending':'archived';
 if(entry.review_status===target)return json({ok:true,duplicate:true,status:target,revision:Number(entry.review_revision)});
 if(!Number.isInteger(b.expected_revision)||Number(entry.review_revision)!==b.expected_revision)throw Error('تم تحديث السجل من مستخدم آخر؛ أعد تحميل العقود قبل الحذف أو الاستعادة');
 if(restoring){
  await db.prepare("UPDATE client_contract_import_review SET review_status='pending',archived_at=NULL,archived_by=NULL,review_revision=review_revision+1 WHERE id=? AND review_status='archived'").bind(entry.id).run();
 }else{
  await db.prepare("UPDATE client_contract_import_review SET review_status='archived',archived_at=now(),archived_by=?,review_revision=review_revision+1 WHERE id=? AND review_status='pending'").bind(u.email,entry.id).run();
 }
 await addAudit(db,u,entry.id,restoring?'client_contract_import_restored':'client_contract_import_archived',{source_row:entry.source_row,contract_no:entry.review_data?.contract_no||entry.source_contract_no||'',revision:Number(entry.review_revision)+1});
 return json({ok:true,status:target,revision:Number(entry.review_revision)+1});
};
// Independent transactions isolate incomplete/stale rows and preserve successful approvals.
const bulkApproveImportReviews=async(db,u,b)=>{
 if(!allowed(u,'view')||!importedReviewPermissions(u).approve)throw Error('ليس لديك صلاحية اعتماد العقود المستوردة');
 if(b.confirmed!==true)throw Error('أكد مراجعة العقود المكتملة قبل الاعتماد الجماعي');
 const approvalNote=str(b.review_note,3000)||'تم تأكيد مراجعة واعتماد العقد المكتمل ضمن الاعتماد الجماعي.';
 if(!Array.isArray(b.entries)||!b.entries.length||b.entries.length>10)throw Error('حدد من 1 إلى 10 عقود في كل دفعة');
 const ids=new Set();
 for(const e of b.entries){if(!e||typeof e.review_id!=='string'||!Number.isInteger(e.expected_revision)||ids.has(e.review_id))throw Error('قائمة العقود غير صالحة أو مكررة');ids.add(e.review_id);}
 const results=[];
 for(const e of b.entries){
  try{
   const response=await db.transaction(()=>importedReviewAction(db,u,{...e,confirmed:true,review_note:approvalNote,bulk:true},'approve_import_review'));
   const result=await response.json();results.push({review_id:e.review_id,ok:true,id:result.id,duplicate:!!result.duplicate,status:result.status});
  }catch(err){results.push({review_id:e.review_id,ok:false,error:str(err?.message||'تعذر اعتماد العقد',500)});}
 }
 return json({ok:true,results});
};
export async function POST(req){
 try{const u=await identity();
 const db=env.DB,p=new URL(req.url).searchParams;
 if(p.get('action')==='upload_import_review')return await uploadImportDocument(db,u,p,req);
 if(p.get('action')==='upload')return await db.transaction(async()=>{if(!allowed(u,'edit'))throw Error('ليس لديك صلاحية رفع مستندات العقود');const c=await row(db,p.get('contract_id'),u,true);const name=str(p.get('name'),180);const mime=str(req.headers.get('content-type')||'application/pdf',100);
 const documentType=str(p.get('document_type')||'contract');
 if(c.contract_status==='archived')throw Error('لا يمكن تعديل مرفقات عقد مؤرشف');
 const replacingId=str(p.get('replaces_document_id'),40)||null;
 if(replacingId){
  const old=await db.prepare('SELECT id,document_type FROM client_documents WHERE id=? AND contract_id=? AND deleted_at IS NULL').bind(replacingId,c.id).first();
  if(!old||old.document_type!==documentType)throw Error('يجب استبدال مرفق نشط بنفس النوع ومن العقد نفسه');
  const approvedAI=await db.prepare('SELECT id FROM client_ai_imports WHERE document_id=?').bind(replacingId).first();
  if(approvedAI)throw Error('لا يمكن استبدال ملف عقد اعتمدت منه دفعات؛ أرفق ملحقًا جديدًا مع الاحتفاظ بالمستند الأصلي');
 }
 if(!['contract','contract_appendix','extra','deduction','claim','receipt','other'].includes(documentType))throw Error('نوع المرفق غير معتمد');
 const adjustmentId=str(p.get('adjustment_id'),40)||null,claimId=str(p.get('claim_id'),40)||null,receiptId=str(p.get('receipt_id'),40)||null;
 if(['extra','deduction'].includes(documentType)){
  if(!adjustmentId)throw Error('حدد بند الإضافة أو الخصم المرتبط بالمرفق');
  const record=await db.prepare('SELECT kind FROM client_adjustments WHERE id=? AND contract_id=?').bind(adjustmentId,c.id).first();
  if(!record||record.kind!==documentType)throw Error('الملحق لا يتبع العقد أو نوعه غير مطابق');
 }
 if(documentType==='claim'){
  if(!claimId)throw Error('حدد المطالبة التي يخصها المرفق');
  const claim=await db.prepare('SELECT id FROM client_claims WHERE id=? AND contract_id=?').bind(claimId,c.id).first();
  if(!claim)throw Error('المطالبة لا تتبع العقد');
 }
 if(documentType==='receipt'){
  if(!receiptId)throw Error('حدد سند الاستلام الذي يخصه المرفق');
  const payment=await db.prepare('SELECT id FROM client_receipts WHERE id=? AND contract_id=?').bind(receiptId,c.id).first();
  if(!payment)throw Error('السند لا يتبع العقد');
 }
 if(!name||!(/\.pdf$|\.png$|\.jpe?g$/i.test(name))||!['application/pdf','image/png','image/jpeg'].includes(mime))throw Error('يسمح بإرفاق PDF أو صورة JPG/PNG فقط');
 const upload=await uploadData(db,u,p,req,mime);if(upload.reply)return upload.reply;
 const hash=['contract','contract_appendix'].includes(documentType)?upload.hash:null;
 const key='client-finance/'+c.id+'/'+crypto.randomUUID(),id=crypto.randomUUID();
 await upload.store(key);
 const statements=[db.prepare('INSERT INTO client_documents(id,contract_id,name,mime,size,blob_key,uploaded_by,document_type,adjustment_id,claim_id,receipt_id,replaces_document_id,content_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(id,c.id,name,mime,upload.size,key,u.email,documentType,adjustmentId,claimId,receiptId,replacingId,hash)];
 if(replacingId){
  const locked=await db.prepare('SELECT id FROM client_documents WHERE id=? AND contract_id=? AND deleted_at IS NULL FOR UPDATE').bind(replacingId,c.id).first();
  if(!locked||await db.prepare('SELECT id FROM client_ai_imports WHERE document_id=?').bind(replacingId).first())throw Error('تغيّر المرفق أو اعتمدت دفعاته. حدّث الصفحة');
  statements.push(db.prepare('UPDATE client_documents SET deleted_at=now(),deleted_by=? WHERE id=? AND contract_id=? AND deleted_at IS NULL').bind(u.email,replacingId,c.id));
 }
 await db.batch(statements);
 await upload.cleanup();
 await addAudit(db,u,c.id,replacingId?'client_contract_file_replaced':'client_contract_file',{id,name,document_type:documentType,adjustment_id:adjustmentId,claim_id:claimId,replaces_document_id:replacingId});return json({ok:true,id});
 });
 const b=await input(req),action=str(b.action,40);
 if(action==='bulk_approve_import_reviews')return await bulkApproveImportReviews(db,u,b);
 return await db.transaction(async()=>{
 if(action==='delete_import_review_document'){
  const entry=await editableImportEntry(db,u,b.review_id);
  const d=await db.prepare('SELECT * FROM client_contract_import_documents WHERE id=? AND review_id=? AND deleted_at IS NULL').bind(str(b.document_id,40),entry.id).first();
  if(!d||d.financial_document_id)throw Error('المرفق غير متاح للحذف');
  await db.prepare('UPDATE client_contract_import_documents SET deleted_at=now(),deleted_by=? WHERE id=?').bind(u.email,d.id).run();
  await addAudit(db,u,entry.id,'client_contract_import_document_removed',{id:d.id,name:d.name});return json({ok:true});
 }
 if(['archive_import_review','restore_import_review'].includes(action))return archiveImportReview(db,u,b,action);
 if(['save_import_review','approve_import_review','link_import_review'].includes(action))return importedReviewAction(db,u,b,action);
 const perms=typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{};
 // Print/dispatch documentation is an audit event; it does not change the claim or cash.
 if(action==='record_claim_delivery'){
   if(!allowed(u,'view')||(u.role==='project_manager'&&perms['client_finance:print']!==true))throw Error('ليس لديك صلاحية توثيق طباعة المطالبة');
   const c=await row(db,str(b.contract_id,40),u);
   const cl=await db.prepare('SELECT id,claim_no,status FROM client_claims WHERE id=? AND contract_id=?').bind(str(b.claim_id,40),c.id).first();
   if(!cl||!['ready','issued'].includes(cl.status))throw Error('لا توجد مطالبة صالحة للتوثيق');
   const event=str(b.event,40),recipient=str(b.recipient,200);
   if(!['printed','email_prepared','email_confirmed'].includes(event))throw Error('نوع التوثيق غير صالح');
   if(event==='printed'){
     if(b.confirmed!==true)throw Error('أكد إتمام طباعة المطالبة أو حفظ PDF');
     await addAudit(db,u,cl.id,'client_claim_print_confirmed',{contract_id:c.id,claim_no:cl.claim_no,status:cl.status});
   }else{
     if(!allowed(u,'edit')||cl.status!=='issued')throw Error('ليس لديك صلاحية إرسال المطالبات الصادرة');
     if(!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(recipient))throw Error('حدد بريدًا إلكترونيًا صالحًا للعميل');
     if(event==='email_confirmed'){
       if(b.confirmed!==true)throw Error('أكد الإرسال الفعلي من بريدك');
       const prior=await db.prepare("SELECT details FROM audit WHERE record_id=? AND action='client_claim_email_prepared' ORDER BY at DESC,id DESC LIMIT 1").bind(cl.id).first();
       const details=prior?JSON.parse(prior.details||'{}'):{};
       if(details.recipient!==recipient)throw Error('جهّز رسالة البريد لنفس المستلم قبل تأكيد الإرسال');
     }
     await addAudit(db,u,cl.id,event==='email_prepared'?'client_claim_email_prepared':'client_claim_email_confirmed',{contract_id:c.id,claim_no:cl.claim_no,recipient,status:cl.status,transport:'user_mail_client'});
   }
   return json({ok:true});
 }

 // Site entitlement is independent of the claim and of collections. Only the
 // projects director may revoke or re-confirm a previously revoked approval.
 if(action==='set_installment_site_due'){
   if(!allowed(u,'view')||u.is_active===false||!u.email)throw Error('ليس لديك صلاحية اعتماد الاستحقاق الموقعي');
   const director=u.role==='projects_director',accept=b.site_due===true,revoke=b.site_due===false;
   if(!accept&&!revoke)throw Error('حدد حالة الاستحقاق الموقعي');
   if(revoke&&!director)throw Error('صلاحية إلغاء الاستحقاق لمدير عام المشاريع فقط');
   if(accept&&!(director||u.role==='admin'||canCertify(u,perms)))throw Error('ليس لديك صلاحية اعتماد الاستحقاق الموقعي');
   if(b.confirmed!==true)throw Error('يلزم التأكيد الصريح من الموقع');
   const c=await row(db,str(b.contract_id,40),u,true);
   if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
   const i=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=? FOR UPDATE').bind(str(b.installment_id,40),c.id).first();
   if(!i||i.status!=='scheduled'||Number(i.amount_ex_vat)<=0)throw Error('الدفعة غير متاحة للاعتماد الموقعي');
   if(accept){
     if(i.site_due_confirmed_at)return json({ok:true,duplicate:true,installment:i});
     if(i.site_due_revoked_at&&!director)throw Error('صلاحية إعادة اعتماد الاستحقاق لمدير عام المشاريع فقط');
     const now=new Date().toISOString(),today=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
     const dueDate=i.due_date?String(i.due_date).slice(0,10):today;
     if(dueDate>today)throw Error('لم يحل تاريخ الاستحقاق التعاقدي');
     await db.prepare('UPDATE client_installments SET site_due_confirmed_at=?,site_due_confirmed_by=?,site_due_confirmed_name=?,site_due_date=?,progress_percent=100 WHERE id=? AND contract_id=? AND site_due_confirmed_at IS NULL').bind(now,u.email,str(u.username||u.email,150),dueDate,i.id,c.id).run();
     await addAudit(db,u,i.id,'client_installment_site_due_confirmed',{contract_id:c.id,installment_no:i.installment_no,due_date:dueDate,confirmed_at:now});
   }else{
     if(!i.site_due_confirmed_at)return json({ok:true,duplicate:true});
     const reason=str(b.reason,1000);if(!reason)throw Error('اذكر سبب إلغاء الاستحقاق الموقعي');
     await db.prepare('UPDATE client_installments SET site_due_confirmed_at=NULL,site_due_confirmed_by=NULL,site_due_confirmed_name=NULL,site_due_date=NULL,site_due_revoked_at=?,site_due_revoked_by=?,site_due_revoked_reason=? WHERE id=? AND contract_id=? AND site_due_confirmed_at IS NOT NULL').bind(new Date().toISOString(),u.email,reason,i.id,c.id).run();
     await addAudit(db,u,i.id,'client_installment_site_due_revoked',{contract_id:c.id,installment_no:i.installment_no,reason,previous_confirmed_at:i.site_due_confirmed_at,previous_confirmed_by:i.site_due_confirmed_by,previous_due_date:i.site_due_date});
   }
   const persisted=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=?').bind(i.id,c.id).first();
   if(!persisted||Boolean(persisted.site_due_confirmed_at)!==accept)throw Error('تعذر تثبيت حالة الاستحقاق؛ أعد المحاولة');
   return json({ok:true,installment:persisted});
 }
 const isApproving=action==='approve_adjustment';
 const isDeleting=['archive_contract','delete_contract','restore_contract'].includes(action);
 const certifying=action==='approve_due_installment',installmentProgress=action==='update_installment_progress';
 if(u.role==='project_manager'&&!certifying&&!(action==='update_project_progress'&&allowed(u,'progress'))&&!(installmentProgress&&(canCertify(u,perms)||allowed(u,'progress'))))throw Error('ليس لديك صلاحية تنفيذ هذه الحركة المالية');
 if(installmentProgress){if(!(allowed(u,'edit')||canCertify(u,perms)||allowed(u,'progress')))throw Error('ليس لديك صلاحية تحديث تحقق شرط الدفعة');}
 else if(certifying){if(!canCertify(u,perms))throw Error('ليس لديك صلاحية اعتماد الدفعات المستحقة');}
 else if(action==='update_project_progress'){if(!allowed(u,'progress'))throw Error('ليس لديك صلاحية تحديث الإنجاز');}
 else if(isApproving){
   if(!(u.role==='admin'||u.role==='projects_director'||perms['client_finance:approve']===true))throw Error('ليس لديك صلاحية اعتماد ملاحق العقود');
 }else if(isDeleting){
   if(!(u.role==='admin'||(perms['client_finance:delete']!==false&&(u.role==='finance'||perms['client_finance:delete']===true))))throw Error('ليس لديك صلاحية حذف أو استعادة العقود');
 }else if(!allowed(u,'edit'))throw Error('ليس لديك صلاحية تحرير العقود المالية');
 if(action==='bulk_import_contracts'){
 const list=b.contracts;
 if(!Array.isArray(list)||!list.length||list.length>500)throw Error('استيراد من 1 إلى 500 عقد في العملية');
 const categories=['سباكة وكهرباء','تشطيبات عامة','أعمال عظم','أعمال تكييف','أعمال دفاع مدني'];
 const keyset=new Set(),statements=[],result=[],errs=[];
 for(let j=0;j<list.length;j++){
  const x=list[j]||{},line=Number(x.line)||j+2;
  const company=str(x.company),customer=str(x.customer),project=str(x.project_name),manager=str(x.project_manager),
    number=str(x.contract_no,90),type=str(x.contract_type);
  const prefix='صف '+line+': ';
  if(!company||!customer||!project||!manager||!number){errs.push(prefix+'بيانات العقد الأساسية ناقصة');continue;}
  try{checkCompany(u,company);}catch{errs.push(prefix+'الشركة خارج نطاق الصلاحيات');continue;}
  if(!categories.includes(type)){errs.push(prefix+'نوع العقد غير صالح');continue;}
  let start,end,signed,base,vat,retention;
  try{
    start=date(x.start_date);end=date(x.end_date);signed=date(x.signed_date);
    base=amt(x.base_ex_vat);vat=Number(x.vat_rate===undefined||x.vat_rate===''?15:x.vat_rate)/100;retention=amt(x.retention_percent||0);
    if(end<start||!Number.isFinite(vat)||vat<0||vat>1||retention>100)throw Error('تواريخ العقد أو النسب غير صحيحة');
  }catch{errs.push(prefix+'التاريخ أو المبلغ أو النسبة غير صالحة');continue;}
  const signature=company+'::'+number;
  if(keyset.has(signature)){errs.push(prefix+'رقم العقد مكرر ضمن الملف');continue;}
  keyset.add(signature);
  const id=crypto.randomUUID();
  result.push({id,company,number});
  statements.push(db.prepare('INSERT INTO client_contracts(id,company,customer,project_name,project_manager,start_date,end_date,contract_no,contract_type,signed_date,base_ex_vat,vat_rate,notes,created_by,customer_phone,customer_email,customer_vat_no,site_location,contract_subject,client_reference,retention_percent,project_progress_percent,closure_date,unit_count,unit_type,actual_project_cost,maintenance_percent,contract_status,opening_received,opening_received_date,project_record_id,proposed_project_name,department,site_engineer,proposed_department,contract_addendum,contract_attachment_reference) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,company,customer,project,manager,start,end,number,type,signed,base,vat,str(x.notes,3000),u.email,str(x.customer_phone,50),str(x.customer_email,200),str(x.customer_vat_no,40),str(x.site_location,400),str(x.contract_subject,1000),str(x.client_reference,120),retention,...projectMetrics(x,{},start),['active','completed','suspended'].includes(x.contract_status)?x.contract_status:'active',...openingValues(x,{},base*(1+vat)),str(x.project_record_id)||null,...contractExtra(x)));
  statements.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),u.email,id,'client_contract_bulk_import',new Date().toISOString(),JSON.stringify({company,contract_no:number})));
 }
 if(errs.length)return json({error:'الاستيراد مرفوض بسبب أخطاء في البيانات؛ لم يُحفظ أي عقد',details:errs.slice(0,100)},422);
 // One transaction: even unique contract numbers against existing records cause full rollback.
 try{await db.batch(statements);}catch(e){
   if(/unique|duplicate|constraint/i.test(String(e.message||'')))return json({error:'يوجد رقم عقد مسجل مسبقًا لنفس الشركة؛ لم يُحفظ أي عقد'},409);
   throw e;
 }
 return json({ok:true,imported:result.length});
 }
 if(action==='create_contract'){
 const company=str(b.company),customer=str(b.customer),project=str(b.project_name),manager=str(b.project_manager),
 number=str(b.contract_no,90),type=str(b.contract_type);
 if(!company||!customer||!project||!manager||!number)throw Error('استكمل بيانات العقد والمشروع ومديره');
 checkCompany(u,company);
 const categories=['سباكة وكهرباء','تشطيبات عامة','أعمال عظم','أعمال تكييف','أعمال دفاع مدني'];if(!categories.includes(type))throw Error('نوع العقد غير معتمد');
 const start=date(b.start_date),end=date(b.end_date),signed=date(b.signed_date);
 if(end<start)throw Error('نهاية المشروع تسبق بدايته');
 const base=amt(b.base_ex_vat),vat=Number(b.vat_rate??15)/100;
 if(!Number.isFinite(vat)||vat<0||vat>1)throw Error('نسبة الضريبة غير صالحة');
 const id=crypto.randomUUID();
 const retention=amt(b.retention_percent??0);if(retention>100)throw Error('نسبة حجز الضمان لا تتجاوز 100%');
 await db.prepare('INSERT INTO client_contracts(id,company,customer,project_name,project_manager,start_date,end_date,contract_no,contract_type,signed_date,base_ex_vat,vat_rate,notes,created_by,customer_phone,customer_email,customer_vat_no,site_location,contract_subject,client_reference,retention_percent,project_progress_percent,closure_date,unit_count,unit_type,actual_project_cost,maintenance_percent,contract_status,opening_received,opening_received_date,project_record_id,proposed_project_name,department,site_engineer,proposed_department,contract_addendum,contract_attachment_reference) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
 .bind(id,company,customer,project,manager,start,end,number,type,signed,base,vat,str(b.notes,3000),u.email,
 str(b.customer_phone,50),str(b.customer_email,200),str(b.customer_vat_no,40),str(b.site_location,400),str(b.contract_subject,1000),str(b.client_reference,120),retention,...projectMetrics(b,{},start),['active','completed','suspended'].includes(b.contract_status)?b.contract_status:'active',...openingValues(b,{},base*(1+vat)),str(b.project_record_id)||null,...contractExtra(b)).run();
 await addAudit(db,u,id,'client_contract_created',{contract_no:number,company});return json({ok:true,id});
 }
 const c=await row(db,str(b.contract_id),u,isDeleting||certifying||installmentProgress||action==='save_opening_allocation'||action==='issue_claim'||action==='update_project_cost'||action==='update_contract'||action==='add_receipt');
 if(String(c.notes||'').split('\n').some(line=>line.trim().startsWith('مراجعة إلزامية قبل المطالبة:'))&&['approve_due_installment','approve_ai_schedule','add_installment','add_installment_item','save_opening_allocation','issue_claim','record_claim_client_approval','add_receipt','add_adjustment','approve_adjustment'].includes(action))throw Error('العقد معتمد إدارياً؛ استكمل المراجعة الموثقة وأزل تنبيه المراجعة الإلزامية من بيانات العقد قبل تنفيذ حركة مالية.');
 if(action==='save_opening_allocation'){
  if(!(u.role==='admin'||u.role==='finance'||perms['client_finance:approve']===true))throw Error('ليس لديك صلاحية تسوية الرصيد الافتتاحي');
  if(b.confirmed!==true||!['active','completed'].includes(c.contract_status))throw Error('أكد مراجعة توزيع الرصيد الافتتاحي');
  const rows=unique(await db.prepare("SELECT *,client_installment_contractual_gross(id) AS contractual_gross FROM client_installments WHERE contract_id=? AND status='scheduled' ORDER BY sequence_no FOR UPDATE").bind(c.id).all());
  if(!rows.length||rows.some(i=>i.pm_approved_at))throw Error('لا يمكن تعديل التوزيع بعد اعتماد أي دفعة');
  if((await db.prepare("SELECT id FROM client_claims WHERE contract_id=? AND status<>'cancelled' LIMIT 1").bind(c.id).first()))throw Error('توجد مطالبات سابقة؛ راجع التسوية المالية');
  if((await db.prepare('SELECT id FROM client_receipts WHERE contract_id=? LIMIT 1').bind(c.id).first()))throw Error('توجد تحصيلات جديدة؛ لا تعدل التوزيع الافتتاحي إلا بتسوية مالية موثقة');
  if(!Array.isArray(b.allocations)||b.allocations.length!==rows.length||new Set(b.allocations.map(x=>x.id)).size!==rows.length)throw Error('حدد المبلغ السابق لجميع الدفعات');
  const entries=rows.map(i=>{const a=b.allocations.find(x=>x.id===i.id);if(!a||a.amount_inc_vat===''||a.amount_inc_vat==null)throw Error('حدد مبلغ كل دفعة صراحة');const value=amt(a.amount_inc_vat),gross=amt(i.contractual_gross);if(value>gross)throw Error('المبلغ السابق أكبر من الدفعة '+i.installment_no);return {id:i.id,value}});
  if(Math.round(entries.reduce((v,e)=>v+e.value,0)*100)!==Math.round(Number(c.opening_received||0)*100))throw Error('مجموع التوزيع لا يساوي الرصيد الافتتاحي');
  for(const e of entries)await db.prepare('UPDATE client_installments SET opening_credit_inc_vat=?,opening_credit_confirmed_at=now(),opening_credit_confirmed_by=? WHERE id=? AND contract_id=?').bind(e.value,u.email,e.id,c.id).run();
  await addAudit(db,u,c.id,'client_opening_credit_allocated',{allocations:entries,opening_received:c.opening_received,opening_received_date:c.opening_received_date});return json({ok:true});
 }
 if(installmentProgress){
  if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
  const i=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=? FOR UPDATE').bind(str(b.installment_id,40),c.id).first();
  if(!i||i.status!=='scheduled'||i.pm_approved_at||i.site_due_confirmed_at||await db.prepare('SELECT id FROM client_claims WHERE installment_id=?').bind(i.id).first())throw Error('لا يمكن تعديل تحقق الشرط بعد اعتماد الدفعة أو إنشاء مطالبة');
  if(b.progress_percent===''||b.progress_percent==null)throw Error('أدخل نسبة تحقق شرط الدفعة');
  const progress=amt(b.progress_percent);if(progress>100)throw Error('النسبة يجب أن تكون بين 0 و100');
  if(Number(b.expected_progress_percent)!==Number(i.progress_percent))throw Error('تغيرت نسبة الدفعة، حدّث العقد أولًا');
  await db.prepare('UPDATE client_installments SET progress_percent=? WHERE id=? AND contract_id=? AND pm_approved_at IS NULL AND site_due_confirmed_at IS NULL').bind(progress,i.id,c.id).run();
  await addAudit(db,u,c.id,'client_installment_progress_updated',{installment_id:i.id,previous:i.progress_percent,progress});
  return json({ok:true,progress_percent:progress});
 }
 if(certifying){
  if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
  const i=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=? FOR UPDATE').bind(str(b.installment_id,40),c.id).first();
  if(!i||i.status!=='scheduled'||Number(i.amount_ex_vat)<=0)throw Error('الدفعة غير متاحة للاعتماد');
  const existing=await db.prepare('SELECT * FROM client_claims WHERE installment_id=? AND contract_id=?').bind(i.id,c.id).first();
  if(existing?.certificate_data&&existing.status!=='cancelled')return json({ok:true,claim:existing,duplicate:true});
  if(existing||i.pm_approved_at)throw Error('الدفعة مرتبطة بمطالبة سابقة. راجع سجل المطالبات');
  if(!i.site_due_confirmed_at)throw Error('أكد الاستحقاق الموقعي قبل توليد المطالبة');
  if(Number(i.progress_percent)!==100)throw Error('احفظ تحقق شرط الدفعة بنسبة 100% قبل الاعتماد؛ لا تعني نسبة الدفعة من العقد تحقق إنجازها');
  const expected=i.payment_percent==null?null:Number(i.payment_percent);
  const due=await db.prepare('SELECT client_installment_net_due(?::uuid) AS net').bind(i.id).first();
  if(due?.net==null)throw Error('راجع توزيع الرصيد الافتتاحي أو حجز الضمان أو التحصيلات غير المرتبطة أولًا');
  if(Number(due.net)<=0)throw Error('الدفعة مغطاة بالرصيد السابق؛ لا مطالبة جديدة');
  if(b.net_due_inc_vat!==Number(due.net))throw Error('تغير صافي المستحق؛ أعد تحميل العقد وراجعه');
  if(b.confirmed!==true||b.payment_percent!==expected||b.amount_ex_vat!==Number(i.amount_ex_vat)||
     b.vat_rate!==Number(c.vat_rate)||b.contract_no!==c.contract_no)throw Error('راجع الدفعة والنسبة والقيمة قبل الاعتماد');
  const approved=await db.prepare(`UPDATE client_installments SET pm_approved_by=?,pm_approved_name=?,pm_approved_at=now()
    WHERE id=? AND contract_id=? AND status='scheduled' AND pm_approved_at IS NULL AND site_due_confirmed_at IS NOT NULL AND progress_percent=100
    AND (due_date IS NULL OR due_date<=(now() AT TIME ZONE 'Asia/Riyadh')::date) RETURNING id`)
    .bind(u.email,str(u.username||u.email,150),i.id,c.id).first();
  if(!approved)throw Error('لم يحل تاريخ استحقاق الدفعة أو سبق اعتمادها');
  await db.prepare('SELECT auto_generate_client_claims()').first();
  const claim=await db.prepare('SELECT * FROM client_claims WHERE contract_id=? AND installment_id=?').bind(c.id,i.id).first();
  if(!claim?.certificate_data||!claim.certificate_no)throw Error('لم يكتمل إنشاء المستخلص، أُلغي الاعتماد');
  await addAudit(db,u,c.id,'client_installment_certified',{installment_id:i.id,claim_id:claim.id,certificate_no:claim.certificate_no,payment_percent:expected,amount_ex_vat:i.amount_ex_vat});
  return json({ok:true,claim});
 }
 if(action==='save_ai_draft'){
  if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
  const doc=await contractSource(db,c.id,str(b.document_id,40));
  if(doc.imported)throw Error('تم استيراد هذا المستند سابقًا');
  if(!Array.isArray(b.draft?.installments)||b.draft.installments.length>30)throw Error('نتيجة استخراج غير صالحة');
  await db.prepare('UPDATE client_documents SET ai_draft=?::jsonb WHERE id=? AND contract_id=?').bind(JSON.stringify(b.draft),doc.id,c.id).run();
  return json({ok:true});
 }
 if(action==='update_project_cost'){
  if(c.contract_status==='archived')throw Error('استعد العقد من الأرشيف قبل تعديله');
  if(!allowed(u,'edit'))throw Error('ليس لديك صلاحية تعديل التكلفة');
  const raw=b.actual_project_cost;
  if(!['number','string'].includes(typeof raw)||String(raw).trim()==='')throw Error('أدخل التكلفة الفعلية للمشروع');
  const cost=amt(raw);
  const currentCost=c.actual_project_cost==null?null:Number(c.actual_project_cost);
  const expected=b.expected_actual_project_cost==null?null:Number(b.expected_actual_project_cost);
  if(!Object.prototype.hasOwnProperty.call(b,'expected_actual_project_cost')||expected!==currentCost)throw Error('تغيرت التكلفة منذ فتح النافذة؛ حدّث السجل وأعد المحاولة');
  await db.prepare('UPDATE client_contracts SET actual_project_cost=?,updated_at=now() WHERE id=?').bind(cost,c.id).run();
  await addAudit(db,u,c.id,'client_project_cost_updated',{previous:currentCost,actual_project_cost:cost});
  return json({ok:true,actual_project_cost:cost});
 }
 if(action==='update_project_progress'){
  if(c.contract_status==='archived')throw Error('العقد مؤرشف');
  const progress=Number(b.project_progress_percent);if(b.project_progress_percent===''||b.project_progress_percent===null||!Number.isFinite(progress)||progress<0||progress>100)throw Error('نسبة الإنجاز غير صالحة');
  await db.prepare('UPDATE client_contracts SET project_progress_percent=?,updated_at=now() WHERE id=?').bind(progress,c.id).run();
  await addAudit(db,u,c.id,'client_project_progress_updated',{previous:c.project_progress_percent,progress});return json({ok:true});
 }
 if(action==='delete_document'){
  if(c.contract_status==='archived')throw Error('لا يمكن حذف مرفق من عقد مؤرشف');
  const doc=await db.prepare('SELECT * FROM client_documents WHERE id=? AND contract_id=? AND deleted_at IS NULL').bind(str(b.document_id,40),c.id).first();
  if(!doc)throw Error('المرفق غير موجود أو تم مسحه سابقًا');
  const approvedAI=await db.prepare('SELECT id FROM client_ai_imports WHERE document_id=?').bind(doc.id).first();
  if(approvedAI)throw Error('لا يمكن مسح مستند اعتمدت منه دفعات. يُحتفظ به لإثبات مصدر المستخلصات.');
  await db.prepare('UPDATE client_documents SET deleted_at=now(),deleted_by=? WHERE id=? AND contract_id=? AND deleted_at IS NULL').bind(u.email,doc.id,c.id).run();
  await addAudit(db,u,c.id,'client_contract_document_removed',{document_id:doc.id,name:doc.name,document_type:doc.document_type});
  return json({ok:true,deleted:true});
 }
 if(action==='update_contract'){
 if(c.contract_status==='archived')throw Error('استعد العقد من الأرشيف قبل تعديله');
 if(!allowed(u,'edit'))throw Error('ليس لديك صلاحية تعديل العقد');
 const start=date(b.start_date||c.start_date),end=date(b.end_date||c.end_date),signed=date(b.signed_date||c.signed_date);
 if(end<start)throw Error('نهاية المشروع تسبق البداية');
 const existing=await db.prepare('SELECT count(*) AS count FROM client_installments WHERE contract_id=?').bind(c.id).first();
 const payment=await db.prepare('SELECT count(*) AS count FROM client_receipts WHERE contract_id=?').bind(c.id).first();
 const newCompany=str(b.company??c.company),newNumber=str(b.contract_no??c.contract_no,90),newProjectId=str(b.project_record_id??c.project_record_id,90);
 if(!newCompany||!normalizeImportNumber(newNumber))throw Error('الشركة المنفذة ورقم العقد مطلوبان');
 const identityChanged=newCompany!==c.company||newNumber!==c.contract_no,linkChanged=newProjectId!==String(c.project_record_id||'');
 if(identityChanged||linkChanged){
  if(!scopeContains(u.companies,newCompany)||!scopeContains(u.projects,newProjectId))throw Error('ليس لديك صلاحية على الشركة أو المشروع المختار');
  const project=await db.prepare("SELECT id,company,data FROM records WHERE module='projects' AND id=? FOR SHARE").bind(newProjectId).first();const pd=project?JSON.parse(project.data||'{}'):{};
  if(!project||pd._deleted||pd._archived||!pd.name||(project.company!==newCompany&&!(Array.isArray(pd._shared_companies)&&pd._shared_companies.includes(newCompany))))throw Error('المشروع غير متاح للشركة المنفذة؛ اختر مشروعًا مطابقًا');
  if(identityChanged){
   if(b.identity_confirmed!==true||!str(b.identity_change_reason,500))throw Error('أكد سبب تغيير الشركة المنفذة أو رقم العقد');
   if(Number(payment?.count)||await db.prepare('SELECT id FROM client_claims WHERE contract_id=? LIMIT 1').bind(c.id).first()||await db.prepare('SELECT id FROM client_installments WHERE contract_id=? AND (opening_credit_confirmed_at IS NOT NULL OR pm_approved_at IS NOT NULL) LIMIT 1').bind(c.id).first())throw Error('لا يمكن تغيير هوية عقد عليه مطالبات أو تحصيلات أو دفعات معتمدة؛ راجع التسوية المالية');
  }
  const duplicates=unique(await db.prepare('SELECT id,contract_no,project_record_id FROM client_contracts WHERE company=? AND id<>? FOR SHARE').bind(newCompany,c.id).all());
  if(duplicates.some(x=>normalizeImportNumber(x.contract_no)===normalizeImportNumber(newNumber)))throw Error('رقم العقد مستخدم في الشركة المختارة');
  b.project_name=pd.name;
 }
 const newBase=amt(b.base_ex_vat??c.base_ex_vat),newVat=Number(b.vat_rate===undefined?Number(c.vat_rate)*100:b.vat_rate)/100;
 if(!Number.isFinite(newVat)||newVat<0||newVat>1)throw Error('نسبة ضريبة غير صالحة');
 const amountChanged=Math.abs(newBase-Number(c.base_ex_vat))>=.005,vatChanged=Math.abs(newVat-Number(c.vat_rate))>0.0000001;
 const retention=amt(b.retention_percent??c.retention_percent);if(retention>100)throw Error('نسبة الحجز غير صالحة');
 const historicalCapacity=await checkTotal(db,c),updatedCapacity=await checkTotal(db,{...c,base_ex_vat:newBase});
 const historicalTotal=Math.round(historicalCapacity*(1+Number(c.vat_rate))*100)/100;
 const updatedTotal=Math.round(updatedCapacity*(1+newVat)*100)/100;
 const unchangedContractAmount=Math.abs(updatedTotal-historicalTotal)<.005;
 const rawOpening=amt(b.opening_received===undefined?c.opening_received||0:b.opening_received||0);
 const rawCutoff=b.opening_received_date===undefined?c.opening_received_date:b.opening_received_date;
 const openingChanged=rawOpening!==Number(c.opening_received||0)||String(rawCutoff||'').slice(0,10)!==String(c.opening_received_date||'').slice(0,10);
 const financialChanged=amountChanged||vatChanged||openingChanged||retention!==Number(c.retention_percent||0);
 const financialReason=str(b.financial_change_reason,500);
 if(financialChanged){
  if(b.financial_confirmed!==true||!financialReason)throw Error('أكد سبب تعديل القيمة المالية أو الضريبة أو الرصيد الافتتاحي أو حجز الضمان');
  if(Number(payment?.count)||await db.prepare('SELECT id FROM client_claims WHERE contract_id=? LIMIT 1').bind(c.id).first()||await db.prepare('SELECT id FROM client_installments WHERE contract_id=? AND (opening_credit_confirmed_at IS NOT NULL OR pm_approved_at IS NOT NULL) LIMIT 1').bind(c.id).first())throw Error('توجد مطالبات أو تحصيلات أو دفعات معتمدة؛ لا تُغيّر قيمها التاريخية. استخدم ملحقًا أو تسوية مالية موثقة');
 }
 const excessConfirmed=financialChanged&&b.overpayment_confirmed===true;
 const opening=openingValues(b,c,updatedTotal,unchangedContractAmount,excessConfirmed);
 const scheduleChanges=amountChanged&&Number(existing?.count)?await revisePendingSchedule(db,c,updatedCapacity):[];
 const receipts=unique(await db.prepare('SELECT paid_at,amount_inc_vat FROM client_receipts WHERE contract_id=?').bind(c.id).all());
 if(opening[0]>0&&receipts.some(r=>String(r.paid_at).slice(0,10)<=opening[1]))throw Error('توجد دفعات مسجلة حتى تاريخ الرصيد الافتتاحي؛ لا تجمعها مرة أخرى ضمن الرصيد الافتتاحي');
 const receiptsTotal=receipts.reduce((v,r)=>v+Number(r.amount_inc_vat),0);
 const unchangedHistoricalOpening=unchangedContractAmount&&opening[0]===Number(c.opening_received||0)&&String(opening[1]||'')===String(c.opening_received_date||'').slice(0,10);
 if(opening[0]+receiptsTotal>updatedTotal+.02&&!unchangedHistoricalOpening&&!(excessConfirmed&&receiptsTotal===0))throw Error('إجمالي التحصيل يتجاوز قيمة العقد؛ أكد مراجعة الرصيد الزائد');
 await db.prepare('UPDATE client_contracts SET company=?,contract_no=?,customer=?,project_name=?,project_manager=?,start_date=?,end_date=?,signed_date=?,contract_type=?,base_ex_vat=?,vat_rate=?,customer_phone=?,customer_email=?,customer_vat_no=?,site_location=?,contract_subject=?,client_reference=?,retention_percent=?,notes=?,contract_status=?,project_progress_percent=?,closure_date=?,unit_count=?,unit_type=?,actual_project_cost=?,maintenance_percent=?,opening_received=?,opening_received_date=?,project_record_id=?,proposed_project_name=?,department=?,site_engineer=?,proposed_department=?,contract_addendum=?,contract_attachment_reference=?,updated_at=now() WHERE id=?')
 .bind(newCompany,newNumber,str(b.customer||c.customer),str(b.project_name||c.project_name),str(b.project_manager||c.project_manager),start,end,signed,str(b.contract_type||c.contract_type),newBase,newVat,
 str(b.customer_phone??c.customer_phone,50),str(b.customer_email??c.customer_email,200),str(b.customer_vat_no??c.customer_vat_no,40),
 str(b.site_location??c.site_location,400),str(b.contract_subject??c.contract_subject,1000),str(b.client_reference??c.client_reference,120),retention,str(b.notes??c.notes,3000),
 ['active','completed','suspended'].includes(b.contract_status)?b.contract_status:c.contract_status,...projectMetrics(b,c,start),...opening,newProjectId||null,...contractExtra(b,c),c.id).run();
 for(const change of scheduleChanges)await db.prepare("UPDATE client_installments SET amount_ex_vat=?,percentage_basis=? WHERE id=? AND contract_id=? AND status='scheduled' AND pm_approved_at IS NULL AND opening_credit_confirmed_at IS NULL").bind(change.amount,change.basis,change.id,c.id).run();
 await addAudit(db,u,c.id,'client_contract_updated',{customer:b.customer,manager:b.project_manager,previous_company:c.company,company:newCompany,previous_contract_no:c.contract_no,contract_no:newNumber,identity_change_reason:identityChanged?str(b.identity_change_reason,500):null,previous_opening:c.opening_received,opening_received:opening[0],opening_received_date:opening[1],previous_opening_date:c.opening_received_date,financial_change_reason:financialChanged?financialReason:null,previous_base:Number(c.base_ex_vat),base_ex_vat:newBase,previous_vat:Number(c.vat_rate),vat_rate:newVat,previous_retention:Number(c.retention_percent||0),retention_percent:retention,overpayment_confirmed:excessConfirmed&&opening[0]>updatedTotal,schedule_changes:scheduleChanges});return json({ok:true,repriced_installments:scheduleChanges.length});
 }
 if(action==='approve_ai_schedule'){
  if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
  const documentId=str(b.document_id,40),doc=await contractSource(db,c.id,documentId);
  if(doc.imported)throw Error('اعتُمدت دفعات هذا الملف أو نسخة مطابقة له مسبقًا');
  if(!doc||!['contract','contract_appendix'].includes(doc.document_type))throw Error('يجب اختيار عقد أو ملحق معتمد مرفق لنفس العقد');
  const already=await db.prepare('SELECT id FROM client_ai_imports WHERE document_id=?').bind(documentId).first();
  if(already)throw Error('تم اعتماد بنود هذا المستند سابقًا. لن تُكرر الدفعات');
  const plans=b.installments;
  if(!Array.isArray(plans)||plans.length<1||plans.length>30)throw Error('الحد الأقصى 30 دفعة للعقد');
  const existingCount=await db.prepare('SELECT count(*) AS n FROM client_installments WHERE contract_id=?').bind(c.id).first();
  if(Number(existingCount?.n||0)+plans.length>30)throw Error('لا يمكن تجاوز 30 دفعة إجمالًا لهذا العقد');
  const existing=unique(await db.prepare("SELECT amount_ex_vat FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((t,x)=>t+Number(x.amount_ex_vat),0);
  const capacity=await checkTotal(db,c);
  const statements=[],dueKeys=new Set();let requested=0,requestedPercent=0;
  const existingPercent=unique(await db.prepare("SELECT payment_percent FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((z,x)=>z+Number(x.payment_percent||0),0);
  for(let ix=0;ix<plans.length;ix++){
   const p=plans[ix]||{},due=p.due_date?date(p.due_date):null,percent=p.payment_percent===''||p.payment_percent===undefined||p.payment_percent===null?null:amt(p.payment_percent),
    value=percent===null?amt(p.amount_ex_vat):Math.round(capacity*percent)/100,title=str(p.title,160),desc=str(p.description,1500),rawItems=p.items||[];
   if(percent!==null&&(percent<=0||percent>100))throw Error('نسبة الدفعة غير صالحة');if(percent!==null)requestedPercent+=percent;
   if(value<=0||!title)throw Error('دفعة رقم '+(ix+1)+': العنوان والمبلغ مطلوبان');
   if(!Array.isArray(rawItems)||rawItems.length>50)throw Error('دفعة رقم '+(ix+1)+': عدد البنود يتجاوز 50');
   if(!due&&!(p.milestone===true&&desc))throw Error('حدّد تاريخ الاستحقاق أو اكتب شرط إنجاز المرحلة');
   if(amt(p.amount_ex_vat)!==value)throw Error('تغيّرت قيمة العقد أو الدفعة. راجع المبلغ المحسوب من النسبة');
   const signature=title+'|'+(due||desc);
   if(dueKeys.has(signature))throw Error('تكرار نفس الدفعة بتاريخ الاستحقاق');dueKeys.add(signature);
   requested+=value;const id=crypto.randomUUID();
   const progress=amt(p.progress_percent||0);if(progress>100)throw Error('نسبة إنجاز غير صالحة');
   statements.push(db.prepare('INSERT INTO client_installments(id,contract_id,title,description,due_date,amount_ex_vat,progress_percent,milestone_type,payment_percent,source_document_id,source_excerpt,percentage_basis) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(id,c.id,title,desc,due,value,progress,'ai_contract_reviewed',percent,doc.id,str(p.source,300),capacity));
   let itemAmount=0;const itemCodes=new Set();
   for(let j=0;j<rawItems.length;j++){
    const item=rawItems[j]||{},itemCode=str(item.item_code||'AI-'+(j+1),50),description=str(item.description,900);
    const qty=Number(item.quantity),unitPrice=amt(item.unit_price_ex_vat);
    if(!description||!Number.isFinite(qty)||qty<=0||qty>100000000||itemCodes.has(itemCode))throw Error('تفاصيل بند غير صالحة في الدفعة '+(ix+1));
    itemCodes.add(itemCode);itemAmount+=Math.round(qty*unitPrice*100)/100;
    statements.push(db.prepare('INSERT INTO client_installment_items(id,installment_id,contract_id,item_code,description,quantity,unit,unit_price_ex_vat,created_by) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(),id,c.id,itemCode,description,qty,str(item.unit||'بند',50),unitPrice,u.email));
   }
   if(itemAmount>value+0.005)throw Error('قيمة بنود الدفعة رقم '+(ix+1)+' تتجاوز إجمالي الدفعة');
  }
  if(existingPercent+requestedPercent>100.0001)throw Error('النسب التعاقدية المستخرجة تتجاوز 100%');
  if(existing+requested>capacity+0.005)throw Error('مجموع الدفعات المستخرجة يتجاوز المتبقي من قيمة العقد قبل الضريبة');
  statements.push(db.prepare('INSERT INTO client_ai_imports(id,contract_id,document_id,installment_count,total_ex_vat,approved_by) VALUES(?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),c.id,documentId,plans.length,Math.round(requested*100)/100,u.email));
  statements.push(db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),u.email,c.id,'ai_installment_schedule_approved',new Date().toISOString(),JSON.stringify({document_id:documentId,installments:plans.length,total_ex_vat:requested})));
  try{await db.batch(statements)}catch(err){if(/unique|duplicate/i.test(String(err.message||'')))throw Error('هذه الدفعات مستوردة مسبقًا');throw err;}
  await db.prepare('SELECT auto_generate_client_claims()').first();
  return json({ok:true,imported:plans.length,total_ex_vat:Math.round(requested*100)/100});
 }
 if(['archive_contract','delete_contract','restore_contract'].includes(action)){
 if(u.role!=='admin'&&u.role!=='finance'&&!(typeof u.permissions==='string'?JSON.parse(u.permissions||'{}'):u.permissions||{})['client_finance:delete'])throw Error('ليس لديك صلاحية حذف أو استعادة العقود');
 if(action==='restore_contract'){
  if(c.contract_status!=='archived')throw Error('العقد غير مؤرشف');
  const prior=await db.prepare("SELECT details FROM audit WHERE record_id=? AND action='client_contract_archived' ORDER BY at DESC LIMIT 1").bind(c.id).first();
   let status='active';
   try{const detail=typeof prior?.details==='string'?JSON.parse(prior.details):prior?.details;if(['active','completed','suspended'].includes(detail?.prior_status))status=detail.prior_status;}catch{}
   await db.prepare("UPDATE client_contracts SET contract_status=?,updated_at=now() WHERE id=?").bind(status,c.id).run();
  await addAudit(db,u,c.id,'client_contract_restored',{contract_no:c.contract_no});
  return json({ok:true,restored:true});
 }
 const entities=['client_installments','client_adjustments','client_receipts','client_claims','client_documents','client_ai_imports'];
 const counts=await Promise.all(entities.map(t=>db.prepare('SELECT count(*) AS n FROM '+t+' WHERE contract_id=?').bind(c.id).first()));
 const linked=counts.reduce((n,x)=>n+Number(x?.n||0),0);
  // Both removal actions are reversible; financial records and attachments remain intact.
 if(c.contract_status==='archived')throw Error('العقد مؤرشف بالفعل');
 await db.prepare("UPDATE client_contracts SET contract_status='archived',updated_at=now() WHERE id=?").bind(c.id).run();
 await addAudit(db,u,c.id,'client_contract_archived',{contract_no:c.contract_no,company:c.company,prior_status:c.contract_status,linked_records:linked});
 return json({ok:true,archived:true,linked_records:linked});
 }
 if(c.contract_status==='archived')throw Error('العقد مؤرشف ولا يمكن تسجيل دفعات أو إصدار مطالبة');
 if(action==='add_installment'){
  const existingCount=await db.prepare('SELECT count(*) AS n FROM client_installments WHERE contract_id=?').bind(c.id).first();
  if(Number(existingCount?.n||0)>=30)throw Error('الحد الأقصى 30 دفعة لكل عقد');
 const due=date(b.due_date),percentage=b.payment_percent===''||b.payment_percent===undefined||b.payment_percent===null?null:amt(b.payment_percent);
 const basis=await checkTotal(db,c);
 if(percentage!==null&&(percentage<=0||percentage>100))throw Error('النسبة التعاقدية يجب أن تكون بين 0 و100');
 const amount=percentage===null?amt(b.amount_ex_vat):Math.round(basis*percentage)/100;
 if(!amount)throw Error('قيمة الدفعة مطلوبة');
 const scheduled=unique(await db.prepare("SELECT amount_ex_vat FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((a,x)=>a+Number(x.amount_ex_vat),0);
 const total=basis;
 const previousPercent=unique(await db.prepare("SELECT payment_percent FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((z,x)=>z+Number(x.payment_percent||0),0);
 if(percentage!==null&&previousPercent+percentage>100.0001)throw Error('مجموع نسب الدفعات يتجاوز 100%');
 if(scheduled+amount>total+0.005)throw Error('مجموع الدفعات يتجاوز قيمة العقد بعد الإضافات والخصومات المعتمدة');
 const id=crypto.randomUUID();
 const progress=amt(b.progress_percent??0);if(progress>100)throw Error('نسبة الإنجاز لا تتجاوز 100%');
 await db.prepare('INSERT INTO client_installments(id,contract_id,title,description,due_date,amount_ex_vat,progress_percent,milestone_type,payment_percent,percentage_basis) VALUES(?,?,?,?,?,?,?,?,?,?)')
 .bind(id,c.id,str(b.title,160)||'دفعة تعاقدية',str(b.description,1500),due,amount,progress,str(b.milestone_type,50)||'contractual',percentage,basis).run();
 await db.prepare('SELECT auto_generate_client_claims()').first();
 await addAudit(db,u,c.id,'client_installment_added',{id,amount,due});return json({ok:true,id});
 }
 if(action==='add_installment_item'){
 const installment=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=?').bind(str(b.installment_id),c.id).first();
 if(!installment||installment.status!=='scheduled')throw Error('دفعة غير موجودة أو أُلغيت');
 const claim=await db.prepare('SELECT status FROM client_claims WHERE installment_id=?').bind(installment.id).first();
 if(installment.pm_approved_at||claim?.status==='issued')throw Error('البنود مقفلة بعد اعتماد المستخلص');
 const quantity=Number(b.quantity),price=amt(b.unit_price_ex_vat);
 if(!Number.isFinite(quantity)||quantity<=0||quantity>100000000)throw Error('كمية غير صالحة');
 const value=Math.round(quantity*price*100)/100;
 const other=unique(await db.prepare('SELECT amount_ex_vat FROM client_installment_items WHERE installment_id=?').bind(installment.id).all()).reduce((a,x)=>a+Number(x.amount_ex_vat),0);
 if(other+value>Number(installment.amount_ex_vat)+.005)throw Error('مجموع البنود أكبر من قيمة الدفعة');
 const id=crypto.randomUUID();
 await db.prepare('INSERT INTO client_installment_items(id,installment_id,contract_id,item_code,description,quantity,unit,unit_price_ex_vat,created_by) VALUES(?,?,?,?,?,?,?,?,?)')
 .bind(id,installment.id,c.id,str(b.item_code,50)||'ITEM-'+id.slice(0,6),str(b.description,900),quantity,str(b.unit,50)||'بند',price,u.email).run();
 await addAudit(db,u,c.id,'client_installment_item_added',{id,installment_id:installment.id,value});return json({ok:true,id});
 }
 if(action==='add_adjustment'){
 const kind=str(b.kind);if(!['extra','deduction'].includes(kind))throw Error('نوع الملحق غير صحيح');
 const amount=amt(b.amount_ex_vat);if(amount<=0)throw Error('المبلغ يجب أن يكون أكبر من صفر');
 const approved=b.approved_at?date(b.approved_at):null;
 const delta=kind==='extra'?amount:-amount;
 if(approved){
 const newTotal=await checkTotal(db,c,delta);
 const scheduled=unique(await db.prepare("SELECT amount_ex_vat FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((n,x)=>n+Number(x.amount_ex_vat),0);
 const paid=unique(await db.prepare('SELECT amount_inc_vat FROM client_receipts WHERE contract_id=?').bind(c.id).all()).reduce((n,x)=>n+Number(x.amount_inc_vat),Number(c.opening_received||0));
 if(scheduled>newTotal+0.005)throw Error('الخصم يجعل جدول الدفعات يتجاوز صافي قيمة العقد؛ عدّل الدفعات أولًا');
 if(paid>newTotal*(1+Number(c.vat_rate))+0.02)throw Error('الخصم يجعل المدفوع يتجاوز قيمة العقد بعد التعديل');
 }
 const id=crypto.randomUUID();
 await db.prepare('INSERT INTO client_adjustments(id,contract_id,kind,description,amount_ex_vat,approved_at,created_by,approved_by) VALUES(?,?,?,?,?,?,?,?)')
 .bind(id,c.id,kind,str(b.description,1500)||'ملحق العقد',amount,approved,u.email,approved?u.email:null).run();
 await addAudit(db,u,c.id,'client_adjustment_added',{kind,amount,id,approved});return json({ok:true,id});
 }
 if(action==='approve_adjustment'){
 // Approval permission was checked before loading the contract.
 const a=await db.prepare('SELECT * FROM client_adjustments WHERE id=? AND contract_id=?').bind(str(b.adjustment_id),c.id).first();
 if(!a||a.approved_at)throw Error('الملحق معتمد مسبقًا أو غير موجود');
 const amount=Number(a.amount_ex_vat),delta=a.kind==='extra'?amount:-amount;
 const adjustedTotal=await checkTotal(db,c,delta);
 const scheduled=unique(await db.prepare("SELECT amount_ex_vat FROM client_installments WHERE contract_id=? AND status='scheduled'").bind(c.id).all()).reduce((v,x)=>v+Number(x.amount_ex_vat),0);
 const paid=unique(await db.prepare('SELECT amount_inc_vat FROM client_receipts WHERE contract_id=?').bind(c.id).all()).reduce((v,x)=>v+Number(x.amount_inc_vat),Number(c.opening_received||0));
 if(scheduled>adjustedTotal+.005||paid>adjustedTotal*(1+Number(c.vat_rate))+.02)throw Error('لا يمكن الاعتماد قبل تسوية جدول الدفعات والتحصيلات');
 await db.prepare('UPDATE client_adjustments SET approved_at=?,approved_by=? WHERE id=? AND approved_at IS NULL').bind(new Date().toISOString().slice(0,10),u.email,a.id).run();
 await addAudit(db,u,c.id,'client_adjustment_approved',{id:a.id});return json({ok:true});
 }
 if(action==='issue_claim'){
 const cl=await db.prepare('SELECT * FROM client_claims WHERE id=? AND contract_id=?').bind(str(b.claim_id),c.id).first();
 if(!cl?.certificate_data||cl.status!=='ready')throw Error('المطالبة غير موجودة أو سبق إصدارها');
 const installment=await db.prepare('SELECT * FROM client_installments WHERE id=? AND contract_id=?').bind(cl.installment_id,c.id).first();
 if(!installment?.site_due_confirmed_at)throw Error('الاستحقاق الموقعي غير معتمد؛ لا يمكن إصدار المطالبة قبل إعادة تأكيده');
 if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
 const payable=await db.prepare('SELECT client_installment_net_due(?::uuid) AS net').bind(cl.installment_id).first();
 if(payable?.net==null||Math.round(Number(payable.net)*100)!==Math.round(Number(cl.amount_inc_vat)*100))throw Error('تغير صافي الدفعة بعد الاعتماد؛ أعد مراجعتها مع المالية قبل الإصدار');
 const submitted=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
 const brand=await claimBrand(db,c.company);
 const snapshot={issued_company_identity:brand.identity,stamp_file_id:brand.stamp?.id||null};
 await db.prepare("UPDATE client_claims SET status='issued',issued_at=now(),submitted_at=?,raised_at=?,created_by=?,certificate_data=certificate_data || ?::text::jsonb WHERE id=? AND status='ready'").bind(submitted,submitted,u.email,JSON.stringify(snapshot),cl.id).run();
 await addAudit(db,u,c.id,'client_claim_issued',{claim_no:cl.claim_no,claim_id:cl.id,stamp_file_id:brand.stamp?.id||null});return json({ok:true,claim:{...cl,status:'issued',submitted_at:submitted,raised_at:submitted,issued_at:new Date().toISOString(),created_by:u.email,certificate_data:{...(typeof cl.certificate_data==='string'?JSON.parse(cl.certificate_data):cl.certificate_data),...snapshot}}});
 }
 if(action==='record_claim_client_approval'){
 const cl=await db.prepare('SELECT * FROM client_claims WHERE id=? AND contract_id=?').bind(str(b.claim_id),c.id).first();
 if(!cl||cl.status!=='issued')throw Error('المطالبة لم تُصدر بعد');
 const accepted=date(b.client_approved_at);
 await db.prepare('UPDATE client_claims SET client_approved_at=?,client_comment=? WHERE id=? AND contract_id=?').bind(accepted,str(b.client_comment,1000),cl.id,c.id).run();
 await addAudit(db,u,c.id,'client_claim_accepted',{claim_id:cl.id,accepted});return json({ok:true});
 }
 if(action==='add_receipt'){
 if(!['active','completed'].includes(c.contract_status))throw Error('العقد مؤرشف أو متوقف');
 const requestKey=str(b.request_key,40);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestKey))throw Error('معرف الدفعة غير صالح؛ أعد فتح النافذة');
 const paidAt=date(b.paid_at);if(paidAt>new Date(Date.now()+3*3600000).toISOString().slice(0,10))throw Error('تاريخ استلام الدفعة لا يمكن أن يكون في المستقبل');if(Number(c.opening_received)>0&&c.opening_received_date&&paidAt<=String(c.opening_received_date).slice(0,10))throw Error('تاريخ الدفعة يجب أن يلي تاريخ الرصيد الافتتاحي');
 const amount=amt(b.amount_inc_vat);if(amount<=0)throw Error('مبلغ الدفعة غير صالح');
 const reference=str(b.reference,200),method=str(b.method,60)||'تحويل بنكي',claimId=b.claim_id?str(b.claim_id):null;
 if(!reference||reference==='بدون مرجع')throw Error('أدخل مرجع التحويل أو سند القبض الفعلي لمنع التكرار');
 if(!['تحويل بنكي','نقدًا','شيك'].includes(method))throw Error('طريقة التحصيل غير صالحة');
 // Contract row is already locked in this transaction, including retries.
 const matchingRequest=await db.prepare('SELECT id FROM client_receipts WHERE contract_id=? AND request_key=?').bind(c.id,requestKey).first();
 const receipts=unique(await db.prepare('SELECT * FROM client_receipts WHERE contract_id=?').bind(c.id).all());
 const duplicates=matchingRequest?receipts.filter(r=>r.collection_batch_id===requestKey||r.request_key===requestKey):[];
 if(duplicates.length){
  if(Math.round(duplicates.reduce((n,r)=>n+Number(r.amount_inc_vat),0)*100)!==Math.round(amount*100)||duplicates.some(r=>String(r.paid_at).slice(0,10)!==paidAt||r.reference!==reference||r.method!==method||(claimId&&r.claim_id!==claimId)))throw Error('معرف التحصيل مستخدم لعملية مختلفة؛ أعد فتح النافذة');
  return json({ok:true,id:duplicates[0].id,collection_batch_id:requestKey,duplicate:true,allocations:duplicates.map(r=>({claim_id:r.claim_id,installment_id:r.installment_id,amount_inc_vat:r.amount_inc_vat}))});
 }
 if(receipts.some(r=>String(r.reference||'').trim().toLowerCase()===reference.toLowerCase()))throw Error('مرجع التحصيل مسجل مسبقًا لهذا العقد؛ لا تكرر المبلغ');
 const total=Math.round((await checkTotal(db,c))*(1+Number(c.vat_rate))*100);
 const paid=Math.round((Number(c.opening_received||0)+receipts.reduce((n,r)=>n+Number(r.amount_inc_vat),0))*100);
 if(paid+Math.round(amount*100)>total)throw Error('إجمالي المدفوع يتجاوز المستحق شامل الضريبة');
 const claims=unique(await db.prepare('SELECT * FROM client_claims WHERE contract_id=?').bind(c.id).all());
 let legs;
 if(claimId){
  const cl=claims.find(x=>x.id===claimId);
  if(!cl||cl.status!=='issued')throw Error('يجب إصدار المطالبة أولًا');
  const claimPaid=unique(await db.prepare('SELECT amount_inc_vat FROM client_receipts WHERE contract_id=? AND claim_id=?').bind(c.id,cl.id).all()).reduce((sum,x)=>sum+Number(x.amount_inc_vat),0);
  if(Math.round((claimPaid+amount)*100)>Math.round(Number(cl.amount_inc_vat)*100))throw Error('مبلغ التحصيل يتجاوز المتبقي من قيمة المطالبة المرتبطة');
  legs=[{claim_id:cl.id,installment_id:null,amount_inc_vat:amount,label:cl.claim_no}];
 }else{
  const installments=unique(await db.prepare("SELECT *,client_installment_contractual_gross(id) AS contractual_gross FROM client_installments WHERE contract_id=? AND status='scheduled' ORDER BY sequence_no,id FOR UPDATE").bind(c.id).all());
  legs=planContractCollection(c,{installments,claims,receipts},amount,paidAt);
 }
 if(Math.round(legs.reduce((n,l)=>n+l.amount_inc_vat,0)*100)!==Math.round(amount*100))throw Error('تعذر توزيع كامل مبلغ التحصيل');
 if(b.expected_allocations!==undefined){
  const signature=arr=>JSON.stringify(arr.map(l=>[l.claim_id||null,l.installment_id||null,Math.round(Number(l.amount_inc_vat)*100)]));
  if(!Array.isArray(b.expected_allocations)||signature(b.expected_allocations)!==signature(legs))throw Error('تغير توزيع التحصيل؛ حدّث المطالبات وراجع التوزيع مجددًا قبل الحفظ');
 }

 const saved=[];
 for(const [index,l] of legs.entries()){
  const id=crypto.randomUUID();const key=index===0?requestKey:crypto.randomUUID();
  await db.prepare('INSERT INTO client_receipts(id,contract_id,claim_id,paid_at,amount_inc_vat,method,reference,created_by,request_key,installment_id,collection_batch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,c.id,l.claim_id,paidAt,l.amount_inc_vat,method,reference,u.email,key,l.installment_id,requestKey).run();
  saved.push({...l,id});
 }
 await addAudit(db,u,c.id,'client_payment_received',{amount,id:saved[0].id,collection_batch_id:requestKey,reference,paid_at:paidAt,allocations:saved});
 return json({ok:true,id:saved[0].id,collection_batch_id:requestKey,allocations:saved});
 }
 throw Error('إجراء غير معروف');
 });
 }catch(e){return fail(e)}
}



