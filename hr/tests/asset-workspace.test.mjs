import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assetWorkspaceTitle,assetWorkspaceTabs,isAssetWorkspaceModule} from '../lib/asset-workspace.mjs';
import {permittedRead,permittedWrite} from '../lib/modules.mjs';
const keys=allowed=>assetWorkspaceTabs(allowed).map(t=>t.key);
const roles=['admin','hr','finance','administrative_manager','project_manager','employee','procurement'];
for(const role of roles)test('asset workspace respects '+role+' existing grants',()=>{
 const actor={role,companies:'*',projects:'*'};
 const allowed=['vehicles','office_rents'].filter(k=>permittedRead(actor,k));
 assert.deepEqual(keys(allowed),allowed);
});
test('individual view denial hides only that tab',()=>{
 const actor={role:'finance',companies:'*',permissions:JSON.stringify({'vehicles:view':false})};
 assert.deepEqual(keys(['vehicles','office_rents'].filter(k=>permittedRead(actor,k))),['office_rents']);
 assert.equal(permittedWrite(actor,'vehicles'),false);
});
test('sidebar shares single name and both registers keep their own module keys',()=>{
 assert.equal(assetWorkspaceTitle,'إدارة الأصول والخدمات الإدارية');
 assert.equal(isAssetWorkspaceModule('vehicles'),true);assert.equal(isAssetWorkspaceModule('office_rents'),true);assert.equal(isAssetWorkspaceModule('employees'),false);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/key:'asset_workspace',label:assetWorkspaceTitle/);
 assert.match(ui,/!isAssetWorkspaceModule\(k\)/);
 assert.match(ui,/assetTabs\.map\(tab=>/);
 assert.match(ui,/if\(!assetTabs\.some\(tab=>tab\.key===key\)\)return/);
 assert.match(ui,/isAssetWorkspaceModule\(r\.module\)&&allowed\.includes\(r\.module\)/);
});
