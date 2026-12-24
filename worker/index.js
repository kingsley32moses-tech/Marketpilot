import 'dotenv/config';
import os from 'node:os';
import process from 'node:process';
import { createClient } from '@supabase/supabase-js';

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
    p_details: { version: '1.0.0', poll_ms: pollMs, node: process.version },
  });
  if (error) console.error('[worker] heartbeat failed:', error.message);
  lastHeartbeat = now;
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
      const worked = await runOne();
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
