// Preview-only message drafts. Does not send messages, access contacts, or call WhatsApp.
// Future delivery must use an authenticated server-side outbox, approved recipient,
// approved provider templates, event deduplication and delivery receipts.
const knownTypes=['missing_connection','restored_connection','location_uncertain','repeated_exit'];
export const whatsappNoticeTypes=Object.freeze(knownTypes);
const time=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Riyadh',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
const safeText=value=>String(value??'').replace(/[\r\n]/g,' ').trim().slice(0,100);
export function buildWhatsAppDrafts({attendance,connectivity,enabledTypes=knownTypes,locationMinutes=15,exitCount=3,employee='موظف تجريبي',project='مشروع تجريبي'}={}){
 if(!attendance||!Number.isFinite(attendance.start)||!Number.isFinite(attendance.end)||attendance.start>=attendance.end||!Number.isInteger(locationMinutes)||locationMinutes<5||locationMinutes>120||!Number.isInteger(exitCount)||exitCount<2||exitCount>20||!Array.isArray(enabledTypes))return [];
 const enabled=new Set(enabledTypes.filter(k=>knownTypes.includes(k)));
 const {start,end}=attendance, drafts=[], seen=new Set();
 const emit=(kind,id,at,detail)=>{
  if(!enabled.has(kind)||!Number.isFinite(at)||at<start||at>=end||seen.has(id+':'+kind))return;
  seen.add(id+':'+kind);
  drafts.push({id:id+':'+kind,kind,at,status:'draft_only',text:['مسكن | تنبيه الحضور (محاكاة)', 'الموظف: '+safeText(employee),'المشروع: '+safeText(project),'التوقيت: '+time(at)+' — الرياض',detail,'تنبيه للمراجعة فقط؛ لا يثبت الغياب.'].join('\n')});
 };
 const gaps=(connectivity?.alerts||[]).filter(a=>a.kind==='missing').map(a=>({from:a.from,to:(connectivity.alerts.find(b=>b.id===a.id&&b.kind==='restored')?.at??end)}));
 for(const a of connectivity?.alerts||[]){
  if(a.kind==='missing')emit('missing_connection',a.id,a.at,'لم تصل بيانات الاتصال للمدة المحددة. آخر اتصال: '+(Number.isFinite(a.lastReceived)?time(a.lastReceived):'غير متاح')+'. السبب غير مؤكد.');
  else if(a.kind==='restored')emit('restored_connection',a.id,a.at,'استؤنف وصول بيانات الاتصال. يرجى مراجعة الفترات غير المؤكدة.');
 }
 for(const segment of attendance.segments||[]){
  if(segment.kind!=='unknown'||segment.to-segment.from<locationMinutes*60000)continue;
  // Do not report a second independent GPS fault when telemetry is also missing.
  const overlaps=gaps.some(g=>g.from<segment.to&&g.to>segment.from);
  if(!overlaps)emit('location_uncertain','location:'+segment.from,segment.from+locationMinutes*60000,'تعذر تأكيد الموقع لمدة '+locationMinutes+' دقيقة أو أكثر. يرجى مراجعة دقة الموقع والأذونات.');
 }
 const exits=(attendance.events||[]).filter(e=>e.kind==='exit'&&e.at>=start&&e.at<end).sort((a,b)=>a.at-b.at);
 if(exits.length>=exitCount)emit('repeated_exit','exits:'+start,exits[exitCount-1].at,'تم رصد '+exitCount+' حركات خروج مؤكدة من الموقع. يرجى مراجعة المهام المصرح بها.');
 return drafts.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
