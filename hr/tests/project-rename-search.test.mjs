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
 assert.match(source,/const filteredRenameChoices=useMemo\(\(\)=>renameChoices\.filter\(p=>renameMatches\(p,renameQuery\)\),\[renameChoices,renameQuery\]\)/);
 assert.match(source,/if\(renameTarget&&!renameMatches\(renameTarget,term\)\)\{setRenameTarget\(null\);setRenameName\(''\);setRenameError\(''\);\}/);
 assert.match(source,/setRenameQuery\(''\);setRenameTarget\(target\)/);
 assert.match(source,/filteredRenameChoices\.find\(p=>p\.id===id\)/);
 assert.ok(source.includes('البحث عن مشروع لتعديل اسمه'));
 assert.ok(source.includes('لا توجد مشاريع مطابقة'));
});

test('opening and typing in the rename editor do not recreate the project table or recalculate unrelated row data',()=>{
 const table=source.match(/^ const projectRowsTable=useMemo\(\(\)=>\(.*\),\[(.*)\]\);$/m);
 assert.ok(table,'register table is memoized');
 assert.doesNotMatch(table[1],/renameOpen|renameTarget|renameName|renameQuery|renameError/);
 for(const key of ['shown','rows','members','staffByProject','selected','busy','costMap','totals'])assert.ok(table[1].split(',').includes(key),key);
 assert.match(source,/\{projectRowsTable\}/);
 assert.match(source,/expanded&&managerProjectStaff\(staff,project\)/);
 assert.match(source,/const staffByProject=useMemo/);
 assert.match(source,/const totals=useMemo/);
});
