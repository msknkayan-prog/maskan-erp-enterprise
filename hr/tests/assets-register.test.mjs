import test from 'node:test';
import assert from 'node:assert/strict';
import * as client from '../lib/modules.mjs';
import * as server from '../backend/modules.mjs';
const company='مسكن الكيان';
const sample={name:'مكتب',contract_no:'A1',lessor:'مالك',start:'2026-01-01',end:'2026-12-31',due_date:'2026-01-01',annual_amount:12000,paid_amount:3000,payment_date:'2026-01-02'};
for(const [side,m] of [['client',client],['server',server]]){
 test(side+' asset records validate dates and annual payment balance',()=>{
  const rent=m.normalize('office_rents',{company,data:sample});
  assert.equal(rent.remaining_amount,9000);
  assert.throws(()=>m.normalize('office_rents',{company,data:{...sample,paid_amount:13000}}));
  assert.throws(()=>m.normalize('office_rents',{company,data:{...sample,end:'2025-01-01'}}));
  assert.throws(()=>m.normalize('office_rents',{company,data:{...sample,payment_date:''}}));
  const vehicle=m.normalize('vehicles',{company,data:{name:'سيارة',code:' A B 123 ',insurance_expiry:'2027-01-02',registration_expiry:'2027-02-01'}});
  assert.equal(vehicle.code,'AB123');
  assert.throws(()=>m.normalize('vehicles',{company,data:{name:'سيارة',code:'123',insurance_expiry:'2027-02-31',registration_expiry:'2027-02-01'}}));
 });
 test(side+' roles and company scope for assets',()=>{
  const hr={role:'hr',companies:JSON.stringify([company]),projects:'*'};
  const finance={role:'finance',companies:JSON.stringify([company]),projects:'*'};
  const manager={role:'project_manager',companies:'*',projects:'*'};
  assert.equal(m.permittedWrite(hr,'vehicles'),true);
  assert.equal(m.permittedWrite(hr,'office_rents'),false);
  assert.equal(m.permittedWrite(finance,'office_rents'),true);
  assert.equal(m.permittedRead(manager,'office_rents'),false);
  assert.equal(m.visible(finance,{module:'office_rents',company,data:sample}),true);
  assert.equal(m.visible(finance,{module:'office_rents',company:'رياح الاعمار',data:sample}),false);
  assert.equal(m.visible({...finance,permissions:JSON.stringify({'office_rents:view':false})},{module:'office_rents',company,data:sample}),false);
 });
}
