import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
const normalize=source.match(/^const payrollSearchNormalize=(.*);$/m)?.[1];
const matches=source.match(/^ const renameMatches=(.*);$/m)?.[1];
assert.ok(normalize&&matches);
const projectMatches=new Function('unifiedProjectCode','const payrollSearchNormalize='+normalize+';return '+matches)(p=>p.data?.code);
const sample={data:{name:'مشروع فلل الياسمين – سباكة وكهرباء',code:'1079'},company:'رياح الإعمار',code:'1079'};
test('rename project search finds part of a project name, Arabic spelling variants and either digit form',()=>{
 for(const query of ['','الياسمين','فلل كهرباء','الياسمين 1079','١٠٧٩','رياح الاعمار'])assert.ok(projectMatches(sample,query),query);
 assert.equal(projectMatches(sample,'النرجس'),false);
 assert.equal(projectMatches(sample,'١٠٨٠'),false);
});
test('rename modal searches the eligible company-scoped register independently of the outer table filter and clears a mismatched selection',()=>{
 assert.match(source,/const projects=rows\.filter\(r=>r\.module==='projects'&&!r\.data\?\._deleted&&!r\.data\?\._archived&&\(!company\|\|r\.company===company\)\)/);
 assert.match(source,/const renameChoices=projects\.filter\(p=>p\.status==='draft'\)/);
 assert.match(source,/const filteredRenameChoices=renameChoices\.filter\(p=>renameMatches\(p,renameQuery\)\)/);
 assert.match(source,/if\(renameTarget&&!renameMatches\(renameTarget,term\)\)\{setRenameTarget\(null\);setRenameName\(''\);setRenameError\(''\);\}/);
 assert.match(source,/setRenameQuery\(''\);setRenameTarget\(target\)/);
 assert.match(source,/filteredRenameChoices\.find\(p=>p\.id===id\)/);
 assert.ok(source.includes('البحث عن مشروع لتعديل اسمه'));
 assert.ok(source.includes('لا توجد مشاريع مطابقة'));
});
