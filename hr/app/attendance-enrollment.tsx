// @ts-nocheck
'use client';
import {useMemo,useState} from 'react';
import {enrollmentReadiness} from '../lib/attendance-enrollment.mjs';
import {canonicalCompany} from '../lib/employee-project-company.mjs';
import {pilotVisible} from '../lib/attendance-pilot.mjs';
const issueText={missing_mobile:'رقم جوال سعودي غير صالح أو مفقود',duplicate_mobile:'رقم جوال مكرر',missing_project:'لا يوجد مشروع مخصص صالح',missing_fence:'نطاق مشروع غير مكتمل أو تخصيص غير صالح'};
const chip=(ok)=>({display:'inline-block',borderRadius:6,padding:'3px 8px',background:ok?'#e4f3e9':'#fff0d9',color:ok?'#22623e':'#805000',fontSize:12});
export default function AttendanceEnrollment({user,enabled=false,rows=[],company='',loading=false,today}){
 const [search,setSearch]=useState(''),[job,setJob]=useState('all'),[status,setStatus]=useState('all');
 const roster=useMemo(()=>pilotVisible(user,enabled)?enrollmentReadiness(rows,{today}):[],[user,enabled,rows,today]);
 const scoped=useMemo(()=>roster.filter(r=>!company||canonicalCompany(r.company)===canonicalCompany(company)),[roster,company]);
 const stats={all:scoped.length,ready:scoped.filter(r=>r.ready).length,phone:scoped.filter(r=>r.issues.includes('missing_mobile')||r.issues.includes('duplicate_mobile')).length,project:scoped.filter(r=>r.issues.includes('missing_project')||r.issues.includes('missing_fence')).length};
 const query=search.trim().toLocaleLowerCase('ar');
 const filtered=scoped.filter(r=>(job==='all'||r.jobGroup===job)&&(status==='all'||status==='ready'&&r.ready||status==='phone'&&r.issues.some(i=>i==='missing_mobile'||i==='duplicate_mobile')||status==='project'&&r.issues.some(i=>i==='missing_project'||i==='missing_fence')||status==='needs_review'&&!r.ready)&&(!query||[r.name,r.code,r.job,r.company,...r.projects.map(p=>p.name)].some(x=>String(x||'').toLocaleLowerCase('ar').includes(query))));
 if(!pilotVisible(user,enabled))return null;
 return <section className="panel" dir="rtl" style={{display:'grid',gap:16,padding:20}}>
  <header style={{display:'block'}}>
   <h2>تهيئة وتفعيل حضور المشرفين والمهندسين</h2>
   <p style={{marginTop:8}}>الفحص مبني على بيانات الموظفين والمشاريع الحالية بعد المزامنة. النافذة التجريبية للمدير العام فقط، دون تفعيل التتبع أو تعديل السجلات.</p>
  </header>
  <div style={{border:'1px solid #e4d6b5',background:'#fff9ed',borderRadius:8,padding:12,color:'#704c0e'}}>
   <strong>رابط التسجيل الموحد — غير متاح للتوزيع بعد</strong>
   <p style={{margin:'5px 0 0'}}>لا توجد دعوات مرسلة أو أرقام مؤكدة بعد. سيتاح الرابط بعد ربط تطبيق الجوال وخدمة التحقق الفعلية برمز OTP واختبارها. لا تطلب من الموظفين إرسال رمز التحقق لأي شخص.</p>
  </div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:10}}>
   {[['all','الموظفون المستهدفون',stats.all],['ready','بيانات جاهزة للربط',stats.ready],['phone','تحتاج مراجعة الجوال',stats.phone],['project','تحتاج مراجعة المشروع',stats.project]].map(([key,label,value])=><button type="button" aria-pressed={status===key} onClick={()=>setStatus(key)} key={key} style={{textAlign:'right',border:status===key?'2px solid #22623e':'1px solid #ddd',borderRadius:8,padding:12,minHeight:82,background:'transparent'}}><small>{label}</small><strong style={{display:'block',fontSize:23,marginTop:6}}>{value}</strong></button>)}
  </div>
  <small>قد يحتاج الموظف إلى مراجعة الجوال والمشروع معاً؛ لذلك قد يتكرر ضمن فئتي المراجعة.</small>
  <div style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'end'}}>
   <label style={{flex:'1 1 220px'}}>بحث بالاسم أو الرقم الوظيفي أو المشروع<input type="search" value={search} placeholder="ابحث…" onChange={e=>setSearch(e.target.value)}/></label>
   <label>الفئة الوظيفية<select value={job} onChange={e=>setJob(e.target.value)}><option value="all">الجميع</option><option value="engineer">مهندسون</option><option value="supervisor">مشرفون ومراقبون</option></select></label>
   <label>جاهزية البيانات<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">الجميع</option><option value="ready">جاهز للربط</option><option value="needs_review">تحتاج مراجعة</option><option value="phone">مشكلة رقم الجوال</option><option value="project">مشكلة المشروع أو النطاق</option></select></label>
   <button type="button" onClick={()=>{setSearch('');setJob('all');setStatus('all')}}>مسح الفلاتر</button>
  </div>
  <div role="status" aria-live="polite">{loading?'جارٍ تحديث السجلات…':`عرض ${filtered.length} من ${scoped.length} موظفاً مستهدفاً`}</div>
  <div className="table-wrap" style={{overflowX:'auto'}}><table style={{minWidth:850,width:'100%'}}><thead><tr><th>الموظف / الرقم الوظيفي</th><th>المسمى الوظيفي</th><th>شركة العمل</th><th>آخر أرقام الجوال</th><th>المشاريع والنطاقات</th><th>جاهزية البيانات</th><th>حالة التفعيل</th></tr></thead><tbody>
   {filtered.map(r=><tr key={r.id}><td><strong>{r.name}</strong><div><small>{r.code||'—'}</small></div></td><td>{r.job}</td><td>{r.company||'—'}</td><td dir="ltr">{r.mobileMasked}</td><td>{r.projects.length?r.projects.map(p=><div key={p.id} style={{marginBottom:4}}>{p.name} <small style={chip(p.ready)}>{p.ready?'نطاق محدد':'نطاق غير مكتمل'}</small></div>):'—'}</td><td>{r.ready?<span style={chip(true)}>جاهز للربط</span>:r.issues.map(i=><div style={{marginBottom:4}} key={i}><span style={chip(false)}>{issueText[i]}</span></div>)}</td><td><span style={{color:'#657080'}}>لم يبدأ الربط الفعلي</span></td></tr>)}
   {!filtered.length&&<tr><td colSpan={7} style={{textAlign:'center',padding:20}}>{loading?'جارٍ التحميل':'لا توجد سجلات مطابقة للفلاتر'}</td></tr>}
  </tbody></table></div>
  <small>لا تعرض هذه النافذة كامل رقم الجوال، ولا تعدّل سجل الموظف، ولا ترسل رسائل أو تجمع الموقع. صلاحية التسجيل مستقبلاً مرتبطة بمعرف الموظف بعد التحقق من الرقم، لا بمجرد إدخال الرقم.</small>
 </section>;
}
