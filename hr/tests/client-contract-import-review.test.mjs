import test from 'node:test';import assert from 'node:assert/strict';
import {scopeImportedContract,groupImportedContracts,contractImportColumns} from '../lib/client-contract-import-review.mjs';
const row={source_file_id:'file',source_version:1,source_row:2,company:'A',project_name:'P',project_record_ids:['p1','p2'],source_values:{a:null}};
const admin={role:'admin',companies:'*',projects:'*'};
test('retains source and all columns without fabricating values',()=>{assert.equal(contractImportColumns.length,46);assert.deepEqual(scopeImportedContract(admin,row),row);assert.equal(scopeImportedContract(admin,row).source_values.a,null)});
test('restrict company scope and inactive accounts',()=>{assert.equal(scopeImportedContract({...admin,companies:'["B"]'},row),null);assert.equal(scopeImportedContract({...admin,is_active:false},row),null);assert.equal(scopeImportedContract({...admin,companies:null},row),null)});
test('restrict project identifiers, including shared centers',()=>{assert.deepEqual(scopeImportedContract({...admin,projects:'["p2"]'},row).project_record_ids,['p2']);assert.equal(scopeImportedContract({...admin,projects:'["else"]'},row),null)});
test('manager must match existing manager project authorization',()=>{const u={...admin,role:'project_manager'};assert.equal(scopeImportedContract(u,row),null);assert.deepEqual(scopeImportedContract(u,row,c=>c.project_record_id==='p2').project_record_ids,['p2'])});
test('same project and alias are not duplicated; conflicting contract records remain inspectable',()=>{const groups=groupImportedContracts([row,{...row,source_row:3,project_record_ids:['p2','p1']},{...row,source_row:4,alias_of_row:2}]);assert.equal(groups.length,1);assert.equal(groups[0].entries.length,2);assert.equal(groups[0].entries[0].aliases[0].source_row,4)});
test('same name from different assigned companies or projects not incorrectly merged',()=>{assert.equal(groupImportedContracts([row,{...row,source_row:5,company:'B'},{...row,source_row:6,project_record_ids:['p3']}]).length,3)});

import {unifiedContractValues,unifiedContractRows} from '../lib/unified-contract-register.mjs';
import {projectMetrics} from '../lib/contract-project-metrics.mjs';
test('reviewed project profit and financial totals use the same inputs and formulas as the ledger',()=>{
 const draft={base_ex_vat:'15000000',vat_rate:'15',opening_received:'15815315.4',project_progress_percent:'90',actual_project_cost:'14403734',maintenance_percent:'0.005',unit_count:'11'};
 const source={...row,id:'r1',review_revision:7,review_status:'pending',review_data:draft,source_values:{[contractImportColumns[25]]:15000000,[contractImportColumns[24]]:0}};
 const v=unifiedContractValues(source);
 const b={ex:15000000,all:17250000,paid:15815315.4,vat:2250000,remaining:1434684.60};
 const ledger=projectMetrics(draft,b);
 for(const k of ['profit','profitPercent','maintenance','earned','due','unitCost'])assert.equal(v[k],ledger[k],k);
 assert.equal(v.profit,595545.81);assert.equal(v.amount_remaining,1434684.60);assert.equal(v.due,-290315.40);assert.equal(v.profitPercent,4.13);
 const unknown=unifiedContractValues({...source,review_data:{...draft,actual_project_cost:''}});assert.equal(unknown.profit,null);assert.equal(unknown.profitPercent,null);
 const noVat=unifiedContractValues({...source,review_data:{...draft,vat_rate:''}});assert.equal(noVat.total_inc_vat,null);assert.equal(noVat.earned,null);assert.equal(noVat.due,null);
});
test('two linked import sources produce exactly one financial row',()=>{
 const c={id:'c1',company:'A',project_name:'P',customer:'X',project_record_id:'p1',contract_status:'active',contract_no:'MK-1',vat_rate:.15};
 const imported=[{...row,id:'r1',review_status:'approved',approved_contract_id:'c1'},{...row,id:'r2',source_row:3,review_status:'linked',approved_contract_id:'c1'}];
 const rows=unifiedContractRows(imported,[c]);assert.equal(rows.length,1);assert.equal(rows[0]._sources.length,2);
});
