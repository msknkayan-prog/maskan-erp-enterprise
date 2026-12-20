// @ts-nocheck
'use client';
import {useMemo,useState} from 'react';
import {pilotVisible,simulateDay} from '../lib/attendance-pilot.mjs';
const labels={inside:'داخل المشروع',outside:'خارج المشروع',unknown:'بيانات غير مؤكدة',entry:'دخول مؤكد',exit:'خروج مؤكد',confirmed_inside:'تأكيد وجود داخل الموقع',confirmed_outside:'تأكيد وجود خارج الموقع'};
const colors={inside:'#16834c',outside:'#bb3434',unknown:'#a0a5ae'};
const fmtTime=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
const fmtDuration=ms=>{const m=Math.floor(ms/60000);return Math.floor(m/60)+' س '+m%60+' د'};
export default function AttendancePilot({user,enabled=false}){
 const [radius,setRadius]=useState(100),[minutes,setMinutes]=useState(3),[scenario,setScenario]=useState('multiple');
 const result=useMemo(()=>simulateDay({radius,dwell:minutes*60000,scenario}),[radius,minutes,scenario]);
 if(!pilotVisible(user,enabled))return null;
 const ticks=[0,2,4,6,9].map(h=>result.start+h*3600000);
 const x=t=>70+(t-result.start)/(result.end-result.start)*540;
 const y=k=>({inside:25,unknown:65,outside:105})[k];
 return <section className="panel" style={{padding:20,display:'grid',gap:16}} dir="rtl">
  <div><h2>مختبر الحضور الجغرافي</h2><p style={{color:'#825322'}}>محاكاة تجريبية فقط · لا تتبع مواقع فعلية · لا تسجيل في الرواتب · محجوب عن مديري المشاريع</p></div>
  <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
   <label>نطاق المشروع (متر)<input type="number" min="25" max="1000" value={radius} onChange={e=>{const n=Number(e.target.value);if(n>=25&&n<=1000)setRadius(n)}}/></label>
   <label>تأكيد الانتقال (دقائق)<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>سيناريو الاختبار<select value={scenario} onChange={e=>setScenario(e.target.value)}><option value="multiple">دخول وخروج متكرر</option><option value="jitter">تذبذب GPS عند الحدود</option><option value="offline">انقطاع بيانات الموقع</option></select></label>
  </div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10}}>
   {[[labels.inside,fmtDuration(result.insideMs),colors.inside],[labels.outside,fmtDuration(result.outsideMs),colors.outside],[labels.unknown,fmtDuration(result.unknownMs),'#667085'],['مرات الدخول',result.entries,colors.inside],['مرات الخروج',result.exits,colors.outside]].map(([label,value,color])=><div key={label} style={{border:'1px solid #ddd',padding:12,borderRadius:8}}><small>{label}</small><div style={{fontSize:22,fontWeight:700,color}}>{value}</div></div>)}
  </div>
  <div style={{overflowX:'auto'}}><svg role="img" aria-label="مخطط زمني للتواجد داخل وخارج المشروع وفترات عدم تأكد الموقع" viewBox="0 0 640 155" style={{width:'100%',minWidth:430}} direction="ltr">
   {['inside','unknown','outside'].map(k=><g key={k}><text x="64" y={y(k)+4} textAnchor="end" fontSize="10" fill={colors[k]}>{labels[k]}</text><path d={'M70 '+y(k)+' H610'} stroke="#ddd" strokeDasharray="3 3"/></g>)}
   {result.segments.map((s,i)=><g key={i}><line x1={x(s.from)} x2={x(s.to)} y1={y(s.kind)} y2={y(s.kind)} stroke={colors[s.kind]} strokeWidth="5"><title>{labels[s.kind]} {fmtTime(s.from)} — {fmtTime(s.to)}</title></line>{i>0&&<line x1={x(s.from)} x2={x(s.from)} y1={y(result.segments[i-1].kind)} y2={y(s.kind)} stroke="#8d949c" strokeWidth="1"/>}</g>)}
   {ticks.map(t=><text key={t} x={x(t)} y="140" textAnchor="middle" fontSize="11" fill="currentColor">{fmtTime(t)}</text>)}
  </svg></div>
  <h3>سجل الحركات المؤكدة</h3>
  <div className="table-wrap"><table><thead><tr><th>الوقت</th><th>الحركة</th></tr></thead><tbody>{result.events.map((e,i)=><tr key={i}><td dir="ltr">{fmtTime(e.at)}</td><td>{labels[e.kind]}</td></tr>)}</tbody></table></div>
  <small>توقيت الرياض. فترات نقص الدقة والتأكيد والانقطاع غير محسوبة كغياب. لا تستخدم هذه المحاكاة لإثبات الحضور أو الأجر.</small>
 </section>;
}
