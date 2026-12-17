import test from 'node:test';
import assert from 'node:assert/strict';
import {allocationRequiredCompanies} from '../lib/employee-project-company.mjs';
import {readFileSync} from 'node:fs';
test('protected manager allocation requires only actual company scope and never all shared-company metadata',()=>{
 const project={id:'p',company:'مسكن الكيان',data:{_shared_companies:['المعايير العصرية','سمارت برووف']}};
 const a={company:'شركة البلد المتحدة',data:{working_company:'مسكن الكيان'}};
 const b={company:'مسكن الكيان',data:{working_company:'مؤسسة المعايير العصرية لأعمال التكييف'}};
 assert.deepEqual(allocationRequiredCompanies([project],['p'],[a]),['مسكن الكيان']);
 assert.deepEqual(allocationRequiredCompanies([project],[],[a]),['مسكن الكيان']);
 assert.deepEqual(allocationRequiredCompanies([project],['p'],[]),['مسكن الكيان']);
 assert.deepEqual(allocationRequiredCompanies([project],[],[b]),['المعايير العصرية']);
 assert.deepEqual(allocationRequiredCompanies([project],['p'],[a,b]),['مسكن الكيان','المعايير العصرية']);
 const backend=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(backend,/preserveAdministrativeRole\?allocationRequiredCompanies\(selected,fullProjectIds,selectedStaff\):sharedProjectCompanies/);
 assert.match(backend,/if\(outsideCompanies.length\)throw Error/);
});
