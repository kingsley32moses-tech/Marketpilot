import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/main.jsx','utf8');
test('Sales desk is part of workspace navigation and uses existing CRM records',()=>{
 assert.match(source,/\['Sales desk',CalendarDays\]/);
 assert.match(source,/function SalesDesk\(\{data,onEdit,onAdd\}\)/);
 assert.match(source,/data\.customers\.filter/);
 assert.match(source,/nextActionDate/);
 assert.match(source,/page==='Sales desk'/);
});
test('Sales desk remains a reminder and planning surface, not an auto-messaging feature',()=>{
 const start=source.indexOf('function SalesDesk(');
 const end=source.indexOf('function CompetitorWorkspace(',start);
 const component=source.slice(start,end);
 assert.match(component,/does not automatically contact prospects/);
 assert.doesNotMatch(component,/fetch\(|\.send\(|sendMessage|messages\/send/);
});
test('CRM edit form captures a next action and date',()=>{
 assert.match(source,/label="Next action"/);
 assert.match(source,/customer-next-action-date/);
});
