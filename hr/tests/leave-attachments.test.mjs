import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attachmentUrl,canPreviewAttachment,loadLeaveAttachments,loadAttachmentPreview,uploadLeaveAttachment,validateLeaveUpload,LEAVE_ATTACHMENT_MAX} from '../lib/leave-attachments.mjs';
test('leave attachment list uses record ID and supports empty lists',async()=>{
 const calls=[];const signal=new AbortController().signal;
 const files=await loadLeaveAttachments('leave/1',signal,async(url,opts)=>{calls.push([url,opts]);return Response.json({files:[]})});
 assert.deepEqual(files,[]);assert.equal(calls[0][0],'/api/files?record=leave%2F1');assert.equal(calls[0][1].cache,'no-store');assert.equal(calls[0][1].signal,signal);
});
test('attachment list respects permission errors and filters malformed records',async()=>{
 await assert.rejects(loadLeaveAttachments('leave1',undefined,async()=>Response.json({error:'403'},{status:403})),/صلاحية/);
 const files=await loadLeaveAttachments('leave1',undefined,async()=>Response.json({files:[{id:'a',name:'medical.pdf',mime:'application/pdf'},{id:'b',name:'other.docx'},null,{name:'bad'}]}));
 assert.deepEqual(files.map(f=>f.id),['a','b']);assert.equal(attachmentUrl('a/b?x=1'),'/api/files?id=a%2Fb%3Fx%3D1');
});
test('preview supports genuine PDF and image signatures and rejects HTML or empty data',async()=>{
 const pdf={id:'f',name:'medical.pdf',mime:'application/pdf'};let requested='';
 const blob=await loadAttachmentPreview(pdf,undefined,async url=>{requested=url;return new Response(new Blob(['%PDF-1.7'],{type:'application/pdf'}))});
 assert.equal(requested,'/api/files?id=f');assert.equal(blob.type,'application/pdf');
 const png={id:'p',mime:'image/png'};
 assert.equal((await loadAttachmentPreview(png,undefined,async()=>new Response(new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])],{type:'image/png'})))).type,'image/png');
 assert.equal(canPreviewAttachment({mime:'text/html'}),false);
 await assert.rejects(loadAttachmentPreview(pdf,undefined,async()=>new Response(new Blob(['<html>'],{type:'application/pdf'}))),/صيغة/);
 await assert.rejects(loadAttachmentPreview(pdf,undefined,async()=>new Response(new Blob(['%PDF-1.7'],{type:'text/html'}))),/معاينة/);
 await assert.rejects(loadAttachmentPreview({mime:'text/html'},undefined,async()=>{throw Error('must not fetch')}),/تنزيل/);
 await assert.rejects(loadAttachmentPreview(pdf,undefined,async()=>new Response(new Blob([],{type:'application/pdf'}))),/معاينة/);
});
test('leave register exposes an independent scoped dialog and direct download',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const dialog=readFileSync(new URL('../app/leave-attachments.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 assert.ok(ui.includes("module==='leave'&&permittedRead(user||{},'leave')&&<button"));
 assert.ok(ui.includes('setLeaveAttachmentRow(row)'));assert.ok(ui.includes('عرض المرفقات'));assert.ok(ui.includes('key={leaveAttachmentRow.id}'));
 assert.ok(dialog.includes('download={file.name}'));assert.ok(dialog.includes('URL.revokeObjectURL(url)'));assert.ok(dialog.includes('controller.abort()'));assert.ok(dialog.includes('loadLeaveAttachments(row.id'));
 assert.ok(backend.includes('await recordAccess(u,f.record_id)'));assert.ok(backend.includes('await recordAccess(u,record)'));assert.ok(!dialog.includes("method:'POST'"));
});

test('amendment attachments upload to the exact existing leave, without approval or amendment requests',async()=>{
 const medical=new File(['%PDF-1.7'],'medical.pdf',{type:'application/pdf'});
 let calls=0;
 const result=await uploadLeaveAttachment('leave-123',medical,true,async(url,options)=>{
  calls++;assert.equal(url,'/api/files');assert.equal(options.method,'POST');assert.equal(options.body.get('record'),'leave-123');
  assert.equal(options.body.get('file').name,'medical.pdf');assert.equal(await options.body.get('file').text(),'%PDF-1.7');
  assert.equal(options.body.has('action'),false);return Response.json({ok:true,id:'f1'});
 });
 assert.equal(result.id,'f1');assert.equal(calls,1);
 const word=new File(['document'],'note.docx',{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 assert.equal(validateLeaveUpload(word,false),word);
 await assert.rejects(uploadLeaveAttachment('leave-123',word,true,async()=>{throw Error('must not submit')}),/المستند الطبي/);
 assert.throws(()=>validateLeaveUpload({name:'big.pdf',size:LEAVE_ATTACHMENT_MAX+1,type:'application/pdf'},true),/4 ميجابايت/);
 await assert.rejects(uploadLeaveAttachment('leave-123',medical,true,async()=>Response.json({error:'403'},{status:403})),/صلاحية/);
 await assert.rejects(uploadLeaveAttachment('leave-123',medical,true,async()=>Response.json({ok:false})),/تأكيد حفظ/);
});
test('all leave amendment types expose an upload panel with medical-only verification and block saving while files are being sent',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const panel=readFileSync(new URL('../app/leave-amendment-attachments.tsx',import.meta.url),'utf8');
 const w=ui.slice(ui.indexOf('{edit?.amendingApprovedLeave&&'),ui.indexOf('{edit?.amendingSuspension&&'));
 assert.ok(w.includes("<LeaveAmendmentAttachments key={edit.id} record={edit.id} medicalOnly={edit.data.leave_type==='sick'}"));
 assert.ok(w.includes("readOnly={saving||!requestFilesAccess({...edit,module:'leave'}).upload}"));
 assert.ok(w.includes("{edit.data.leave_type==='sick'&&<label>"));
 assert.ok(w.includes('disabled={saving||edit.medicalUploadBusy}'));
 assert.ok(panel.includes('type="file" multiple'));
 assert.ok(panel.includes('uploadLeaveAttachment(record,file,medicalOnly)'));
 assert.ok(panel.includes('download={file.name}'));
 assert.ok(panel.includes('onBusy(true)')&&panel.includes('onBusy(false)'));
});

import {requestAttachmentAccess,requestAttachmentModules} from '../lib/request-attachment-policy.mjs';
import {employeeRequestModules} from '../lib/request-company-scope.mjs';
import {permittedRead,permission,visible} from '../backend/modules.mjs';
const attachmentRow=(module='leave',company='مسكن الكيان')=>({id:'r1',module,company,status:'draft',data:{employee_id:'e1'}});
const allowedAttachment=(user,row,scopeAllowed=true)=>requestAttachmentAccess(user,row,{permittedRead,permission,scopeAllowed});
test('attachment policy covers every employee request without granting payroll/employee record access',()=>{
 assert.deepEqual(requestAttachmentModules,employeeRequestModules);
 for(const module of requestAttachmentModules){
  const row=attachmentRow(module);
  for(const role of ['admin','hr','finance','project_manager','projects_director','administrative_manager','administrative_assistant','procurement']){
   const u={role,is_active:true,companies:'*',permissions:{[module+':view']:true,'salary_data:view':false}};
   assert.deepEqual(allowedAttachment(u,row),{read:true,upload:true},role+' '+module);
   assert.deepEqual(allowedAttachment(u,row,false),{read:false,upload:false});
  }
  assert.deepEqual(allowedAttachment({role:'employee',permissions:{[module+':view']:true}},row),{read:true,upload:false});
 }
 for(const module of ['payroll','payroll_batches','employees','projects','company_profiles'])assert.deepEqual(allowedAttachment({role:'admin'},attachmentRow(module)),{read:false,upload:false});
});
test('attachment permissions deny inactive accounts, deleted/archived requests, explicit denial, and out-of-company scope',()=>{
 const row=attachmentRow();
 const hr={role:'hr',companies:JSON.stringify(['مسكن الكيان']),projects:'*',permissions:{'salary_data:view':false}};
 assert.deepEqual(allowedAttachment(hr,row,visible(hr,row,[row])),{read:true,upload:true});
 const external=attachmentRow('leave','شركة البلد المتحدة');
 assert.deepEqual(allowedAttachment(hr,external,visible(hr,external,[external])),{read:false,upload:false});
 assert.deepEqual(allowedAttachment({...hr,is_active:false},row),{read:false,upload:false});
 assert.deepEqual(allowedAttachment(hr,{...row,data:{_deleted:true}}),{read:false,upload:false});
 assert.deepEqual(allowedAttachment(hr,{...row,data:{_archived:true}}),{read:false,upload:false});
 assert.deepEqual(allowedAttachment({...hr,permissions:{'leave:view':false}},row),{read:false,upload:false});
 assert.deepEqual(allowedAttachment({...hr,permissions:{'leave:attachment_view':false}},row),{read:false,upload:false});
 assert.deepEqual(allowedAttachment({...hr,permissions:{'leave:attachment_upload':false}},row),{read:true,upload:false});
});
test('all request registers and pending inbox can open scoped attachment uploads; server enforces access before storage',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 const dialog=readFileSync(new URL('../app/leave-attachments.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("module!=='leave'&&requestFilesAccess(row).read"));
 assert.ok(ui.includes("requestFilesAccess(r).read&&<button"));
 assert.ok(ui.includes("canUpload={requestFilesAccess(leaveAttachmentRow).upload}"));
 assert.ok(dialog.includes('canUpload&&<LeaveAmendmentAttachments'));
 assert.ok(backend.includes('scopeAllowed:visible(u,row,rows)'));
 assert.ok(backend.includes('scopeAllowed:true}).upload'));
 assert.ok(backend.indexOf('scopeAllowed:true}).upload')<backend.lastIndexOf('env.BUCKET!.put(key,bytes'));
});
