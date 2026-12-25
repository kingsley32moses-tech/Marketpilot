import 'dotenv/config';
import os from 'node:os';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { processExternalToolTask, pollExternalToolStatuses } from '../server/external-tools.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('[worker] SUPABASE_URL/VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}
const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { 'X-Client-Info': 'marketpilot-automation-worker/1.0' } },
});
const workerId = `${os.hostname()}-${process.pid}`;
const pollMs = Math.max(1000, Number(process.env.WORKER_POLL_MS || 5000));
const heartbeatMs = Math.max(5000, Number(process.env.WORKER_HEARTBEAT_MS || 15000));
let stopping = false;
let lastHeartbeat = 0;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function recordEvent(workspaceId, jobId, eventType, severity, message, details = {}) {
  const { error } = await db.from('automation_events').insert({
    workspace_id: workspaceId, job_id: jobId, event_type: eventType,
    severity, message: String(message).slice(0, 500), details,
  });
  if (error) throw error;
}

async function loadWorkspacePayload(workspaceId) {
  const { data, error } = await db.from('workspace_documents')
    .select('payload').eq('workspace_id', workspaceId).single();
  if (error) throw error;
  return data?.payload || {};
}

function campaignSummary(payload, campaignId) {
  const campaigns = Array.isArray(payload.campaigns) ? payload.campaigns : [];
  const campaign = campaigns.find(item => item.id === campaignId);
  if (!campaign) throw new Error('Campaign record was not found in this workspace.');
  const sales = Array.isArray(payload.sales) ? payload.sales : [];
  const customers = Array.isArray(payload.customers) ? payload.customers : [];
  const relatedSales = sales.filter(s => s.campaignId === campaignId && s.status === 'Received');
  const revenue = relatedSales.reduce((sum, s) => sum + Number(s.amount || 0), 0);
  const leads = customers.filter(c => c.campaignId === campaignId).length;
  return {
    campaign: { id: campaign.id, name: campaign.name, status: campaign.status, goal: campaign.goal, audience: campaign.audience, dailyLimit: campaign.dailyLimit },
    recordedLeads: leads,
    recordedReceivedSales: relatedSales.length,
    recordedRevenue: revenue,
    source: 'MarketPilot workspace records only; no external ad-platform metrics are connected.',
  };
}

async function generateRecommendation(job) {
  const payload = await loadWorkspacePayload(job.workspace_id);
  const summary = campaignSummary(payload, job.payload?.campaignId);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    await recordEvent(job.workspace_id, job.id, 'recommendation_unavailable', 'warning',
      'AI recommendation skipped: OPENAI_API_KEY is not configured.', { summary, source: 'workspace_records' });
    return { status: 'completed_without_ai', summary, note: 'Configure OPENAI_API_KEY to enable AI-generated recommendations.' };
  }
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      temperature: 0.2,
      messages: [
        { role: 'system', content: 'You are a cautious marketing analyst. Analyze only supplied facts. Do not invent reach, clicks, ad spend, conversions, market facts, or outcomes. Clearly state when metrics are missing. Return concise actionable recommendations. Do not publish, message, spend, or change campaign settings.' },
        { role: 'user', content: JSON.stringify(summary) },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}: ${body.error?.message || 'request failed'}`);
  const recommendation = body.choices?.[0]?.message?.content;
  if (!recommendation) throw new Error('AI provider returned no recommendation.');
  await recordEvent(job.workspace_id, job.id, 'ai_recommendation', 'info',
    'AI-generated campaign recommendation is ready for review.', { summary, recommendation, model: process.env.OPENAI_MODEL || 'gpt-4.1-mini' });
  return { status: 'recommendation_ready_for_review', summary, recommendation };
}

async function execute(job) {
  switch (job.job_type) {
    case 'campaign_monitor': {
      const payload = await loadWorkspacePayload(job.workspace_id);
      const summary = campaignSummary(payload, job.payload?.campaignId);
      await recordEvent(job.workspace_id, job.id, 'campaign_monitor', 'info',
        `Campaign checked: ${summary.campaign.name}.`, summary);
      return { status: 'monitored', summary };
    }
    case 'campaign_report': {
      if (job.payload?.operatorReview) {
        const payload = await loadWorkspacePayload(job.workspace_id);
        const customers = Array.isArray(payload.customers) ? payload.customers : [];
        const sales = Array.isArray(payload.sales) ? payload.sales : [];
        const followups = customers.filter(c => c.stage === 'Follow-up' && !['Do not contact','Not interested'].includes(c.stage) && c.consent !== 'Opted out');
        const suppressed = customers.filter(c => ['Do not contact','Not interested'].includes(c.stage) || c.consent === 'Opted out');
        const rulesResult = await db.from('operator_authority_rules').select('action_key,authority').eq('workspace_id', job.workspace_id);
        if (rulesResult.error) throw rulesResult.error;
        const authority = Object.fromEntries((rulesResult.data || []).map(r => [r.action_key, r.authority]));
        const result = {
          status: 'operator_review_completed',
          crmProspectsReviewed: customers.length,
          followUpCandidates: followups.length,
          suppressedFromContact: suppressed.length,
          recordedSales: sales.filter(s => s.status === 'Received').length,
          actionsTaken: [],
          observations: [
            `${followups.length} existing CRM records are in the Follow-up stage and need human/context review before contact.`,
            `${suppressed.length} records are suppressed by stage or opt-out status and must not be contacted.`,
            'No external prospect search, outreach, customer record mutation, payment verification or marketing spend was performed.'
          ],
          authorityRulesLoaded: Object.keys(authority).length
        };
        const { error: activityError } = await db.from('operator_activity').insert({
          workspace_id: job.workspace_id, job_id: job.id, action_key: 'crm_prospect_review',
          outcome: 'observation', summary: `Reviewed ${customers.length} CRM prospects; ${followups.length} follow-ups need review.`,
          rationale: 'Scheduled background review of the existing workspace CRM. Suppression stages and opt-out flags were excluded from follow-up candidates.',
          rule_authority: 'system', details: result
        });
        if (activityError) throw activityError;
        await recordEvent(job.workspace_id, job.id, 'operator_review', 'info', 'Background prospect review completed.', result);
        return result;
      }
      if (job.payload?.workflowId) {
        const { data: workflow, error } = await db.from('marketing_workflows')
          .select('id,name,description,definition,status').eq('id', job.payload.workflowId)
          .eq('workspace_id', job.workspace_id).single();
        if (error) throw error;
        if (workflow.status === 'archived' || workflow.status === 'paused') throw new Error('This workflow is paused or archived.');
        const nodes = Array.isArray(workflow.definition?.nodes) ? workflow.definition.nodes : [];
        if (!nodes.length || nodes.length > 30) throw new Error('Workflow must contain between 1 and 30 steps.');
        const allowed = new Set(['trigger','condition','review','task','content']);
        for (const node of nodes) if (!allowed.has(node.type)) throw new Error(`Unsupported workflow step: ${node.type}`);
        const result = { status: 'workflow_validated_for_review', workflowId: workflow.id,
          workflowName: workflow.name, stepCount: nodes.length,
          steps: nodes.map((node, index) => ({ order: index + 1, type: node.type, title: String(node.title || '').slice(0, 120) })),
          note: 'Validation only. No customer data was changed, no content was published, no messages were sent and no money was spent.' };
        await recordEvent(job.workspace_id, job.id, 'workflow_validation', 'info',
          `Workflow validated for review: ${workflow.name}.`, result);
        return result;
      }
      const payload = await loadWorkspacePayload(job.workspace_id);
      const summary = campaignSummary(payload, job.payload?.campaignId);
      await recordEvent(job.workspace_id, job.id, 'campaign_report', 'info',
        `Campaign report generated for ${summary.campaign.name}.`, summary);
      return { status: 'report_generated', summary };
    }
    case 'ai_recommendation':
      return generateRecommendation(job);
    case 'content_publish':
      return { blocked: true, reason: 'No authenticated publishing integration is configured for this workspace. Connect an official provider before scheduling live publication.' };
    case 'lead_followup':
      return { blocked: true, reason: 'No authenticated messaging integration and verified recipient-consent workflow is configured. No message was sent.' };
    default:
      throw new Error(`Unsupported job type: ${job.job_type}`);
  }
}

async function heartbeat(status = 'running') {
  const now = Date.now();
  if (now - lastHeartbeat < heartbeatMs && status === 'running') return;
  const { error } = await db.rpc('worker_heartbeat', {
    p_worker_id: workerId, p_status: status,
    p_details: { version: '2.0.0', poll_ms: pollMs, node: process.version },
  });
  if (error) console.error('[worker] heartbeat failed:', error.message);
  lastHeartbeat = now;
}

async function runExternalOne() {
  const { data, error } = await db.rpc('claim_external_tool_task', { p_worker_id: workerId });
  if (error) throw error;
  const task = Array.isArray(data) ? data[0] : data;
  if (!task) return false;
  console.log(`[worker] external task ${task.id} (${task.task_type}) workspace=${task.workspace_id}`);
  try { await processExternalToolTask(db, task, workerId); }
  catch (error) {
    await db.from('mp_external_tasks').update({ status: 'failed', error_message: String(error.message || 'External execution failed').slice(0, 500), updated_at: new Date().toISOString() }).eq('id', task.id);
    await db.from('mp_external_task_events').insert({ workspace_id: task.workspace_id, task_id: task.id, event_type: 'failed', message: String(error.message || 'External execution failed').slice(0, 500), details: { workerId } });
    console.error(`[worker] external task ${task.id} failed:`, error.message);
  }
  return true;
}

async function runOne() {
  const { data, error } = await db.rpc('claim_automation_job', { p_worker_id: workerId });
  if (error) throw error;
  const job = Array.isArray(data) ? data[0] : data;
  if (!job) return false;
  console.log(`[worker] claimed ${job.id} (${job.job_type}) workspace=${job.workspace_id} attempt=${job.attempts}`);
  try {
    const result = await execute(job);
    if (result?.blocked) {
      const { error: failError } = await db.rpc('fail_automation_job', {
        p_job_id: job.id, p_worker_id: workerId, p_error: result.reason, p_blocked: true,
      });
      if (failError) throw failError;
      console.warn(`[worker] blocked ${job.id}: ${result.reason}`);
    } else {
      const { error: completeError } = await db.rpc('complete_automation_job', {
        p_job_id: job.id, p_worker_id: workerId, p_result: result || {},
      });
      if (completeError) throw completeError;
      console.log(`[worker] completed ${job.id}`);
    }
  } catch (error) {
    console.error(`[worker] job ${job.id} failed:`, error.message);
    const { error: failError } = await db.rpc('fail_automation_job', {
      p_job_id: job.id, p_worker_id: workerId, p_error: error.message, p_blocked: false,
    });
    if (failError) console.error('[worker] could not record job failure:', failError.message);
  }
  return true;
}

async function main() {
  console.log(`[worker] MarketPilot automation worker started: ${workerId}; poll=${pollMs}ms`);
  await heartbeat('running');
  while (!stopping) {
    try {
      await heartbeat('running');
      await pollExternalToolStatuses(db);
      const externalWorked = await runExternalOne();
      const worked = externalWorked || await runOne();
      if (!worked) await wait(pollMs);
    } catch (error) {
      console.error('[worker] loop error:', error.message);
      await heartbeat('degraded');
      await wait(Math.min(30000, pollMs * 2));
    }
  }
  await heartbeat('stopping');
  console.log('[worker] shutdown complete');
}

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { stopping = true; });
main().catch(error => { console.error('[worker] fatal:', error); process.exit(1); });
