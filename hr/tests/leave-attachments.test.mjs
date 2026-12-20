import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attachmentUrl,canPreviewAttachment,loadLeaveAttachments,loadAttachmentPreview} from '../lib/leave-attachments.mjs';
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
test('leave register exposes an independent read-only dialog and direct download',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const dialog=readFileSync(new URL('../app/leave-attachments.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/files.ts',import.meta.url),'utf8');
 assert.ok(ui.includes("module==='leave'&&permittedRead(user||{},'leave')&&<button"));
 assert.ok(ui.includes('setLeaveAttachmentRow(row)'));assert.ok(ui.includes('عرض المرفقات'));assert.ok(ui.includes('key={leaveAttachmentRow.id}'));
 assert.ok(dialog.includes('download={file.name}'));assert.ok(dialog.includes('URL.revokeObjectURL(url)'));assert.ok(dialog.includes('controller.abort()'));assert.ok(dialog.includes('loadLeaveAttachments(row.id'));
 assert.ok(backend.includes('await recordAccess(u,f.record_id)'));assert.ok(backend.includes('await recordAccess(u,record)'));assert.ok(!dialog.includes("method:'POST'"));
});
