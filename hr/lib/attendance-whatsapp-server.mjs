// Server-only adapter. Never import this module into a client component.
// No network request unless a trusted invocation supplies explicit permission
// and the server environment has been deliberately enabled.
const phone=value=>/^9665\d{8}$/.test(String(value||''))?String(value):'';
const mask=value=>value?'•••••••'+value.slice(-4):null;
const digits=value=>/^\d{5,30}$/.test(String(value||''))?String(value):'';
const template=value=>/^[a-z0-9_]{1,128}$/.test(String(value||''))?String(value):'';
const version=value=>/^v\d{1,3}\.0$/.test(String(value||''))?String(value):'';
const language=value=>/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(String(value||''))?String(value):'';
export function whatsappServerConfig(env={}){
 const c={
  sender:phone(env.MASKAN_ATTENDANCE_WA_SENDER),
  recipient:phone(env.MASKAN_ATTENDANCE_WA_RECIPIENT),
  phoneId:digits(env.MASKAN_ATTENDANCE_WA_PHONE_ID),
  token:typeof env.MASKAN_ATTENDANCE_WA_TOKEN==='string'?env.MASKAN_ATTENDANCE_WA_TOKEN.trim():'',
  version:version(env.MASKAN_ATTENDANCE_WA_API_VERSION),
  testTemplate:template(env.MASKAN_ATTENDANCE_WA_TEST_TEMPLATE),
  testLanguage:language(env.MASKAN_ATTENDANCE_WA_TEST_LANGUAGE),
  enableTest:env.MASKAN_ATTENDANCE_WA_ENABLE_TEST==='1',
 };
 c.ready=Boolean(c.sender&&c.recipient&&c.sender!==c.recipient&&c.phoneId&&c.token&&c.version&&c.testTemplate&&c.testLanguage);
 return c;
}
export function whatsappPublicStatus(env={}){
 const c=whatsappServerConfig(env);
 return {senderMasked:mask(c.sender),recipientMasked:mask(c.recipient),numbersConfigured:Boolean(c.sender&&c.recipient&&c.sender!==c.recipient),providerCredentialsConfigured:Boolean(c.phoneId&&c.token&&c.version),testTemplateConfigured:Boolean(c.testTemplate&&c.testLanguage),configurationComplete:c.ready,testEnabled:c.ready&&c.enableTest,liveDeliveryEnabled:false};
}
// A test message is restricted to a fixed recipient and approved, parameterless
// template. Never accepts destination, content, token, or URL from a client.
// Provider acceptance does not establish delivery. Network ambiguity is not retried.
// The calling service must ensure authorization, rate limits and durable idempotency.
export async function sendWhatsAppConnectionTest({env={},authorized=false,fetcher=globalThis.fetch}={}){
 const c=whatsappServerConfig(env);
 if(authorized!==true||!c.ready||!c.enableTest)return {status:'blocked'};
 try{
  const response=await fetcher('https://graph.facebook.com/'+c.version+'/'+c.phoneId+'/messages',{
   method:'POST',headers:{Authorization:'Bearer '+c.token,'Content-Type':'application/json'},
   body:JSON.stringify({messaging_product:'whatsapp',to:c.recipient,type:'template',template:{name:c.testTemplate,language:{code:c.testLanguage}}}),
   redirect:'error',signal:AbortSignal.timeout(10000),
  });
  if(!response.ok)return {status:'rejected',httpStatus:response.status};
  const result=await response.json();
  const id=result?.messages?.[0]?.id;
  return typeof id==='string'&&id?{status:'accepted',providerMessageId:id}:{status:'unconfirmed'};
 }catch{return {status:'unconfirmed'};}
}
