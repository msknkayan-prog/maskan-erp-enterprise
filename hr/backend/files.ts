// @ts-nocheck
import {env} from './runtime.ts';import {identity} from './erp.ts';import {canRead,visible,permission,permittedRead} from './modules.mjs';
export const dynamic='force-dynamic';const json=(o:any,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}});
async function recordAccess(u:any,id:string){const db=env.DB!;const rows=(await db.prepare('SELECT * FROM records').all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));const row=rows.find((r:any)=>r.id===id);if(!permission(u,'salary_data','view')&&row?.module!=='company_profiles')throw Error('403');if(row?.module==='payroll_batches'&&!permission(u,'payroll','view'))throw Error('403');if(row?.module==='employees'&&!['admin','hr','finance'].includes(u.role))throw Error('403');if(!row||!canRead(u.role,row.module)||!permission(u,row.module,'view')||!visible(u,row,rows))throw Error('403');return row;}
export async function GET(req:Request){try{const u=await identity();const q=new URL(req.url).searchParams;if(q.has('brand')){
 const kind=q.get('brand');
 if(kind!=='logo'&&kind!=='stamp')throw Error('403');
 const rows=(await env.DB!.prepare("SELECT id,module,company,data,status FROM records").all()).results.map((r:any)=>({...r,data:JSON.parse(r.data)}));
 const document=rows.find((r:any)=>r.id===q.get('document'));
 if(!document||document.data._deleted||!permittedRead(u,document.module)||!permission(u,document.module,'print')||!visible(u,document,rows))throw Error('403');
 const empty=()=>new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}});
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
return new Response(object.body,{headers:{'Content-Type':f.mime,'Content-Disposition':isCompanyLogo?'inline':"attachment; filename*=UTF-8''"+encodeURIComponent(f.name),'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}})}const record=q.get('record')||'';await recordAccess(u,record);return json({files:(await env.DB!.prepare('SELECT id,name,mime,size,sha,at FROM files WHERE record_id=? ORDER BY at DESC').bind(record).all()).results});}catch(e:any){return json({error:e.message==='403'?'غير مصرح':e.message},['401','403'].includes(e.message)?Number(e.message):400)}}
export async function POST(req:Request){try{
// The frontend proxy validates the browser origin and forwards its request using
// the public Supabase origin. The gateway may rewrite req.url to an internal host.
const origin=req.headers.get('origin');
const publicUrl=Deno.env.get('SUPABASE_URL');
if(origin!==new URL(req.url).origin&&(!publicUrl||origin!==new URL(publicUrl).origin))throw Error('403');
const u:any=await identity();if(!['admin','hr','finance','project_manager'].includes(u.role))throw Error('403');const form=await req.formData();const record=String(form.get('record')||'');await recordAccess(u,record);const f=form.get('file');if(!(f instanceof File)||f.size===0||f.size>4*1024*1024)throw Error('اختر ملفاً حتى 4 ميجابايت');const name=f.name.replace(/[\r\n/\\]/g,'_').slice(0,200);const bytes=await f.arrayBuffer();const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');const id=crypto.randomUUID(),key='attachments/'+id;const mime=['application/pdf','image/png','image/jpeg','image/webp','text/plain','text/csv','application/zip','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(f.type)?f.type:'application/octet-stream';await env.BUCKET!.put(key,bytes,{httpMetadata:{contentType:mime}});try{await env.DB!.batch([env.DB!.prepare('INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?)').bind(id,record,name,key,mime,f.size,sha,u.email,new Date().toISOString()),env.DB!.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,record,'attachment',new Date().toISOString(),JSON.stringify({name,size:f.size,sha}))])}catch(e){await env.BUCKET!.delete(key);throw e}return json({ok:true,id});}catch(e:any){return json({error:e.message==='403'?'غير مصرح':e.message},['401','403'].includes(e.message)?Number(e.message):400)}}
