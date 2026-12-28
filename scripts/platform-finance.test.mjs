import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const db=fs.readFileSync(new URL('../server/src/db.js',import.meta.url),'utf8');
const server=fs.readFileSync(new URL('../server/src/index.js',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../client/src/main.jsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../client/src/affiliate-program.css',import.meta.url),'utf8');

test('platform finance uses a separate, additive expense ledger',()=>{
 assert.match(db,/CREATE TABLE IF NOT EXISTS platform_finance_expenses/);
 assert.match(db,/CHECK\(currency IN \('MWK','USD'\)\)/);
 assert.match(db,/CHECK\(status IN \('recorded','void'\)\)/);
 assert.match(db,/CREATE INDEX IF NOT EXISTS platform_finance_expenses_date_idx/);
});

test('platform finance endpoints are restricted to the platform owner',()=>{
 assert.match(server,/app\.get\("\/api\/platform\/finance",platformAuth/);
 assert.match(server,/app\.post\("\/api\/platform\/finance\/expenses",platformAuth/);
 assert.match(server,/app\.patch\("\/api\/platform\/finance\/expenses\/:id\/void",platformAuth/);
});

test('platform income comes from the verified subscription payment ledger only',()=>{
 const start=server.indexOf('app.get("/api/platform/finance"');
 const end=server.indexOf('app.post("/api/platform/finance/expenses"',start);
 const route=server.slice(start,end);
 assert.match(route,/FROM platform_subscription_payments p/);
 assert.match(route,/FROM platform_finance_expenses e/);
 assert.match(route,/WHERE c\.status='paid' AND c\.paid_at IS NOT NULL/);
 assert.doesNotMatch(route,/telcomw_subscription_payment_intents\s+(?:WHERE|p\b)/);
 assert.match(route,/LIMIT 500/);
 assert.match(route,/summaryResult/);
});

test('expense recording validates currency, precision, date and text limits',()=>{
 const start=server.indexOf('app.post("/api/platform/finance/expenses"');
 const end=server.indexOf('app.patch("/api/platform/finance/expenses/:id/void"',start);
 const route=server.slice(start,end);
 assert.match(route,/\['MWK','USD'\]/);
 assert.match(route,/Math\.round\(amount\*100\)!==amount\*100/);
 assert.match(route,/isValidDate\(expenseDate\)/);
 assert.match(route,/recorded_by/);
});

test('voiding an expense preserves an audit reason and actor',()=>{
 assert.match(server,/status='void',void_reason=\$1,voided_by=\$2,voided_at=NOW\(\)/);
 assert.match(server,/WHERE id=\$3 AND status='recorded'/);
});

test('platform owner UI shows currency-separated income, expenses and the transaction ledger',()=>{
 assert.match(ui,/Financial overview/);
 assert.match(ui,/Verified income/);
 assert.match(ui,/Expenses & payouts/);
 assert.match(ui,/Recent financial activity/);
 assert.match(ui,/providerStatus/);
 assert.match(ui,/exportFinanceCsv/);
 assert.match(ui,/financeFilters/);
 assert.match(ui,/savePlatformExpense/);
 assert.match(ui,/voidPlatformExpense/);
 assert.match(css,/\.platform-finance-currency-grid/);
 assert.match(css,/\.platform-finance-expense/);
});
