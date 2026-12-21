import test from 'node:test';
import assert from 'node:assert/strict';
import { allocationRequiredCompanies, allocationEmployeeCompany, employeeProjectCompanyMatches, canonicalCompany } from '../lib/employee-project-company.mjs';
const A='مسكن الكيان', B='رياح الإعمار', C='المعايير العصرية';
const project={id:'p',company:A,data:{_shared_companies:[B,C]}};
const emp=(work,company=B)=>({company,data:{working_company:work}});
const cases=[
 ['working company takes precedence',[project],[],[emp(A)],[A]],
 ['missing working company',[project],[],[emp(undefined)],[B]],
 ['null working company',[project],[],[emp(null)],[B]],
 ['empty working company',[project],[],[emp('')],[B]],
 ['spaces only',[project],[],[emp('   ')],[B]],
 ['unicode spaces and tab',[project],[],[emp('\u00a0\t\n')],[B]],
 ['alias canonicalization',[project],[],[emp(' مؤسسة المعايير العصرية لأعمال التكييف ')],[C]],
 ['transfer adds project owner only',[project],['p'],[emp(' ')],[A,B]],
 ['duplicate company removed',[project],['p'],[emp(A),emp(A)],[A]],
 ['no shared companies granted from metadata',[project],[],[],[]],
 ['no invented company for missing both',[project],[],[{data:{working_company:' '}}],[]],
];
for(const [name,projects,ids,employees,expected] of cases){test(name,()=>assert.deepEqual(allocationRequiredCompanies(projects,ids,employees),expected));}
test('guard receives outside company even when working field whitespace',()=>{
 const scope=[A]; const required=allocationRequiredCompanies([project],[],[emp(' ')]);
 assert.equal(employeeProjectCompanyMatches(A,[B],B,' '),true);
 assert.deepEqual(required.filter(co=>!scope.map(canonicalCompany).includes(co)),[B]);
});

// Directory selection must agree with the scope guard and never invent a company.
for (const [name,scope,registered,working,expected] of [
 ['directory: whitespace falls back to registration',[A,B],B,' \t',B],
 ['directory: explicit working company takes precedence',[A,B],B,A,A],
 ['directory: company alias uses authorized directory key',[A,'شركة المعايير العصرية'],B,C,'شركة المعايير العصرية'],
 ['directory: company outside scope is not selected',[A],B,' ',undefined],
 ['directory: missing company is not selected',[A],undefined,' ',undefined],
]) test(name,()=>assert.equal(allocationEmployeeCompany(scope,registered,working),expected));
