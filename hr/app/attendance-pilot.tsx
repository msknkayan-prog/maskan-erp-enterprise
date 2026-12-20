// @ts-nocheck
'use client';
import {useMemo,useState} from 'react';
import {pilotVisible,simulateDay} from '../lib/attendance-pilot.mjs';
import {simulateConnectivity} from '../lib/attendance-connectivity.mjs';
import AttendanceEnrollment from './attendance-enrollment';
import AttendanceWhatsApp from './attendance-whatsapp';
const labels={inside:'داخل المشروع',outside:'خارج المشروع',unknown:'بيانات غير مؤكدة',entry:'دخول مؤكد',exit:'خروج مؤكد',confirmed_inside:'تأكيد وجود داخل الموقع',confirmed_outside:'تأكيد وجود خارج الموقع'};
const colors={inside:'#16834c',outside:'#bb3434',unknown:'#a0a5ae'};
const fmtTime=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
const fmtDuration=ms=>{const m=Math.floor(ms/60000);return Math.floor(m/60)+' س '+m%60+' د'};
export default function AttendancePilot({user,enabled=false,rows=[],company='',loading=false,today}){
 const [view,setView]=useState('enrollment');
 const [radius,setRadius]=useState(100),[minutes,setMinutes]=useState(3),[scenario,setScenario]=useState('multiple'),[threshold,setThreshold]=useState(30);
 const result=useMemo(()=>simulateDay({radius,dwell:minutes*60000,scenario}),[radius,minutes,scenario]);
 const connectivity=useMemo(()=>simulateConnectivity({start:result.start,end:result.end,scenario,thresholdMinutes:threshold}),[result.start,result.end,scenario,threshold]);
 if(!pilotVisible(user,enabled))return null;
 const ticks=[0,2,4,6,9].map(h=>result.start+h*3600000);
 const x=t=>70+(t-result.start)/(result.end-result.start)*540;
 const y=k=>({inside:25,unknown:65,outside:105})[k];
 return <><nav dir="rtl" aria-label="تبويبات الحضور الذكي" style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:12}}><button type="button" className={view==='enrollment'?'primary':''} aria-current={view==='enrollment'?'page':undefined} onClick={()=>setView('enrollment')}>تهيئة وتفعيل الموظفين</button><button type="button" className={view==='simulation'?'primary':''} aria-current={view==='simulation'?'page':undefined} onClick={()=>setView('simulation')}>محاكاة الحضور والتنبيهات</button></nav>{view==='enrollment'?<AttendanceEnrollment user={user} enabled={enabled} rows={rows} company={company} loading={loading} today={today}/>:<section className="panel" style={{padding:20,display:'grid',gap:16}} dir="rtl">
  <div><h2>مختبر الحضور الجغرافي</h2><p style={{color:'#825322'}}>محاكاة تجريبية فقط · لا تتبع مواقع فعلية · لا تسجيل في الرواتب · محجوب عن مديري المشاريع</p></div>
  <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
   <label>نطاق المشروع (متر)<input type="number" min="25" max="1000" value={radius} onChange={e=>{const n=Number(e.target.value);if(n>=25&&n<=1000)setRadius(n)}}/></label>
   <label>تأكيد الانتقال (دقائق)<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>سيناريو الاختبار<select value={scenario} onChange={e=>setScenario(e.target.value)}><option value="multiple">دخول وخروج متكرر</option><option value="jitter">تذبذب GPS عند الحدود</option><option value="offline">انقطاع الاتصال ثم استعادته</option><option value="ongoing">انقطاع مستمر</option></select></label>
   <label>إشعار انقطاع البيانات بعد<select value={threshold} onChange={e=>setThreshold(Number(e.target.value))}>{[10,15,30,45,60].map(n=><option key={n} value={n}>{n} دقيقة</option>)}</select></label>
  </div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10}}>
   {[[labels.inside,fmtDuration(result.insideMs),colors.inside],[labels.outside,fmtDuration(result.outsideMs),colors.outside],[labels.unknown,fmtDuration(result.unknownMs),'#667085'],['مرات الدخول',result.entries,colors.inside],['مرات الخروج',result.exits,colors.outside]].map(([label,value,color])=><div key={label} style={{border:'1px solid #ddd',padding:12,borderRadius:8}}><small>{label}</small><div style={{fontSize:22,fontWeight:700,color}}>{value}</div></div>)}
  </div>
  <div style={{overflowX:'auto'}}><svg role="img" aria-label="مخطط زمني للتواجد داخل وخارج المشروع وفترات عدم تأكد الموقع" viewBox="0 0 640 155" style={{width:'100%',minWidth:430}} direction="ltr">
   {['inside','unknown','outside'].map(k=><g key={k}><text x="64" y={y(k)+4} textAnchor="end" fontSize="10" fill={colors[k]}>{labels[k]}</text><path d={'M70 '+y(k)+' H610'} stroke="#ddd" strokeDasharray="3 3"/></g>)}
   {result.segments.map((s,i)=><g key={i}><line x1={x(s.from)} x2={x(s.to)} y1={y(s.kind)} y2={y(s.kind)} stroke={colors[s.kind]} strokeWidth="5"><title>{labels[s.kind]} {fmtTime(s.from)} — {fmtTime(s.to)}</title></line>{i>0&&<line x1={x(s.from)} x2={x(s.from)} y1={y(result.segments[i-1].kind)} y2={y(s.kind)} stroke="#8d949c" strokeWidth="1"/>}</g>)}
   {ticks.map(t=><text key={t} x={x(t)} y="140" textAnchor="middle" fontSize="11" fill="currentColor">{fmtTime(t)}</text>)}
  </svg></div>
  <section aria-label="إشعارات الاتصال التجريبية" style={{border:'1px solid #ddd',padding:14,borderRadius:8,display:'grid',gap:8}}>
   <h3>إشعارات انقطاع بيانات الحضور</h3>
   <div role="status" style={{padding:12,borderRadius:6,background:connectivity.active?'#fff1d6':'#eaf5ed',color:connectivity.active?'#855600':'#176337'}}>
    {connectivity.active?<><strong>تنبيه: لم تصل بيانات اتصال الموظف التجريبي منذ {fmtDuration(connectivity.active.elapsedMs)}</strong><div>آخر اتصال مؤكد: {connectivity.active.lastReceived===null?'لم يصل أي اتصال':fmtTime(connectivity.active.lastReceived)}</div></>:<strong>لا يوجد انقطاع مستمر في المحاكاة</strong>}
   </div>
   {connectivity.alerts.length>0&&<div className="table-wrap"><table><thead><tr><th>الوقت</th><th>الإشعار</th><th>آخر اتصال مؤكد</th></tr></thead><tbody>{connectivity.alerts.map(a=><tr key={a.id+':'+a.kind}><td dir="ltr">{fmtTime(a.at)}</td><td>{a.kind==='missing'?'تأخر وصول البيانات':'استئناف وصول البيانات'}</td><td dir="ltr">{a.lastReceived===null?'غير متاح':fmtTime(a.lastReceived)}</td></tr>)}</tbody></table></div>}
   <small>انقطاع وصول البيانات لا يثبت انقطاع الإنترنت تحديداً؛ قد يكون التطبيق مغلقاً أو الهاتف مطفأً. التنبيهات محاكاة داخل هذه النافذة فقط.</small>
  </section>
  <AttendanceWhatsApp user={user} enabled={enabled} attendance={result} connectivity={connectivity}/>
  <h3>سجل الحركات المؤكدة</h3>
  <div className="table-wrap"><table><thead><tr><th>الوقت</th><th>الحركة</th></tr></thead><tbody>{result.events.map((e,i)=><tr key={i}><td dir="ltr">{fmtTime(e.at)}</td><td>{labels[e.kind]}</td></tr>)}</tbody></table></div>
  <small>توقيت الرياض. فترات نقص الدقة والتأكيد والانقطاع غير محسوبة كغياب. لا تستخدم هذه المحاكاة لإثبات الحضور أو الأجر.</small>
 </section>}</>;
}
