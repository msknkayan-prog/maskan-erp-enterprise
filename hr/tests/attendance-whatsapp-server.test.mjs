import test from 'node:test';
import assert from 'node:assert/strict';
import {whatsappPublicStatus,sendWhatsAppConnectionTest} from '../lib/attendance-whatsapp-server.mjs';
const env={MASKAN_ATTENDANCE_WA_SENDER:'966500000001',MASKAN_ATTENDANCE_WA_RECIPIENT:'966500000002',MASKAN_ATTENDANCE_WA_PHONE_ID:'123456789',MASKAN_ATTENDANCE_WA_TOKEN:'fictional-test-token',MASKAN_ATTENDANCE_WA_API_VERSION:'v27.0',MASKAN_ATTENDANCE_WA_TEST_TEMPLATE:'maskan_attendance_test',MASKAN_ATTENDANCE_WA_TEST_LANGUAGE:'ar',MASKAN_ATTENDANCE_WA_ENABLE_TEST:'1'};
test('status only exposes masked numbers and boolean flags, not secrets',()=>{
 const status=whatsappPublicStatus(env);assert.equal(status.configurationComplete,true);assert.equal(status.liveDeliveryEnabled,false);assert.equal(status.recipientMasked,'•••••••0002');
 const json=JSON.stringify(status);for(const key of ['966500000001','966500000002','fictional-test-token','123456789'])assert.ok(!json.includes(key));
});
test('number configuration alone never enables test or live delivery',()=>{
 const status=whatsappPublicStatus({MASKAN_ATTENDANCE_WA_SENDER:env.MASKAN_ATTENDANCE_WA_SENDER,MASKAN_ATTENDANCE_WA_RECIPIENT:env.MASKAN_ATTENDANCE_WA_RECIPIENT});assert.equal(status.numbersConfigured,true);assert.equal(status.configurationComplete,false);assert.equal(status.testEnabled,false);
});
test('fails closed if not explicitly authorized, configured or enabled',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error()};
 for(const input of [{env},{env:{...env,MASKAN_ATTENDANCE_WA_ENABLE_TEST:'0'},authorized:true},{env:{...env,MASKAN_ATTENDANCE_WA_TOKEN:''},authorized:true},{env:{...env,MASKAN_ATTENDANCE_WA_SENDER:env.MASKAN_ATTENDANCE_WA_RECIPIENT},authorized:true},{env:{...env,MASKAN_ATTENDANCE_WA_API_VERSION:'../invalid'},authorized:true}])assert.deepEqual(await sendWhatsAppConnectionTest({...input,fetcher}),{status:'blocked'});
 assert.equal(calls,0);
});
test('fixed official endpoint, template and recipient; acceptance is not delivery',async()=>{
 const response=await sendWhatsAppConnectionTest({env,authorized:true,fetcher:async(url,options)=>{assert.equal(url,'https://graph.facebook.com/v27.0/123456789/messages');assert.equal(options.headers.Authorization,'Bearer fictional-test-token');assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),{messaging_product:'whatsapp',to:'966500000002',type:'template',template:{name:'maskan_attendance_test',language:{code:'ar'}}});return Response.json({messages:[{id:'mock-id'}]});}});
 assert.deepEqual(response,{status:'accepted',providerMessageId:'mock-id'});
});
test('network uncertainty is never retried or reported as sent; provider rejection stays rejected',async()=>{
 let n=0;const v=await sendWhatsAppConnectionTest({env,authorized:true,fetcher:async()=>{n++;throw Error('timeout')}});
 assert.equal(n,1);assert.deepEqual(v,{status:'unconfirmed'});
 assert.deepEqual(await sendWhatsAppConnectionTest({env,authorized:true,fetcher:async()=>new Response('',{status:400})}),{status:'rejected',httpStatus:400});
});
