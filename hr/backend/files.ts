// @ts-nocheck
import {accountSignatureEligible,recordApprovalSlots,auditProvesSignatureDecision} from '../lib/account-signatures.mjs';
import {env} from './runtime.ts';import {identity} from './erp.ts';import {canRead,visible,permission,permittedRead,assignedEmployeeScopeRequired} from './modules.mjs';
import {isRequestAttachmentModule,requestAttachmentAccess,canDeleteRequestAttachment} from '../lib/request-attachment-policy.mjs';
import {deleteScopedRequestAttachment} from '../lib/request-attachment-deletion.mjs';
import {canReviewReturnedRequest} from '../lib/request-approval.mjs';
import {employeeManagerAssignment,managerRegisterIncludes} from '../lib/employee-manager-scope.mjs';
export const dynamic='force-dynamic';const json=(o:any,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}});
function returnedAttachmentAccess(u:any,row:any,rows:any[]){const employee=rows.find(r=>r.module==='employees'&&r.id===row?.data?.employee_id&&!r.data?._deleted&&!r.data?._archived);if(!employee)return false;const assignment=employeeManagerAssignment(employee,rows);return managerRegisterIncludes(u,employee,assignment)&&canReviewReturnedRequest(u,row,assignment.email);}
async function recordAccess(u:any,id:string){const db=env.DB!;const rows=(await db.prepare('SELECT * FROM records').all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));const row=rows.find((r:any)=>r.id===id);if(isRequestAttachmentModule(row?.module)){if(!requestAttachmentAccess(u,row,{permittedRead,permission,scopeAllowed:visible(u,row,rows)}).read)throw Error('403');return row;}if(!permission(u,'salary_data','view')&&row?.module!=='company_profiles'&&!returnedAttachmentAccess(u,row,rows))throw Error('403');if(row?.module==='payroll_batches'&&(assignedEmployeeScopeRequired(u)||!permission(u,'payroll','view')))throw Error('403');if(row?.module==='employees'&&!['admin','hr','finance'].includes(u.role))throw Error('403');if(!row||!canRead(u.role,row.module)||!permission(u,row.module,'view')||!visible(u,row,rows))throw Error('403');return row;}
export async function GET(req:Request){try{const u=await identity();const q=new URL(req.url).searchParams;
 if(q.has('account_signature')||q.has('account_signature_status')){
  const self=String(u.email||'').toLowerCase(),statusOnly=q.has('account_signature_status'),target=statusOnly?String(q.get('account_signature_status')||self).toLowerCase():self;
  if(!accountSignatureEligible(u)||(target!==self&&u.role!=='admin'))throw Error('403');
  const saved=await env.DB!.prepare("SELECT action,at,details FROM audit WHERE record_id=? AND lower(actor)=? AND action IN ('account_signature_set','account_signature_clear') ORDER BY at DESC,id DESC LIMIT 1").bind(target,target).first<any>();
  if(statusOnly)return json({configured:saved?.action==='account_signature_set',updated_at:saved?.at||null});
  if(saved?.action!=='account_signature_set')return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}});
  const details=JSON.parse(saved.details),object=await env.BUCKET!.get(details.key);
  if(!object)throw Error('تعذر تحميل التوقيع الشخصي');
  return new Response(object.body,{headers:{'Content-Type':details.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(q.has('brand')){
 const kind=q.get('brand');
 if(kind!=='logo'&&kind!=='stamp'&&kind!=='signature'&&kind!=='approval_signature')throw Error('403');
 const rows=(await env.DB!.prepare("SELECT id,module,company,data,status,revision FROM records").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));
 const document=rows.find((r:any)=>r.id===q.get('document'));
 if(!document||document.data._deleted||!permittedRead(u,document.module)||!permission(u,document.module,'print')||!visible(u,document,rows))throw Error('403');
 const empty=()=>new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}});
 if(kind==='approval_signature'){
  if(document.data?._archived)return empty();
  const signer=recordApprovalSlots(document).find(slot=>slot.key===q.get('stage'))?.signer;
  if(!signer)return empty();
  // Verify the actual approval event, then retrieve only the immutable image
  // which the account owner had registered BEFORE this approval.
  const decisions=(await env.DB!.prepare("SELECT id,record_id,actor,action,at FROM audit WHERE record_id=? AND lower(actor)=? AND at=?").bind(document.id,signer.actor,signer.at).all()).results;
  if(!decisions.some(event=>auditProvesSignatureDecision(event,signer,document.id)))return empty();
  const saved=await env.DB!.prepare("SELECT action,details FROM audit WHERE record_id=? AND lower(actor)=? AND action IN ('account_signature_set','account_signature_clear') AND at<? ORDER BY at DESC,id DESC LIMIT 1").bind(signer.actor,signer.actor,signer.at).first<any>();
  if(saved?.action!=='account_signature_set')return empty();
  const details=JSON.parse(saved.details),object=await env.BUCKET!.get(details.key);
  if(!object)throw Error('تعذر تحميل توقيع الاعتماد');
  return new Response(object.body,{headers:{'Content-Type':details.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(kind==='signature'){
  if(document.module!=='work_suspensions'||document.status!=='approved')return empty();
  const saved=await env.DB!.prepare("SELECT details FROM audit WHERE record_id=? AND action='suspension_signature' AND lower(actor)=lower(?) AND details::jsonb->>'revision'=? ORDER BY at DESC,id DESC LIMIT 1").bind(document.id,document.data.projects_approval_by||'',String(document.revision)).first<any>();
  const signer=document.data.projects_approval_by||'';
  const companySignature=saved?null:await env.DB!.prepare(`SELECT a.details FROM audit a JOIN records p ON p.id=a.record_id
   WHERE p.module='company_profiles' AND p.company=? AND a.action='company_approval_signature' AND lower(a.actor)=lower(?)
   AND EXISTS(SELECT 1 FROM audit v WHERE v.record_id=? AND v.action='work_suspension_approve' AND lower(v.actor)=lower(a.actor)
    AND NOT EXISTS(SELECT 1 FROM audit m WHERE m.record_id=v.record_id AND m.at>=v.at AND m.action='amend_suspension' AND lower(m.actor)<>lower(v.actor)))
   ORDER BY a.at DESC,a.id DESC LIMIT 1`).bind(document.company,signer,document.id).first<any>();
  if(!saved&&!companySignature){
   const signer=recordApprovalSlots(document).find(slot=>slot.key==='projects_director')?.signer;
   if(!signer)return empty();
   const decisions=(await env.DB!.prepare("SELECT id,record_id,actor,action,at FROM audit WHERE record_id=? AND lower(actor)=? AND at=?").bind(document.id,signer.actor,signer.at).all()).results;
   if(!decisions.some(event=>auditProvesSignatureDecision(event,signer,document.id)))return empty();
   const account=await env.DB!.prepare("SELECT action,details FROM audit WHERE record_id=? AND lower(actor)=? AND action IN ('account_signature_set','account_signature_clear') AND at<? ORDER BY at DESC,id DESC LIMIT 1").bind(signer.actor,signer.actor,signer.at).first<any>();
   if(account?.action!=='account_signature_set')return empty();
   const details=JSON.parse(account.details),object=await env.BUCKET!.get(details.key);
   if(!object)throw Error('تعذر تحميل توقيع الاعتماد');
   return new Response(object.body,{headers:{'Content-Type':details.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  const details=JSON.parse((saved||companySignature).details);
  const object=await env.BUCKET!.get(details.key);
  if(!object)throw Error('تعذر تحميل توقيع الاعتماد');
  return new Response(object.body,{headers:{'Content-Type':details.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(kind==='stamp'&&document.module!=='company_profiles'&&!['approved','paid','finance_approved','completed'].includes(document.status))return empty();
 const profile=document.module==='company_profiles'?document:rows.find((r:any)=>r.module==='company_profiles'&&r.company===document.company&&!r.data._deleted&&!r.data._archived);
 if(!profile)return empty();
 const file=kind==='logo'?await env.DB!.prepare('SELECT key,mime FROM files WHERE id=? AND record_id=?').bind(profile.data.logo_file_id||'',profile.id).first<any>():await env.DB!.prepare("SELECT key,mime FROM files WHERE record_id=? AND name LIKE 'COMPANY-STAMP-%' AND mime IN ('image/png','image/jpeg','image/webp') ORDER BY at DESC,id DESC LIMIT 1").bind(profile.id).first<any>();
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.mime))return empty();
 const object=await env.BUCKET!.get(file.key);
 if(!object)throw Error('صورة هوية الشركة غير متاحة');
 return new Response(object.body,{headers:{'Content-Type':file.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
const id=q.get('id');if(id){const f=await env.DB!.prepare('SELECT * FROM files WHERE id=?').bind(id).first<any>();if(!f)throw Error('الملف غير موجود');await recordAccess(u,f.record_id);const object=await env.BUCKET!.get(f.key);if(!object)throw Error('بايتات الملف غير متاحة');const isCompanyLogo=q.get('logo')==='1'&&['image/png','image/jpeg','image/webp'].includes(f.mime);
if(isCompanyLogo){
 const record=await env.DB!.prepare("SELECT module,data FROM records WHERE id=?").bind(f.record_id).first<any>();
 if(record?.module!=='company_profiles'||JSON.parse(record.data).logo_file_id!==id)throw Error('403');
}
return new Response(object.body,{headers:{'Content-Type':f.mime,'Content-Disposition':isCompanyLogo?'inline':"attachment; filename*=UTF-8''"+encodeURIComponent(f.name),'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})}const record=q.get('record')||'';const row=await recordAccess(u,record);const canDelete=canDeleteRequestAttachment(u,row,{permittedRead,permission,scopeAllowed:true});const files=(await env.DB!.prepare('SELECT id,name,mime,size,sha,at FROM files WHERE record_id=? ORDER BY at DESC').bind(record).all()).results;return json({files:files.map(file=>({...file,canDelete}))});}catch(e:any){return json({error:e.message==='403'?'غير مصرح':e.message},['401','403'].includes(e.message)?Number(e.message):400)}}
export async function POST(req:Request){try{
// The frontend proxy validates the browser origin and forwards its request using
// the public Supabase origin. The gateway may rewrite req.url to an internal host.
const origin=req.headers.get('origin');
const publicUrl=Deno.env.get('SUPABASE_URL');
if(origin!==new URL(req.url).origin&&(!publicUrl||origin!==new URL(publicUrl).origin))throw Error('403');
const u:any=await identity();const form=await req.formData();const record=String(form.get('record')||'');
if(form.get('purpose')==='account_signature'){
 if(!accountSignatureEligible(u))throw Error('403');
 const actor=String(u.email||'').toLowerCase(),at=new Date().toISOString();
 if(form.get('action')==='clear'){
  await env.DB!.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,actor,'account_signature_clear',at,'{}').run();
  return json({ok:true,configured:false});
 }
 if(form.get('action')!=='set')throw Error('الإجراء غير صالح');
 const file=form.get('file');
 if(!(file instanceof File)||!file.size||file.size>1024*1024)throw Error('اختر صورة توقيع PNG أو JPG حتى 1 ميجابايت');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const mime=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':'';
 if(!mime)throw Error('أرفق صورة توقيع PNG أو JPG صالحة');
 const key='account-signatures/'+crypto.randomUUID();
 await env.BUCKET!.put(key,bytes,{httpMetadata:{contentType:mime}});
 try{
  await env.DB!.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,actor,'account_signature_set',at,JSON.stringify({key,mime})).run();
 }catch(error){await env.BUCKET!.delete(key);throw error;}
 return json({ok:true,configured:true});
}
if(form.get('action')==='delete_attachment'){
 const fileId=String(form.get('id')||'');
 const result=await deleteScopedRequestAttachment({db:env.DB!,user:u,recordId:record,fileId,recordAccess,canDelete:(user,row)=>canDeleteRequestAttachment(user,row,{permittedRead,permission,scopeAllowed:true})});
 return json(result);
}
if(form.get('purpose')==='suspension_signature'){
 const records=(await env.DB!.prepare("SELECT id,module,company,status,revision,data FROM records WHERE module IN ('work_suspensions','employees','projects')").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));
 const row=records.find((r:any)=>r.id===record&&r.module==='work_suspensions');
 if(!row||!['admin','projects_director'].includes(u.role)||!permittedRead(u,row.module)||!permission(u,row.module,'approve')||!visible(u,row,records)||row.data._deleted||row.data._archived||row.status!=='approved'||String(row.data.projects_approval_by||'').toLowerCase()!==u.email.toLowerCase())throw Error('403');
 if(String(row.revision)!==form.get('revision'))throw Error('تغير القرار؛ حدّث الصفحة قبل التوقيع');
 const file=form.get('file');
 if(!(file instanceof File)||!file.size||file.size>1024*1024)throw Error('أرفق صورة توقيع حتى 1 ميجابايت');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const mime=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':'';
 if(!mime)throw Error('أرفق صورة توقيع بصيغة PNG أو JPG');
 const key='approval-signatures/'+crypto.randomUUID();
 await env.BUCKET!.put(key,bytes);
 try{
  const logged=await env.DB!.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,id,'suspension_signature',?,? FROM records WHERE id=? AND revision=? AND status='approved' AND EXISTS(SELECT 1 FROM audit WHERE record_id=? AND action='work_suspension_approve' AND lower(actor)=lower(?))").bind(crypto.randomUUID(),u.email,new Date().toISOString(),JSON.stringify({key,mime,revision:row.revision}),record,row.revision,record,u.email).run();
  if(!logged.meta?.changes)throw Error('تعذر مطابقة نسخة القرار واعتماد الحساب؛ حدّث الصفحة');
 }catch(error){await env.BUCKET!.delete(key);throw error}
 return json({ok:true});
}
const uploadRow=await recordAccess(u,record);if(isRequestAttachmentModule(uploadRow.module)){if(!requestAttachmentAccess(u,uploadRow,{permittedRead,permission,scopeAllowed:true}).upload)throw Error('403');}else if(!['admin','hr','finance','project_manager'].includes(u.role)){const scopeRows=(await env.DB!.prepare("SELECT * FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));if(!returnedAttachmentAccess(u,uploadRow,scopeRows))throw Error('403');}const f=form.get('file');if(!(f instanceof File)||f.size===0||f.size>4*1024*1024)throw Error('اختر ملفاً حتى 4 ميجابايت');const name=f.name.replace(/[\r\n/\\]/g,'_').slice(0,200);const bytes=await f.arrayBuffer();const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');const id=crypto.randomUUID(),key='attachments/'+id;const mime=['application/pdf','image/png','image/jpeg','image/webp','text/plain','text/csv','application/zip','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(f.type)?f.type:'application/octet-stream';await env.BUCKET!.put(key,bytes,{httpMetadata:{contentType:mime}});try{await env.DB!.batch([env.DB!.prepare('INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?)').bind(id,record,name,key,mime,f.size,sha,u.email,new Date().toISOString()),env.DB!.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,record,'attachment',new Date().toISOString(),JSON.stringify({name,size:f.size,sha}))])}catch(e){await env.BUCKET!.delete(key);throw e}return json({ok:true,id});}catch(e:any){return json({error:e.message==='403'?'غير مصرح':e.message},['401','403'].includes(e.message)?Number(e.message):400)}}
