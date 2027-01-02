// @ts-nocheck
'use client';
import {accountSignatureEligible,recordApprovalSlots} from '../lib/account-signatures.mjs';
import {installSinglePagePrint,prepareRecordPrintImages} from '../lib/single-page-print.mjs';
import {companyLogoPath,companyOfficialName,companyPrintIdentity} from '../lib/company-brand.mjs';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';import {CloudUpload,MapPin,LogIn,LogOut,Pause,Play,Download,FileCheck,AlertCircle} from 'lucide-react';import {unzipSync,strFromU8} from 'fflate';import {fromTables} from '../lib/migration.mjs';
async function request(url,body,options={}){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...options.headers},body:typeof body==='string'||body instanceof Uint8Array?body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'تعذر الطلب');return d}
export function ApprovalSignatureUpload({row,notify,onSaved}){
 const [busy,setBusy]=useState(false);
 async function attach(event){
  const input=event.currentTarget,file=input.files?.[0];input.value='';
  if(!file)return;
  if(!['image/png','image/jpeg'].includes(file.type)||file.size>1024*1024){notify('أرفق صورة توقيع PNG أو JPG حتى 1 ميجابايت');return;}
  if(!window.confirm('إضافة توقيعك الشخصي إلى نسخة قرار الإيقاف '+(row.data.document_no||row.code||'')+' المعروضة؟'))return;
  setBusy(true);
  try{
   const data=new FormData();data.set('purpose','suspension_signature');data.set('record',row.id);data.set('revision',String(row.revision));data.set('file',file);
   const response=await fetch('/api/files',{method:'POST',body:data}),result=await response.json();
   if(!response.ok||!result.ok)throw Error(result.error||'تعذر حفظ التوقيع');
   notify('تم حفظ توقيعك في خانة الاعتماد لهذا القرار');onSaved?.();
  }catch(error){notify(error.message)}finally{setBusy(false)}
 }
 return <label className="no-print">إرفاق أو إعادة توقيع النسخة الحالية (PNG أو JPG)<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={attach}/></label>;
}
// Personal signature management. Administrators can check other account
// status, but only the account owner may upload, replace or revoke the image.
export function AccountSignatureControl({user,target,notify,embedded=false}){
 const self=String(user?.email||'').toLowerCase(),email=String(target?.email||self).toLowerCase(),own=email===self;
 const [open,setOpen]=useState(embedded),[busy,setBusy]=useState(false),[status,setStatus]=useState(null),[version,setVersion]=useState(0),[error,setError]=useState('');
 const allowed=accountSignatureEligible(user)&&(own||user?.role==='admin');
 useEffect(()=>{if(!allowed||!open)return;let active=true;setStatus(null);setError('');
  fetch('/api/files?account_signature_status='+encodeURIComponent(email),{cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error);return data}).then(data=>{if(active)setStatus(data)}).catch(e=>{if(active)setError(e.message||'تعذر تحميل حالة التوقيع')});
  return()=>{active=false};
 },[allowed,open,email,version]);
 if(!allowed)return null;
 async function save(file,action){
  if(!own||busy)return;
  if(action==='set'&&(!file||!['image/png','image/jpeg'].includes(file.type)||file.size>1024*1024)){notify('اختر صورة توقيع PNG أو JPG حتى 1 ميجابايت');return;}
  if(!window.confirm(action==='set'?'اعتماد صورة توقيعك لاستخدامها فقط في الطلبات التي تعتمدها من حسابك بعد الآن؟':'إلغاء التوقيع للطلبات المستقبلية؟ تظل التواقيع السابقة محفوظة في الاعتمادات التاريخية.'))return;
  setBusy(true);setError('');
  try{const form=new FormData();form.set('purpose','account_signature');form.set('action',action);if(file)form.set('file',file);
   const response=await fetch('/api/files',{method:'POST',body:form});const result=await response.json();if(!response.ok||!result.ok)throw Error(result.error||'تعذر حفظ التوقيع');
   setVersion(v=>v+1);notify(action==='set'?'تم حفظ توقيع حسابك للاعتمادات القادمة':'تم إيقاف توقيع الحساب للاعتمادات القادمة');
  }catch(e){setError(e.message);notify(e.message)}finally{setBusy(false)}
 }
 const content=<div dir="rtl" style={{display:'grid',gap:10,padding:12,border:'1px solid #dedede',borderRadius:7,background:'#fff'}}><strong>توقيع الاعتماد الشخصي</strong>{error?<small role="alert" style={{color:'#a12626'}}>{error}</small>:<small>{status===null?'جارٍ التحقق…':status.configured?'✓ التوقيع محفوظ':'لم يُرفق التوقيع بعد'}</small>}
  {own&&status?.configured&&<img src={'/api/files?account_signature=1&v='+version} alt="توقيع حسابك" style={{width:'100%',maxWidth:250,height:84,objectFit:'contain',border:'1px solid #eee',background:'#fff'}}/>}
  {own?<><label>إرفاق أو استبدال التوقيع (PNG / JPG — حتى 1 ميجابايت)<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)save(f,'set')}}/></label>{status?.configured&&<button type="button" disabled={busy} onClick={()=>save(null,'clear')}>إلغاء التوقيع للاعتمادات القادمة</button>}<small>يظهر التوقيع في الطلب بعد اعتمادك الفعلي. تغيير الصورة لا يغيّر توقيع الاعتمادات السابقة.</small></>:<small>يقوم المدير صاحب الحساب برفع توقيعه من خانة «توقيعي» بعد تسجيل الدخول؛ ولا يجوز رفع توقيع نيابة عنه.</small>}
 </div>;
 if(embedded)return content;
 return <><button type="button" aria-label="توقيعي الشخصي للاعتمادات" onClick={()=>setOpen(true)} style={{whiteSpace:'nowrap'}}>توقيعي</button>{open&&<div className="modal-backdrop" onClick={()=>!busy&&setOpen(false)}><section className="modal" role="dialog" aria-modal="true" aria-label="توقيع الاعتماد الشخصي" onClick={e=>e.stopPropagation()} style={{width:'min(92vw,460px)',padding:18}}>{content}<button type="button" disabled={busy} onClick={()=>setOpen(false)} style={{marginTop:10}}>إغلاق</button></section></div>}</>;
}
export function CompanyStampUpload({record,notify}){
 const [busy,setBusy]=useState(false);
 const [stamps,setStamps]=useState([]);
 const prefix='COMPANY-STAMP-';
 useEffect(()=>{
  let active=true;
  fetch('/api/files?record='+encodeURIComponent(record),{cache:'no-store'})
   .then(async response=>{if(!response.ok)throw Error();return response.json()})
   .then(data=>{if(active)setStamps(previous=>[...previous,...(data.files||[]).filter(file=>file.name?.startsWith(prefix)&&!previous.some(item=>item.id===file.id))])})
   .catch(()=>{if(active)notify('تعذر تحميل قائمة أختام الشركة')});
  return ()=>{active=false};
 },[record]);
 async function upload(event){
  const input=event.currentTarget,file=input.files?.[0];
  input.value='';
  if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1024*1024){
   notify('اختر صورة ختم بحجم لا يتجاوز 1 ميجابايت');return;
  }
  setBusy(true);
  try{
   const form=new FormData(),name=prefix+Date.now()+'-'+file.name;
   form.append('record',record);form.append('file',file,name);
   const response=await fetch('/api/files',{method:'POST',body:form}),data=await response.json();
   if(!response.ok||!data.id)throw Error(data.error||'تعذر رفع الختم');
   setStamps(previous=>[{id:data.id,name},...previous.filter(item=>item.id!==data.id)]);
   notify('تم حفظ ختم الاعتماد في سجل الشركة');
  }catch(error){notify(error.message||'تعذر رفع الختم')}finally{setBusy(false)}
 }
 const latest=[...stamps].sort((a,b)=>b.name.localeCompare(a.name))[0];
 return <section style={{marginTop:16}}><label>ختم الشركة للاعتماد (PNG / JPG / WebP حتى 1 ميجابايت)
 <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload}/></label>
 {latest&&<a href={'/api/files?id='+encodeURIComponent(latest.id)} target="_blank" rel="noreferrer">عرض آخر ختم محفوظ</a>}</section>;
}
export function Attachments({record,notify,contractOnly=false,readOnly=false,medicalOnly=false,onBusy}){const [files,setFiles]=useState([]),[busy,setBusy]=useState(false),[uploadError,setUploadError]=useState('');const refresh=()=>fetch('/api/files?record='+encodeURIComponent(record)).then(r=>r.json()).then(d=>setFiles(d.files||[]));useEffect(()=>{refresh()},[record]);async function upload(f){if(!f||readOnly)return;setUploadError('');if((contractOnly||medicalOnly)&&!['application/pdf','image/png','image/jpeg','image/webp'].includes(f.type)){const message=medicalOnly?'اختر المستند الطبي بصيغة PDF أو صورة':'اختر عقداً بصيغة PDF أو صورة';setUploadError(message);notify(message);return;}if(!f.size||f.size>4*1024*1024){const message='اختر ملفاً غير فارغ حتى 4 ميجابايت';setUploadError(message);notify(message);return;}setBusy(true);onBusy?.(true);try{const data=new FormData();data.append('record',record);data.append('file',f,contractOnly?'EMP-CONTRACT-'+Date.now()+'-'+f.name:f.name);const r=await fetch('/api/files',{method:'POST',body:data}),d=await r.json();if(!r.ok)throw Error(d.error);notify('تم رفع المرفق وحفظه');refresh()}catch(e){setUploadError(e.message||'تعذر رفع الملف');notify(e.message)}finally{setBusy(false);onBusy?.(false)}}return <section className="attachments no-print"><h3>{medicalOnly?'إرفاق المستند الطبي':contractOnly?'عقود الموظف المرفقة':'المرفقات المرتبطة بالسجل'}</h3>{!readOnly&&<label className="upload"><CloudUpload size={16}/>{busy?'جارٍ الرفع…':medicalOnly?'رفع المستند الطبي PDF أو صورة — حتى 4 ميجابايت':contractOnly?'إرفاق عقد PDF أو صورة — حتى 4 ميجابايت':'رفع PDF أو صورة أو ملف — حتى 4 ميجابايت'}<input disabled={busy} type="file" accept={contractOnly||medicalOnly?"application/pdf,image/png,image/jpeg,image/webp":undefined} onChange={e=>{const file=e.target.files?.[0];e.target.value='';upload(file)}}/></label>}{uploadError&&<p role="alert" className="error-box">{uploadError}</p>}<ul>{files.filter(f=>!contractOnly||String(f.name).startsWith('EMP-CONTRACT-')).map(f=><li key={f.id}><a href={'/api/files?id='+encodeURIComponent(f.id)} target="_blank" rel="noreferrer">{f.name}</a><small>{Math.ceil(f.size/1024)} كيلوبايت</small></li>)}</ul></section>}
export function Attendance({rows,user,company,notify}){const [sessions,setSessions]=useState([]),[locations,setLocations]=useState([]),[employee,setEmployee]=useState(null),[consent,setConsent]=useState(false),[tracking,setTracking]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const timer=useRef(null),busyRef=useRef(false);const name=id=>rows.find(r=>r.id===id)?.data.name||id;async function refresh(){try{const r=await fetch('/api/attendance'),d=await r.json();if(!r.ok)throw Error(d.error);setSessions(d.sessions);setLocations(d.locations);setEmployee(d.employee_id)}catch(e){setError(e.message)}}useEffect(()=>{refresh();return ()=>{if(timer.current)clearInterval(timer.current)}},[]);const opened=sessions.find(s=>s.employee_id===employee&&!s.check_out);
async function punch(action){if(busyRef.current)return;if(action!=='stop'&&!consent){notify('وافق على مشاركة الموقع أثناء الدوام أولاً');return}busyRef.current=true;setBusy(true);try{let body={action,consent};if(!['stop','resume'].includes(action)){if(!window.isSecureContext||!navigator.geolocation)throw Error('الحضور يحتاج متصفحاً يدعم الموقع ورابط HTTPS');const p=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:0,timeout:20000}));body={...body,latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,captured_at:p.timestamp}}const d=await request('/api/attendance',body);notify(d.message);if(['in','resume'].includes(action))setTracking(true);if(['out','stop'].includes(action))setTracking(false);refresh()}catch(e){notify(e.code===1?'لم يُمنح إذن الموقع؛ لم تُسجّل العملية':e.message||'تعذر تحديد الموقع')}finally{busyRef.current=false;setBusy(false)}}
useEffect(()=>{if(timer.current)clearInterval(timer.current);if(tracking&&consent)timer.current=setInterval(()=>{if(!document.hidden)punch('ping')},600000);return ()=>{if(timer.current)clearInterval(timer.current)}},[tracking,consent]);const displayed=sessions.filter(s=>!company||s.company===company);const currentLocations=locations.filter(l=>displayed.some(s=>s.id===l.session_id));return <><section className="panel"><div className="panel-head"><h2>بوابة حضور الموظف</h2><MapPin size={23}/></div>{error&&<p className="error-box">{error}</p>}{employee?<><p>الحساب مرتبط بـ <b>{name(employee)}</b> · {opened?'داخل الدوام':'خارج الدوام'}</p><label className="checkline"><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked)setTracking(false)}}/>أوافق على مشاركة الموقع أثناء الدوام وفتح هذه النافذة.</label><div className="tools"><button className="primary" disabled={busy||!!opened} onClick={()=>punch('in')}><LogIn size={17}/>تسجيل الحضور</button><button disabled={busy||!opened} onClick={()=>punch('out')}><LogOut size={17}/>تسجيل الانصراف</button><button disabled={busy||!opened} onClick={()=>punch(tracking?'stop':'resume')}>{tracking?<Pause size={17}/>:<Play size={17}/>} {tracking?'إيقاف تحديث الموقع':'استئناف تحديث الموقع'}</button></div><p className="footnote">يُطلب الموقع عند الضغط على التسجيل فقط. التحديث كل 10 دقائق أثناء فتح النافذة والموافقة؛ يتوقف بإغلاقها. حدود الموقع ودقة العينة تُفحص على الخادم. تحديد الموقع من المتصفح لا يمنع تزويره على جهاز معدّل.</p></>:<p>للتسجيل: اربط البريد الإلكتروني بسجل الموظف من «المستخدمون والصلاحيات»، وحدد مشروع الموظف وإحداثياته من «المشاريع والتكليفات».</p>}</section><section className="panel"><div className="panel-head"><h2>سجل الحضور والانصراف</h2><span>{displayed.length} سجل</span></div><div className="table-wrap"><table><thead><tr><th>الموظف</th><th>الشركة</th><th>الحضور</th><th>الانصراف</th><th>الحالة</th></tr></thead><tbody>{displayed.map(s=><tr key={s.id}><td>{name(s.employee_id)}</td><td>{s.company}</td><td>{new Date(s.check_in).toLocaleString('ar-SA')}</td><td>{s.check_out?new Date(s.check_out).toLocaleString('ar-SA'):'—'}</td><td>{s.check_out?'مغلق':'داخل الدوام'}</td></tr>)}</tbody></table></div>{['admin','hr'].includes(user?.role)&&currentLocations.length>0&&<details><summary>عرض عينات الموقع المصرح بها — {currentLocations.length}</summary><div className="table-wrap"><table><thead><tr><th>الوقت</th><th>النوع</th><th>المسافة من المشروع</th><th>الدقة</th><th>الموقع</th></tr></thead><tbody>{currentLocations.slice(0,100).map(l=><tr key={l.id}><td>{new Date(l.at).toLocaleString('ar-SA')}</td><td>{{in:'حضور',out:'انصراف',ping:'تحديث'}[l.event]||l.event}</td><td>{l.distance} م</td><td>{l.accuracy} م</td><td><a target="_blank" rel="noreferrer" href={'https://www.openstreetmap.org/?mlat='+encodeURIComponent(l.latitude)+'&mlon='+encodeURIComponent(l.longitude)+'#map=17/'+encodeURIComponent(l.latitude)+'/'+encodeURIComponent(l.longitude)}>فتح الخريطة</a></td></tr>)}</tbody></table></div></details>}</section></>}
export function Migration({notify,onDone}){const [payload,setPayload]=useState(null),[zip,setZip]=useState(null),[imports,setImports]=useState([]),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[report,setReport]=useState(null);async function refresh(){const d=await (await fetch('/api/migration')).json();setImports(d.imports||[])}useEffect(()=>{refresh()},[]);async function read(file){if(!file)return;try{if(file.size>200*1024*1024)throw Error('الحزمة كبيرة؛ استخدم دفعات للمرفقات');const files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:(()=>{let total=0;return f=>{total+=f.originalSize;if(f.originalSize>25*1024*1024||total>300*1024*1024)throw Error('الحزمة تتجاوز حدود فك الضغط الآمن');return true}})()});const manifest=JSON.parse(strFromU8(files['manifest.json']));if(manifest.format!=='maskan-v38-transfer-v1')throw Error('استخدم أداة تجهيز نقل V38');const prepared=fromTables(manifest.tables,manifest.source);setPayload({...prepared,manifest});setZip(files);setReport(null)}catch(e){notify(e.message)}}
async function confirm(){setBusy(true);let skipped=0,uploaded=0,missing=0;const idMap={};try{const records=payload.records;for(let i=0;i<records.length;i+=75){setProgress('نقل السجلات '+Math.min(i+75,records.length)+' / '+records.length);const batch=records.slice(i,i+75).map(r=>({...r,data:Object.fromEntries(Object.entries(r.data).map(([k,v])=>[k,k.endsWith('_id')&&typeof v==='string'?idMap[v]||v:v]))}));const d=await request('/api/migration',{format:payload.format,source:payload.source,records:batch,legacy:[],summary:payload.summary});Object.assign(idMap,d.idMap);skipped+=d.skipped||0;}
for(let i=0;i<payload.legacy.length;i+=150){setProgress('حفظ أرشيف البيانات '+Math.min(i+150,payload.legacy.length)+' / '+payload.legacy.length);await request('/api/migration',{format:payload.format,source:payload.source,records:[],legacy:payload.legacy.slice(i,i+150),summary:payload.summary})}
for(let i=0;i<payload.sessions.length;i+=75){setProgress('نقل سجل الحضور');await request('/api/migration',{format:payload.format,source:payload.source,records:[],legacy:[],sessions:payload.sessions.slice(i,i+75).map(s=>({...s,employee_id:idMap[s.employee_id]||s.employee_id,project_id:idMap[s.project_id]||s.project_id})),summary:payload.summary})}
for(let i=0;i<payload.locations.length;i+=100)await request('/api/migration',{format:payload.format,source:payload.source,records:[],legacy:[],locations:payload.locations.slice(i,i+100),summary:payload.summary});
for(const f of payload.fileLinks){const file=payload.manifest.files.find(x=>x.storage_key===f.storage_key);const bytes=file&&zip[file.path];if(!bytes){missing++;continue}setProgress('رفع المرفقات '+(uploaded+1));const d=await request('/api/migration?action=file&record='+encodeURIComponent(idMap[f.record_id]||f.record_id)+'&name='+encodeURIComponent(f.name||f.storage_key),bytes,{headers:{'Content-Type':'application/octet-stream','x-file-sha256':file.sha||''}});uploaded++;}
setReport({records:records.length,skipped,uploaded,missing,source:payload.source});setPayload(null);setZip(null);setProgress('اكتمل النقل');notify('اكتمل النقل؛ راجع نتيجة المطابقة');refresh();onDone()}catch(e){setProgress('توقف النقل: '+e.message);notify(e.message+' — يمكنك إعادة الاستيراد دون تكرار السجلات')}finally{setBusy(false)}}
return <><section className="panel migration-guide"><div className="panel-head"><h2>نقل بيانات Python V38 ومرفقاتها</h2><CloudUpload size={25}/></div><ol><li>نزّل الملفين أدناه وضعهما بجانب <b>maskan_hr.sqlite3</b> في مجلد المنصة الحالية.</li><li>شغّل <b>PREPARE_V38_TRANSFER.bat</b> لإنشاء حزمة نقل متسقة دون تغيير الأصل.</li><li>ارفع ملف <b>Maskan_V38_Transfer_….zip</b>، وراجع الأعداد ثم أكّد النقل.</li></ol><div className="tools"><a className="button-link" href="/PREPARE_V38_TRANSFER.py" download><Download size={16}/>أداة التجهيز Python</a><a className="button-link" href="/PREPARE_V38_TRANSFER.bat" download><Download size={16}/>مشغل Windows</a><label className="upload"><CloudUpload size={17}/>رفع حزمة نقل V38<input disabled={busy} type="file" accept=".zip" onChange={e=>read(e.target.files?.[0])}/></label></div><p>لا تُنقل كلمات المرور أو مفاتيح الجلسات. يبقى ربط مستخدمي ChatGPT وصلاحياتهم قرارًا لمدير المنصة. حزمة V38 للتحديث ليست بديلاً عن حزمة نقل قاعدة البيانات.</p></section>
{payload&&<section className="panel"><h2>معاينة النقل</h2><div className="stats">{[['الموظفون',payload.summary.employeeCount],['السجلات',payload.records.length],['الحضور',payload.sessions.length],['المرفقات المرتبطة',payload.fileLinks.length]].map(([k,v])=><div className="stat" key={k}><span>{k}</span><strong>{v}</strong></div>)}</div><p>تُستكمل صفوف الملف الأصلي التي لم تُعدّل من قاعدة V38 الحالية؛ تبقى التعديلات السحابية محفوظة للمراجعة. تحفظ الجداول الأصلية كأرشيف خاص. تُعرض الملفات الناقصة في النتيجة.</p><button className="primary" disabled={busy} onClick={confirm}>تأكيد نقل البيانات والمرفقات</button></section>}{busy&&<section className="panel" role="status">{progress}</section>}{report&&<section className="panel"><h2>نتيجة النقل</h2><p>{report.records} سجل في المصدر · {report.skipped} سجل موجود تم تجاوزه · {report.uploaded} مرفق تم التحقق من بصمته · {report.missing} مرفق غير موجود بالحزمة.</p></section>}<section className="panel"><h2>سجل عمليات النقل ومصدر البيانات</h2><div className="table-wrap"><table><thead><tr><th>المصدر</th><th>التاريخ</th><th>تفاصيل المطابقة</th><th>الأرشيف</th></tr></thead><tbody>{imports.map(r=><tr key={r.id}><td>{r.source}</td><td>{new Date(r.at).toLocaleString('ar-SA')}</td><td>{Object.entries(JSON.parse(r.summary)).filter(([k,v])=>typeof v==='number').map(([k,v])=>({employeeCount:'الموظفون',recordTotal:'السجلات المنقولة',archiveTotal:'صفوف الأرشيف',skipped:'المتجاوز',missingCompany:'شركة تحتاج مراجعة',missingDate:'تاريخ تعيين ناقص',missingCode:'رقم وظيفي ناقص',duplicateCodes:'أرقام وظيفية مكررة'}[k]||k)+': '+v).join(' · ')}{(JSON.parse(r.summary).sourceFiles||[]).map(f=><a key={f.id} href={'/api/files?id='+encodeURIComponent(f.id)} style={{display:'block'}}>{f.name}</a>)}{JSON.parse(r.summary).notCurrentV38&&<b> — ملفات أصلية سابقة؛ ليست قاعدة V38 الحالية</b>}</td><td><a href={'/api/migration?archive='+encodeURIComponent(r.source)}>تنزيل الأرشيف</a></td></tr>)}</tbody></table></div></section></>}
export function RecordPrintControls({onClose,signatureControl=null}){
 const toolbar=useRef(null);
 const [attempt,setAttempt]=useState(0);
 const [status,setStatus]=useState('loading');
 const [error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  const dialog=toolbar.current.parentElement;
  dialog.scrollTop=0;
  const paper=dialog.querySelector('.record-paper');
  const timeout=setTimeout(()=>{controller.abort();setError('استغرق تحميل صور النموذج وقتًا طويلاً.');setStatus('error')},30000);
  prepareRecordPrintImages(paper,controller.signal).then(()=>{
   if(!controller.signal.aborted)setStatus('ready');
  }).catch(problem=>{
   if(!controller.signal.aborted){setError(problem.message||'تعذر تجهيز صور النموذج');setStatus('error')}
  }).finally(()=>clearTimeout(timeout));
  return ()=>{controller.abort();clearTimeout(timeout)};
 },[attempt]);
 return <header className="record-print-controls no-print" ref={toolbar}>
  <strong>معاينة الطباعة</strong>
  <button type="button" className="primary" disabled={status!=='ready'} onClick={()=>window.print()}>طباعة / حفظ PDF</button>
  <button type="button" onClick={onClose}>رجوع</button>
  {signatureControl&&<div style={{flexBasis:'100%',width:'100%'}}>{signatureControl}</div>}
  {status==='loading'&&<span role="status">جارٍ تحميل صور النموذج…</span>}
  {status==='error'&&<><div role="alert" style={{flexBasis:'100%',width:'100%',whiteSpace:'normal',background:'#fff8e8',padding:8}}>{error}<button type="button" onClick={()=>{setStatus('loading');setAttempt(value=>value+1)}}>إعادة المحاولة</button></div></>}
 </header>
}
export function CompanyLetterhead({company,brand,profile,companyLogo}){
 return <div className="paper-letterhead">
   <div className="paper-license">سجل تجاري: <b>{profile?.data.commercial_registration||(company==='مسكن الكيان'?'7028881634':'—')}</b></div>
   <div className="paper-identity">
    {companyLogo?<img src={companyLogo} data-print-brand="logo" data-fallback={company==='مسكن الكيان'?'/maskan-logo.jpg':''} alt={'شعار '+brand}/>:<div className="paper-logo-placeholder" aria-label="شعار الشركة غير مرفوع"><span>هوية الشركة</span></div>}
    <div className="paper-brand"><strong>{brand}</strong><span>{company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':company}</span></div>
   </div>
  </div>;
}
export function RecordPaper({row,spec,rows,display,financeDetails=null}){
 const paperRef=useRef(null);
 const paperLayout=companyPrintIdentity(row.company,rows).paperLayout;
 const paperLayoutKey=JSON.stringify(paperLayout||null);
 useLayoutEffect(()=>installSinglePagePrint(window,{record:paperRef.current,paperLayout}),[paperLayoutKey]);
 const employee=rows.find(r=>r.id===row.data.employee_id)||(row.module==='employees'&&row);
 const recipientName=employee?.data?.name||row.data.employee_snapshot?.name||row.data.employee_snapshot?.employee_name||row.data.employee_name;
 const parentLeave=row.data?.leave_id?rows.find(r=>r.module==='leave'&&r.id===row.data.leave_id&&r.company===row.company):null;
 const profile=rows.find(r=>r.module==='company_profiles'&&r.company===row.company);
 const brand=companyOfficialName(row.company,rows);
 const brandUrl=kind=>'/api/files?brand='+kind+'&document='+encodeURIComponent(row.id);
 const companyLogo=row.id?brandUrl('logo'):companyLogoPath(row.company,rows);
 const showStamp=row.module==='company_profiles'||['approved','paid','finance_approved','completed'].includes(row.status);
 const docNo=row.data?.document_no||row.data?.reference||row.code||row.id?.slice(0,8)||'سجل جديد';
 const createdTime=new Date(row.created_at||row.data.created_at||'');
 const preparedDate=Number.isFinite(createdTime.getTime())?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(createdTime):row.data.date||'';
 const docDate=row.data.date||row.data.created_at||(row.created_at?String(row.created_at).slice(0,10):'—');
 const approvalSlots=row.module==='work_suspensions'?[]:recordApprovalSlots(row);
 const signatureLabels=row.module==='payroll'?['إعداد شؤون الموظفين','اعتماد مدير إدارة المشاريع','مراجعة الإدارة المالية']:['إعداد شؤون الموظفين','مدير المشروع','الاعتماد'];
 const directManager=row.data?.direct_manager||row.data?.employee_snapshot&&{name:row.data.employee_snapshot.manager||'',email:row.data.employee_snapshot.manager_email||'',phone:row.data.employee_snapshot.manager_phone||''};
 const projectManager=row.data?.project_manager;
 const amount=v=>Number(v||0).toLocaleString('ar-SA',{maximumFractionDigits:2})+' ر.س';
 return <article ref={paperRef} className="record-paper maskan-standard-paper" dir="rtl">
  <CompanyLetterhead company={row.company} brand={brand} profile={profile} companyLogo={companyLogo}/>
  {recipientName?<div className="paper-party-line"><span>السيد / <b>{recipientName}</b> المحترم</span></div>:
   !row.data.employee_id&&<div className="paper-party-line"><span>السادة: <b>{brand}</b></span><span>المحترمون</span></div>}
  <table className="paper-metadata"><tbody>
   <tr className="paper-key-row"><th>رقم النموذج<br/><small>Document No.</small></th><th>التاريخ<br/><small>Date</small></th><th>النوع<br/><small>Type</small></th><th rowSpan={2} className="paper-main-heading"><strong>{spec.singular}</strong><span>{spec.label}</span></th><th>حالة الطلب<br/><small>Status</small></th></tr>
   <tr><td>{docNo}</td><td>{docDate}</td><td>{spec.label}</td><td>{row.module==='scheduled_deductions'?({approved:row.data.finance_approval_at?'معتمد ماليًا للقيد':'مقيد سابقًا — بانتظار توثيق المالية',finance:'بانتظار اعتماد المالية',rejected:'مرفوض',draft:'بانتظار اعتماد إدارة المشاريع'}[row.status]||row.status):row.status||'—'}</td></tr>
   <tr><th colSpan={2}>الشركة / Company</th><td colSpan={3}>{brand}</td></tr>
   {employee&&row.module!=='employees'&&<tr><th colSpan={2}>اسم الموظف / Employee</th><td colSpan={2}>{employee.data.name||'—'}</td><td>{employee.data.code||'—'}</td></tr>}
   {employee&&row.module!=='employees'&&<tr><th colSpan={2}>مرجع ملف الموظف / Employee File</th><td colSpan={3}>{employee.data?.document_no||employee.data?.code||'—'}</td></tr>}
   {row.module==='scheduled_deductions'&&<><tr><th colSpan={2}>الشركة التي يعمل بها</th><td colSpan={3}>{employee?.data?.working_company||employee?.company||'—'}</td></tr><tr><th colSpan={2}>المسمى الوظيفي</th><td colSpan={3}>{employee?.data?.job||'—'}</td></tr><tr><th colSpan={2}>المشروع</th><td colSpan={3}>{rows.find(r=>r.module==='projects'&&r.id===(row.data.project_id||row.data.employee_snapshot?.project_id))?.data?.name||row.data.project_name||'—'}</td></tr><tr><th colSpan={2}>تاريخ اعتماد إدارة المشاريع</th><td colSpan={3}>{row.data.projects_approval_at?String(row.data.projects_approval_at).slice(0,10):'—'}</td></tr><tr><th colSpan={2}>تاريخ اعتماد المالية للصرف والقيد</th><td colSpan={3}>{row.data.finance_approval_at?String(row.data.finance_approval_at).slice(0,10):'لم يعتمد ماليًا بعد'}</td></tr><tr><th colSpan={2}>القسط الشهري المعتمد</th><td colSpan={3}>{amount(row.data.monthly_deduction)}</td></tr></>}{parentLeave&&<tr><th colSpan={2}>مرجع طلب الإجازة / Leave Reference</th><td colSpan={3}>{parentLeave.data?.document_no||parentLeave.code||'—'}</td></tr>}
    {employee&&row.module!=='employees'&&directManager&&<tr><th colSpan={2}>المدير المباشر / Direct Manager</th><td colSpan={2}>{directManager.name||'—'}</td><td>{directManager.phone||directManager.email||'—'}</td></tr>}
    {projectManager&&row.module!=='employees'&&<tr><th colSpan={2}>مدير المشروع المعتمد / Project Manager</th><td colSpan={2}>{projectManager.name||'—'}</td><td>{projectManager.email||'—'}</td></tr>}
  </tbody></table>
  {['work_suspensions','advances','leave','resignations'].includes(row.module)&&row.data.notes&&<section className="paper-letter-text"><h3>نص الخطاب</h3><p>{row.data.notes||'—'}</p></section>}
  <table className="paper-data-table"><thead><tr><th>البيان / Description</th><th>التفاصيل / Details</th></tr></thead><tbody>
   {spec.fields.filter(f=>!['work_suspensions','advances','leave','resignations'].includes(row.module)||f.key!=='notes').map(f=><tr key={f.key}><th>{f.label}</th><td>{row.module==='advances'&&f.key==='monthly_deduction'?(amount(row.data.monthly_deduction||row.data.installment_amount||(Number(row.data.installments)>0?Math.floor(Math.round(Number(row.data.amount||0)*100)/Number(row.data.installments))/100:0))):display(row,f)}</td></tr>)}
   {row.module==='employees'&&Object.entries(row.data.extra_fields||{}).filter(([k])=>!/^([A-Z]{1,3}|source_.*)$/.test(k)).map(([k,v])=><tr key={k}><th>{k}</th><td>{String(v??'')}</td></tr>)}
   {row.module==='payroll'&&[['basic','الراتب الأساسي'],['housing','بدل السكن'],['transport','بدل النقل'],['overtime_hours','عدد الساعات الإضافية'],['overtime','قيمة الساعات الإضافية'],['net','صافي الاستحقاق']].map(([k,label])=><tr key={k}><th>{label}</th><td>{k==='overtime_hours'?Number(row.data[k]||0).toLocaleString('ar-SA')+' ساعة':amount(row.data[k])}</td></tr>)}
   {['settlements','leave_dues'].includes(row.module)&&<tr className="paper-total"><th>صافي المستحقات / Net Amount</th><td>{amount(row.data.net)}</td></tr>}
  </tbody></table>
  {['leave','advances'].includes(row.module)&&<div className="paper-approval-heading">التسلسل: إعداد الطلب ← مدير المشروع ← إدارة المشاريع ← شؤون الموظفين ← المالية</div>}
   <div className="paper-approval-heading">الاعتماد والتوقيع / APPROVAL & SIGNATURE</div>
  {approvalSlots.length?<div className="paper-signatures" style={{gridTemplateColumns:'repeat('+approvalSlots.length+',minmax(0,1fr))'}}>{approvalSlots.map(slot=><div className="paper-signature-column" key={slot.key}><b>{slot.label}</b><div className="paper-approval-line"><span>{slot.signer?.name||'لم يعتمد بعد'}</span></div><div className="paper-approval-line paper-signature-line"><span>التوقيع</span>{slot.signer&&row.id&&<img data-print-brand="signature" src={brandUrl('approval_signature')+'&stage='+encodeURIComponent(slot.key)} alt="توقيع الاعتماد" onError={e=>{e.currentTarget.style.visibility='hidden'}} onLoad={e=>{e.currentTarget.style.visibility='visible'}}/>}</div><div className="paper-approval-line"><span>{slot.signer?.at?new Date(slot.signer.at).toLocaleDateString('ar-SA',{timeZone:'Asia/Riyadh'}):'التاريخ'}</span></div></div>)}</div>:<div className="paper-signatures">{signatureLabels.map(label=>
   <div className="paper-signature-column" key={label}>
    <b>{label}</b>
    <div className="paper-approval-line"><span>الاسم</span></div>
    <div className="paper-approval-line paper-signature-line">
     <span>التوقيع</span>
     {row.module==='work_suspensions'&&row.status==='approved'&&label==='الاعتماد'&&
      <img data-print-brand="signature" src={brandUrl('signature')} alt="توقيع الاعتماد" onError={e=>{e.currentTarget.style.visibility='hidden'}} onLoad={e=>{e.currentTarget.style.visibility='visible'}}/>}
    </div>
    <div className="paper-approval-line"><span>{label==='الاعتماد'&&row.module==='work_suspensions'?(preparedDate||''):'الختم / التاريخ'}</span></div>
   </div>)}</div>}
  <div className="paper-stamp-box">
   <span>{row.module==='company_profiles'?'ختم الشركة المحفوظ':'ختم الشركة للاعتماد'}</span>
   {showStamp&&row.id&&<img data-print-brand="stamp" src={brandUrl('stamp')} alt="ختم الشركة"/>}
  </div>
  <p className="paper-note">هذا النموذج صادر من منصة شؤون الموظفين. الاعتمادات الإلكترونية وسجل القرارات المعتمدة محفوظة في النظام، ولا يُعد هذا النموذج وحده إثباتًا للصرف.</p>
  <div className="paper-footer">{[profile?.data.phone,profile?.data.mobile,profile?.data.email,profile?.data.website,profile?.data.address].filter(Boolean).join(' · ')||brand+' | إدارة شؤون الموظفين'}</div>
  {row.module==='leave'&&financeDetails}
  {paperLayout?.footer&&<div data-company-paper-footer style={{borderTop:'1px solid #b89756',padding:'6px 0',marginTop:10,textAlign:'center',fontSize:11,whiteSpace:'pre-wrap',overflowWrap:'anywhere',breakInside:'avoid'}}>{paperLayout.footer}</div>}
 </article>
}
export function RecordHistory({record}){const [rows,setRows]=useState([]);useEffect(()=>{fetch('/api/erp?module=record_history&id='+encodeURIComponent(record)).then(r=>r.json()).then(d=>setRows(d.rows||[]))},[record]);const label=r=>{let d={};try{d=JSON.parse(r.details)}catch{}return [d.from?'من '+({draft:'مسودة',project_manager:'مدير المشروع',projects_director:'إدارة المشاريع',hr:'شؤون الموظفين',finance:'المالية',approved:'معتمد'}[d.from]||d.from):'',d.to?'إلى '+({draft:'مسودة',project_manager:'مدير المشروع',projects_director:'إدارة المشاريع',hr:'شؤون الموظفين',finance:'المالية',approved:'معتمد',rejected:'مرفوض'}[d.to]||d.to):'',d.step?'المرحلة '+d.step:'',d.note||''].filter(Boolean).join(' · ')};return <section className="attachments no-print"><h3>سجل الاعتماد والتعديلات</h3>{rows.length?<div className="table-wrap"><table><thead><tr><th>المستخدم</th><th>العملية</th><th>التفاصيل</th><th>التاريخ</th><th>المصدر</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.actor}</td><td>{{create:'إضافة',update:'تعديل',transition:'قرار اعتماد',approve:'اعتماد',return:'إعادة للمراجعة',reject:'رفض',attachment:'مرفق',record_disbursement:'توثيق الصرف'}[r.action]||r.action}</td><td>{label(r)}</td><td>{new Date(r.at).toLocaleString('ar-SA')}</td><td>{r.source==='python'?'مرحّل من Python':'سحابي'}</td></tr>)}</tbody></table></div>:<p>لا توجد قرارات أو تعديلات مسجلة لهذا السجل.</p>}</section>}
