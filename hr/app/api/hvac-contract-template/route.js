import {cookies} from 'next/headers';
import {HVAC_COMPANY} from '../../../lib/hvac-contract.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const privateHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'};
const reply=(message,status)=>Response.json({error:message},{status,headers:privateHeaders});
export async function GET(req){
 try{
  const token=(await cookies()).get('hr_access')?.value;
  if(!token)return reply('يرجى تسجيل الدخول',401);
  if(new URL(req.url).searchParams.get('company')!==HVAC_COMPANY)return reply('اختر شركة المعايير العصرية',403);
  const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_hvac_contract_templates');
  url.searchParams.set('template_key','eq.hvac-ar-v1');url.searchParams.set('company','eq.'+HVAC_COMPANY);url.searchParams.set('select','payload');
  const response=await fetch(url,{cache:'no-store',headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY}});
  if(!response.ok)return reply(response.status===401?'انتهت جلسة الدخول':'تعذر تحميل النموذج المحمي',response.status===401?401:503);
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length!==1||typeof rows[0].payload!=='string')return reply('النموذج غير متاح ضمن صلاحيات حسابك',403);
  return new Response(Buffer.from(rows[0].payload,'base64'),{headers:{...privateHeaders,'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}});
 }catch{return reply('تعذر الاتصال بقالب العقد',503);}
}
