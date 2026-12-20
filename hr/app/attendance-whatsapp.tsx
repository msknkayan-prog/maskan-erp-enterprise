// @ts-nocheck
'use client';
import {useEffect,useMemo,useState} from 'react';
import {buildWhatsAppDrafts,whatsappNoticeTypes} from '../lib/attendance-whatsapp.mjs';
import {pilotVisible} from '../lib/attendance-pilot.mjs';
const providerPreview=process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_ENVIRONMENT==='preview'&&process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_BRANCH==='feature/hr-attendance-pilot-20261220';
const labels={missing_connection:'تأخر وصول بيانات الاتصال',restored_connection:'استعادة الاتصال',location_uncertain:'تعذر تأكيد الموقع',repeated_exit:'تكرار الخروج من المشروع'};
export default function AttendanceWhatsApp({user,enabled=false,attendance,connectivity}){
 const [types,setTypes]=useState([...whatsappNoticeTypes]),[locationMinutes,setLocationMinutes]=useState(15),[exitCount,setExitCount]=useState(3),[copied,setCopied]=useState('');
 const [configuration,setConfiguration]=useState(null),[configError,setConfigError]=useState(false);
 useEffect(()=>{if(!pilotVisible(user,enabled)||!providerPreview)return;let alive=true;fetch('/api/attendance-whatsapp/status',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('unavailable');return r.json()}).then(d=>{if(alive){setConfiguration(d);setConfigError(false)}}).catch(()=>{if(alive)setConfigError(true)});return()=>{alive=false};},[user,enabled]);
 const drafts=useMemo(()=>buildWhatsAppDrafts({attendance,connectivity,enabledTypes:types,locationMinutes,exitCount}),[attendance,connectivity,types,locationMinutes,exitCount]);
 if(!pilotVisible(user,enabled))return null;
 const copy=async text=>{try{await navigator.clipboard.writeText(text);setCopied('تم نسخ نص المحاكاة، ولم يتم إرسال رسالة.')}catch{setCopied('تعذر النسخ. يمكنك تحديد نص الرسالة ونسخه يدوياً.')}};
 return <section aria-label="تنبيهات واتساب التجريبية" style={{border:'1px solid #d5e6dd',padding:16,borderRadius:8,display:'grid',gap:10}} dir="rtl">
   <h3>تنبيهات الواتساب</h3>
   <div style={{background:'#fff8e8',color:'#79520b',borderRadius:6,padding:10}}><strong>مستلم التنبيهات: المدير العام فقط</strong><div>الإرسال الفعلي مغلق لحين توثيق رقم الشركة واختبار الخدمة.</div></div>
   <div style={{border:'1px solid #ddd',borderRadius:6,padding:10}}>
    <strong>حالة ربط واتساب الرسمية</strong>
    {!providerPreview?<p role="status">ربط Meta مؤجل؛ الإرسال الفعلي غير مفعّل، وهذه معاينة نصوص فقط.</p>:configError?<p role="status">تعذر التحقق من إعدادات الربط حالياً.</p>:!configuration?<p role="status">جارٍ التحقق من الإعدادات…</p>:<div style={{display:'grid',gap:5,marginTop:6}}>
     <div>رقم الشركة المرسل: <span dir="ltr">{configuration.senderMasked||'غير محدد'}</span></div>
     <div>رقم المدير العام المستلم: <span dir="ltr">{configuration.recipientMasked||'غير محدد'}</span></div>
     <div>الأرقام: {configuration.numbersConfigured?'محفوظة في إعدادات الخادم':'غير مكتملة'}</div>
     <div>بيانات مزود الإرسال: {configuration.providerCredentialsConfigured?'مهيأة — لم يثبت الاتصال':'بانتظار توثيق وربط Meta'}</div>
     <div>قالب رسالة الاختبار: {configuration.testTemplateConfigured?'محدد — بانتظار التحقق من الاعتماد':'غير محدد'}</div>
     <div>الإرسال الحي: متوقف</div>
    </div>}
   </div>
   <p>اختر التنبيهات المراد اختبارها. التعديلات خاصة بالمحاكاة ولا تُحفَظ كإعداد إنتاجي.</p>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(185px,1fr))',gap:8}}>
    {whatsappNoticeTypes.map(k=><label key={k} style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={types.includes(k)} onChange={e=>{setCopied('');setTypes(old=>e.target.checked?[...old,k]:old.filter(x=>x!==k))}}/>{labels[k]}</label>)}
   </div>
   <div style={{display:'flex',flexWrap:'wrap',gap:12}}>
    <label>تعذر الموقع بعد<select value={locationMinutes} onChange={e=>{setCopied('');setLocationMinutes(Number(e.target.value))}}>{[10,15,30,45,60].map(v=><option value={v} key={v}>{v} دقيقة</option>)}</select></label>
    <label>التنبيه عند عدد الخروج<select value={exitCount} onChange={e=>{setCopied('');setExitCount(Number(e.target.value))}}>{[2,3,4,5,6].map(v=><option value={v} key={v}>{v} مرات</option>)}</select></label>
   </div>
   <div role="status">{drafts.length} رسالة تجريبية مجهزة للمعاينة</div>
   {!drafts.length&&<p>لا توجد حالات تستدعي رسالة وفق هذا السيناريو والإعدادات.</p>}
   {drafts.map(d=><article key={d.id} style={{border:'1px solid #d5e6dd',borderRadius:8,padding:10,background:'var(--panel-bg,transparent)'}}><div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}><strong>{labels[d.kind]}</strong><small>مسودة — لم ترسل</small></div><p style={{whiteSpace:'pre-wrap',lineHeight:1.7,margin:'8px 0'}}>{d.text}</p><button type="button" onClick={()=>copy(d.text)}>نسخ نص المعاينة</button></article>)}
   {copied&&<p role="status">{copied}</p>}
   <small>تقتصر الرسائل على ملاحظة العمل دون إرسال إحداثيات دقيقة أو رقم جوال الموظف. لا يمثل أي تنبيه قرار غياب أو خصم مالي.</small>
 </section>;
}
