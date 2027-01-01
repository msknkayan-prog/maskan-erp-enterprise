import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_TRAVEL_TICKET_FARE,defaultTravelTicketAmount,travelTicketAmountOrDefault,travelTicketSelectionFields,requestedTravelTicketCount,selectedTravelTicketYears} from '../lib/travel-ticket-fare.mjs';
import {annualClaimLineAmount} from '../lib/annual-wage-claim.mjs';
import {allocateTravelTicketYears} from '../lib/leave-travel-tickets.mjs';
test('the default is 1800 SAR per selected ticket for every employee, and clears to zero if deselected',()=>{
 assert.equal(DEFAULT_TRAVEL_TICKET_FARE,1800);
 for(const [count,amount] of [[0,0],[1,1800],[2,3600],[3,5400],['4',7200],[-1,0],[1.2,0],['',0],[Infinity,0]])assert.equal(defaultTravelTicketAmount(count),amount);
 assert.deepEqual(travelTicketSelectionFields('2'),{ticket_count:'2',travel_amount:'3600'});
 assert.deepEqual(travelTicketSelectionFields('0'),{ticket_count:'0',travel_amount:'0'});
});
test('saved or intentionally edited fares are retained, including explicit zero',()=>{
 assert.equal(travelTicketAmountOrDefault(1,2150),2150);
 assert.equal(travelTicketAmountOrDefault(1,0),0);
 assert.equal(travelTicketAmountOrDefault(1,'0'),'0');
 assert.equal(travelTicketAmountOrDefault(1,''),1800);
 assert.equal(travelTicketAmountOrDefault(1,undefined),1800);
 assert.equal(travelTicketAmountOrDefault(0,undefined),0);
});
test('an explicitly requested eligible ticket may prefill its value but no entitlement is created',()=>{
 const leave={data:{ticket:'yes',ticket_due_date:'2026-04-01'}};
 const balance={earned:3,available_for_request:2,available_years:['2025-04-01','2026-04-01']};
 assert.equal(requestedTravelTicketCount(leave,balance),1);
 assert.equal(requestedTravelTicketCount({data:{ticket:'no'}},balance),0);
 assert.equal(requestedTravelTicketCount(leave,{...balance,available_for_request:0}),0);
 assert.equal(requestedTravelTicketCount({data:{ticket:'yes',ticket_due_date:'2024-04-01'}},balance),0);
 const dates=selectedTravelTicketYears(1,balance,[leave.data.ticket_due_date]);
 assert.deepEqual(dates,['2026-04-01']);
 assert.deepEqual(allocateTravelTicketYears({ticket_count:1,travel_amount:1800,ticket_years:dates},balance),dates);
 assert.throws(()=>allocateTravelTicketYears({ticket_count:3,travel_amount:5400},balance));
});
test('annual claim incorporates the selected default once and never adds an unselected ticket',()=>{
 const lines=[{month:'2026-04',days:3,salary:7000}];
 assert.equal(annualClaimLineAmount(lines,defaultTravelTicketAmount(1)).net,2500);
 assert.equal(annualClaimLineAmount(lines,defaultTravelTicketAmount(0)).net,700);
});
test('ordinary, annual, generic and legacy forms share the default and existing server validators remain in place',()=>{
 const u=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),a=readFileSync(new URL('../app/annual-wage-claim.tsx',import.meta.url),'utf8'),b=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(u,/travelTicketSelectionFields\(e.target.value\)/);
 assert.match(u,/defaultTravelTicketAmount\(settlementCount\)/);
 assert.match(u,/defaultTravelTicketAmount\(ticketCount\)/);
 assert.match(u,/travel=Number\(travelInput\|\|0\)/);
 assert.match(a,/travelTicketAmountOrDefault\(1,existingTicket\?\.travel_amount\)/);
 assert.match(a,/travelTicketAmountOrDefault\(1,plan.ticketDraft\?\.data\?\.travel_amount\)/);
 assert.match(b,/data.ticket_years=allocateTravelTicketYears/);
 assert.match(b,/travelTicketAmountOrDefault\(chosen,saved\)/);
});
