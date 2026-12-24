import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeeSponsorshipCompany,leaveRegisterCompany,leaveEmployeeMatchesCompany} from '../lib/leave-company-scope.mjs';
const sponsor='شركة احواض الطاقة',work='مسكن الكيان',other='شركة البلد المتحدة',companies=[sponsor,work,other,'المعايير العصرية'];
const emp=(id,company,working,sponsorCompany,extra={})=>({id,module:'employees',company,data:{working_company:working,sponsor_company:sponsorCompany},...extra});
test('six sponsored employees listed once irrespective of working company',()=>{
 const rows=[emp('1',sponsor,sponsor,sponsor),...['2','3','4','5'].map(id=>emp(id,sponsor,work,sponsor)),emp('6',sponsor,other,sponsor),emp('7',work,sponsor,work)];
 assert.deepEqual(rows.filter(e=>leaveEmployeeMatchesCompany(e,sponsor,companies)).map(e=>e.id),['1','2','3','4','5','6']);
 assert.deepEqual(rows.filter(e=>leaveEmployeeMatchesCompany(e,work,companies)).map(e=>e.id),['7']);
 assert.equal(rows[1].data.working_company,work);
});
test('registered group sponsor; missing or external sponsor falls back to registration',()=>{
 const cross=emp('x',other,other,work),unknown=emp('u',sponsor,work,''),external=emp('e',sponsor,work,'جهة خارج المجموعة');
 assert.equal(employeeSponsorshipCompany(cross,companies),work);
 assert.equal(employeeSponsorshipCompany(unknown,companies),sponsor);
 assert.equal(employeeSponsorshipCompany(external,companies),sponsor);
 assert.equal(leaveEmployeeMatchesCompany(cross,work,companies),true);
 assert.equal(leaveEmployeeMatchesCompany(cross,other,companies),false);
 assert.equal(leaveEmployeeMatchesCompany(cross,other,companies,'x'),true);
});
test('display scope cannot grant access and historical records keep ownership',()=>{
 const hidden=emp('h',sponsor,work,sponsor,{in_manager_register:false});
 const archived=emp('a',sponsor,work,sponsor);archived.data._archived=true;
 const deleted=emp('d',sponsor,work,sponsor);deleted.data._deleted=true;
 assert.equal(leaveEmployeeMatchesCompany(hidden,sponsor,companies,'h'),false);
 assert.equal(leaveEmployeeMatchesCompany(archived,sponsor,companies),false);
 assert.equal(leaveEmployeeMatchesCompany(deleted,sponsor,companies,'d'),false);
 const transferred=emp('t',other,work,work);
 assert.equal(leaveRegisterCompany({company:sponsor},transferred,companies),sponsor);
 assert.equal(leaveRegisterCompany({company:other},transferred,companies),work);
});
test('UI uses sponsor display and picker but saves with record owner',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('employeeSponsorshipCompany(r,companies)'));
 assert.ok(ui.includes('requestDisplayCompany(r,requestRecordIndex,companies)'));
 assert.ok(ui.includes('requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies'));
 assert.ok(ui.includes('const recordCompany=employee?.company||edit.company'));
 assert.ok(ui.includes('company:recordCompany,data:next'));
 assert.ok(ui.includes('canonicalCompany(r.data?.working_company||r.company)===payrollCompany'));
});
