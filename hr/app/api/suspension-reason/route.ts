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
  if(!key)return reply({error:'خدمة الصياغة غير مهيأة'},503);

  const response=await fetch('https://ai-gateway.vercel.sh/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(18000),body:JSON.stringify({
   model:process.env.CONTRACT_AI_MODEL||'google/gemini-3-flash',store:false,max_output_tokens:instructions?850:240,
   input:[{role:'system',content:instructions?'اكتب متن خطاب إيقاف رسمي موجّه إلى الموظف في فقرات عربية قصيرة وفق التعليمات والسبب المرفقين. استخدم فقط الوقائع المقدمة. لا تخترع أسماء أو تواريخ أو سنداً نظامياً أو مستحقات أو عقوبات. لا تضف ترويسة أو تحية أو توقيعاً لأن النموذج يضيفها. أعد نص الخطاب فقط.':'أعد صياغة السبب المحدد في جملة إدارية عربية موجزة ومحايدة لحقل سبب الإيقاف. التزم حصراً بالوقائع الواردة. لا تقرر إيقاف الموظف ولا تضف اتهاماً أو مادة نظامية أو مرجعاً أو تاريخاً أو حكماً على الأجر أو الاستحقاق. أعد الجملة وحدها.'},{role:'user',content:[selected?.draft,instructions].filter(Boolean).join('\n')}]
  })});
  if(!response.ok)return reply({error:'تعذّر اتصال خدمة الصياغة'},502);
  const result=await response.json();
  const text=(result.output_text||result.output?.flatMap((o:any)=>(o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text)).join(' ')||'').trim();
  if(!text||text.length>(instructions?4000:550)||!/[ء-ي]/.test(text))return reply({error:'تعذّر إعداد صياغة مناسبة'},502);
  return reply({text});
 }catch{return reply({error:'خدمة الصياغة غير متاحة حاليًا'},503)}
}
