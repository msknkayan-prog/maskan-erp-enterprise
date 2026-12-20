import test from 'node:test';
import assert from 'node:assert/strict';
import {payrollCompanyScopeAllows} from '../backend/modules.mjs';

const co='المعايير العصرية',alias='شركة المعايير العصرية لأعمال التكييف',other='مسكن الكيان';
const user={role:'project_manager',companies:JSON.stringify([alias])};
const cases=[
 ['alias to canonical',user,co,true],
 ['canonical to alias',{...user,companies:JSON.stringify([co])},alias,true],
 ['unrelated',user,other,false],
 ['empty array',{...user,companies:'[]'},co,false],
 ['malformed JSON',{...user,companies:'invalid'},co,false],
 ['JSON scalar',{...user,companies:JSON.stringify(alias)},co,false],
 ['mixed array',{...user,companies:JSON.stringify([co,1])},co,false],
 ['explicit wildcard',{...user,companies:'*'},co,true],
 ['admin explicit role',{...user,role:'admin',companies:'[]'},co,true],
 ['missing scope',{role:'project_manager'},co,false],
 ['null scope',{...user,companies:null},co,false],
 ['empty scope',{...user,companies:''},co,false],
 ['false scope',{...user,companies:false},co,false],
 ['zero scope',{...user,companies:0},co,false],
 ['whitespace scope',{...user,companies:'  '},co,false],
 ['finance missing scope',{role:'finance'},co,false],
 ['HR missing scope',{role:'hr'},co,false],
 ['director missing scope',{role:'projects_director'},co,false],
 ['admin missing scope',{role:'admin'},co,true],
 ['missing user',null,co,false],
 ['empty target',{...user,companies:'*'},'',false],
 ['blank target',{role:'admin'},'   ',false],
 ['null target',user,null,false],
 ['invalid target type',{role:'admin'},1,false]
];
for(const [name,actor,company,expected] of cases){
 test('payroll company scope: '+name,()=>assert.equal(payrollCompanyScopeAllows(actor,company),expected));
}
