import {cookies} from 'next/headers';
import {generationInput, validDraft,gatewayDraftCredential} from '../../../lib/hr-draft.mjs';

export const runtime = 'nodejs';
export const maxDuration = 45;
const reply = (body:object, status=200) => Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const requests = new Map<string,{start:number,count:number}>();
function withinLimit(id:string) {
  const now=Date.now();
  for (const [actor,entry] of requests) if (now-entry.start>=60000) requests.delete(actor);
  const entry=requests.get(id) || {start:now,count:0};
  if (entry.count>=12) return false;
  entry.count++;
  requests.set(id,entry);
  return true;
}
export async function POST(request:Request) {
  if (request.headers.get('origin')!==new URL(request.url).origin) return reply({error:'مصدر الطلب غير مسموح'},403);
  const token=(await cookies()).get('hr_access')?.value;
  if (!token) return reply({error:'سجّل الدخول لاستخدام المساعد'},401);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({error:'صيغة طلب غير مدعومة'},415);
  if (Number(request.headers.get('content-length'))>48000) return reply({error:'النص أطول من المسموح'},413);
  const input=await request.json().catch(()=>null);
  if (!validDraft(input)) return reply({error:'أدخل الوقائع الأساسية واختصر تعليماتك إلى ١٥٠٠ حرف.'},400);
  try {
    const auth=await fetch(process.env.SUPABASE_URL+'/functions/v1/maskan-hr/erp?module=drafting_access',{headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY!},cache:'no-store',signal:AbortSignal.timeout(6500)});
    if (!auth.ok) return reply({error:auth.status===401?'انتهت جلسة الدخول':'تعذّر التحقق من حساب المنصة'},[401,403].includes(auth.status)?auth.status:503);
    const {actor}=await auth.json();
    if (typeof actor!=='string'||!actor) return reply({error:'تعذّر التحقق من حساب المنصة'},403);
    if (!withinLimit(actor)) return reply({error:'أعد المحاولة بعد دقيقة.'},429);
    const key=gatewayDraftCredential(request.headers,process.env);
    if (!key) return reply({error:'اتصال مساعد الصياغة غير مهيأ في المنصة.'},503);
    const response=await fetch('https://ai-gateway.vercel.sh/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),body:JSON.stringify({model:process.env.HR_DRAFT_MODEL||'google/gemini-2.5-flash-lite',store:false,max_output_tokens:1200,input:generationInput(input)})});
    if (!response.ok) {
      const error=[401,403].includes(response.status)?'تعذّرت مصادقة خدمة الصياغة. تحقق إدارة المنصة من إعدادات الاتصال، أو استخدم القالب المحلي.':response.status===402?'تعذّرت الصياغة لعدم توفر رصيد خدمة الذكاء الاصطناعي.':response.status===429?'خدمة الصياغة مشغولة. أعد المحاولة بعد قليل.':'تعذّر الاتصال بخدمة الصياغة. يمكنك متابعة الكتابة يدويًا.';
      return reply({error},response.status===429?429:503);
    }
    const result=await response.json();
    const parts=result.output?.flatMap((item:any)=>(item.content||[]).filter((part:any)=>part.type==='output_text').map((part:any)=>part.text));
    const text=String(result.output_text||parts?.join('\n')||'').trim();
    if (result.status==='incomplete'||text.length>5000||!/[ء-ي]/.test(text)) return reply({error:'تعذّر إعداد مسودة مكتملة. أعد المحاولة.'},502);
    return reply({text});
  } catch {return reply({error:'انقطع الاتصال بمساعد الصياغة. أعد المحاولة أو تابع الكتابة يدويًا.'},503)}
}
