import {probationLetter,financialReview} from '../../../lib/probation-letter.mjs';
import {cookies} from 'next/headers';
import {suspensionReasons} from '../../../lib/suspension-reasons.mjs';

export const runtime='nodejs';
export const maxDuration=30;
export async function POST(request:Request){
 const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'مصدر غير مسموح'},403);
 const token=(await cookies()).get('hr_access')?.value;
 if(!token)return reply({error:'يلزم تسجيل الدخول'},401);
 const input=await request.json().catch(()=>null);
 const instructions=typeof input?.instructions==='string'?input.instructions.trim():'';
 if(instructions.length>1500)return reply({error:'اختصر التعليمات إلى ١٥٠٠ حرف'},400);
 const selected=typeof input?.reason==='string'&&Object.hasOwn(suspensionReasons,input.reason)?suspensionReasons[input.reason]:null;
 if(!selected&&!instructions)return reply({error:'اختر سببًا من القائمة'},400);
 try{
  const proof=await fetch(process.env.SUPABASE_URL+'/functions/v1/maskan-hr/erp?module=suspension_drafting',{headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY!},cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(!proof.ok||(await proof.json()).allowed!==true)return reply({error:'تعذّر التحقق من صلاحية إعداد القرار'},403);
  const key=process.env.AI_GATEWAY_API_KEY||process.env.VERCEL_OIDC_TOKEN;
  if(input.reason==='probation_end'){
   if(typeof input.employeeId!=='string'||!input.employeeId)return reply({error:'اختر الموظف أولًا'},400);
   const record=await fetch(process.env.SUPABASE_URL+'/functions/v1/maskan-hr/erp?module=probation_letter&employee='+encodeURIComponent(input.employeeId),{headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY!},cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(!record.ok)return reply({error:'تعذرت قراءة سجل الموظف ضمن صلاحياتك'},record.status);
   const employee=await record.json();
   if(!employee.name||!/^\d{4}-\d{2}-\d{2}$/.test(employee.probation_end||''))return reply({error:'أكمل اسم الموظف وتاريخ انتهاء فترة التجربة في سجل الموظف ثم أعد اختيار السبب.'},422);
   const day=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';
   const decision={decisionDate:day(input.decisionDate),startDate:day(input.startDate)};
   const financial=String(input.salaryInstruction||'').trim().slice(0,5000)||financialReview;
   const fallback=probationLetter(employee,decision,'يرجى التنسيق مع مديركم المباشر لتسليم الأعمال والعهد المسندة إليكم إن وجدت. ونشكر لكم جهودكم.',financial);
   const local=()=>reply({text:fallback,financial,notice:'تم ملء الخطاب من سجل الموظف بالقالب المعتمد لتعذّر الصياغة الآلية.'});
   if(!key)return local();
   try{
    const model=await fetch('https://ai-gateway.vercel.sh/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(14000),body:JSON.stringify({model:process.env.HR_DRAFT_MODEL||'google/gemini-2.5-flash-lite',store:false,max_output_tokens:650,input:[{role:'system',content:'اكتب خطاب إيقاف عربي رسمي موجز وفق التعليمات. أعد فقرتين إحداهما توجّه الموظف للتنسيق مع مديره لتسليم الأعمال والعهد إن وجدت، والثانية خاتمة شكر. الاسم والتواريخ والبيانات المالية ستضاف آلياً. لا تضف أسماء أو تواريخ أو أحكاماً قانونية أو مالية أو إنهاء خدمة.'},{role:'user',content:instructions||'انتهاء فترة التجربة؛ يرجى صياغة بند التسليم والخاتمة.'}]})});
    if(!model.ok)return local();
    const generated=await model.json();
    const body=String(generated.output_text||generated.output?.flatMap((o:any)=>(o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text)).join(' ')||'').trim();
    if(!body||body.length>1600||!/[ء-ي]/.test(body)||/[0-9٠-٩]/.test(body))return local();
    return reply({text:probationLetter(employee,decision,body,financial),financial});
   }catch{return local()}
  }
  if(!key)return reply({error:'خدمة الصياغة غير مهيأة'},503);

  const response=await fetch('https://ai-gateway.vercel.sh/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(18000),body:JSON.stringify({
   model:process.env.HR_DRAFT_MODEL||'google/gemini-2.5-flash-lite',store:false,max_output_tokens:instructions?850:240,
   input:[{role:'system',content:instructions?'اكتب متن خطاب إيقاف رسمي موجّه إلى الموظف في فقرات عربية قصيرة وفق التعليمات والسبب المرفقين. استخدم فقط الوقائع المقدمة. لا تخترع أسماء أو تواريخ أو سنداً نظامياً أو مستحقات أو عقوبات. لا تضف ترويسة أو تحية أو توقيعاً لأن النموذج يضيفها. أعد نص الخطاب فقط.':'أعد صياغة السبب المحدد في جملة إدارية عربية موجزة ومحايدة لحقل سبب الإيقاف. التزم حصراً بالوقائع الواردة. لا تقرر إيقاف الموظف ولا تضف اتهاماً أو مادة نظامية أو مرجعاً أو تاريخاً أو حكماً على الأجر أو الاستحقاق. أعد الجملة وحدها.'},{role:'user',content:[selected?.draft,instructions].filter(Boolean).join('\n')}]
  })});
  if(!response.ok)return reply({error:'تعذّر اتصال خدمة الصياغة'},502);
  const result=await response.json();
  const text=(result.output_text||result.output?.flatMap((o:any)=>(o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text)).join(' ')||'').trim();
  if(!text||text.length>(instructions?4000:550)||!/[ء-ي]/.test(text))return reply({error:'تعذّر إعداد صياغة مناسبة'},502);
  return reply({text});
 }catch{return reply({error:'خدمة الصياغة غير متاحة حاليًا'},503)}
}
