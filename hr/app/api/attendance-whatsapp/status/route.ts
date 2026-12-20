import {cookies} from 'next/headers';
import {whatsappPublicStatus} from '../../../../lib/attendance-whatsapp-server.mjs';
export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function GET(){
 // This endpoint is deliberately unavailable on production or other branches.
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='feature/hr-attendance-pilot-20261220'||process.env.NEXT_PUBLIC_MASKAN_ATTENDANCE_PILOT==='0')return json({error:'غير موجود'},404);
 try{
  const access=(await cookies()).get('hr_access')?.value;
  if(!access)return json({error:'يرجى تسجيل الدخول'},401);
  // Existing authenticated HR edge function checks session and exact admin role.
  // The audit endpoint is admin-only; its contents are not returned or processed.
  const endpoint=process.env.SUPABASE_URL+'/functions/v1/maskan-hr/erp?module=audit';
  const upstream=await fetch(endpoint,{headers:{Authorization:'Bearer '+access,apikey:process.env.SUPABASE_PUBLISHABLE_KEY!},cache:'no-store'});
  if(!upstream.ok)return json({error:'غير مصرح أو تعذر التحقق من الجلسة'},upstream.status===401?401:upstream.status===403?403:503);
  await upstream.body?.cancel();
  return json(whatsappPublicStatus(process.env));
 }catch{return json({error:'تعذر التحقق من حالة الربط'},503);}
}
