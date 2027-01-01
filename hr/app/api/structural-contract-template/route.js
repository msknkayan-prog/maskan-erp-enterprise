import {cookies} from 'next/headers';
import {STRUCTURAL_COMPANY} from '../../../lib/structural-contract.mjs';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'};
const reply=(error,status)=>Response.json({error},{status,headers});
export async function GET(req){
 try{
  const token=(await cookies()).get('hr_access')?.value;
  if(!token)return reply('يرجى تسجيل الدخول',401);
  if(new URL(req.url).searchParams.get('company')!==STRUCTURAL_COMPANY)return reply('اختر شركة مسكن الكيان',403);
  const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_structural_contract_templates');
  url.searchParams.set('template_key','eq.structural-labor-ar-v1');url.searchParams.set('company','eq.'+STRUCTURAL_COMPANY);url.searchParams.set('select','payload');
  const r=await fetch(url,{cache:'no-store',headers:{Authorization:'Bearer '+token,apikey:process.env.SUPABASE_PUBLISHABLE_KEY}});
  if(!r.ok)return reply(r.status===401?'انتهت جلسة الدخول':'تعذر تحميل النموذج المحمي',r.status===401?401:503);
  const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1||typeof rows[0].payload!=='string')return reply('النموذج غير متاح ضمن صلاحيات حسابك',403);
  return new Response(Buffer.from(rows[0].payload,'base64'),{headers:{...headers,'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}});
 }catch{return reply('تعذر الاتصال بقالب العقد',503);}
}
