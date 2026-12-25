import crypto from 'node:crypto';
import express from 'express';
import { createClient } from '@supabase/supabase-js';

const PROVIDERS = ['whatsapp', 'telegram'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safe = e => String(e?.message || 'Request failed').slice(0, 240);
function adminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Server-only Supabase service-role configuration is required.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function encryptionKey() {
  const key = Buffer.from(process.env.MARKETPILOT_CREDENTIAL_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('MARKETPILOT_CREDENTIAL_KEY must be a base64-encoded 32-byte key.');
  return key;
}
function decrypt(encoded) {
  const b = Buffer.from(encoded, 'base64');
  if (b.length < 29) throw new Error('Stored provider credential is malformed.');
  const d = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}
function verifyMeta(req) {
  if (!process.env.META_APP_SECRET) return false;
  const signature = req.get('x-hub-signature-256') || '';
  if (!/^sha256=[a-f0-9]{64}$/i.test(signature) || !req.rawBody) return false;
  const expected = `sha256=${crypto.createHmac('sha256', process.env.META_APP_SECRET || '').update(req.rawBody).digest('hex')}`;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
function cleanText(value, max = 4000) { return typeof value === 'string' ? value.slice(0, max) : ''; }

export function installNativeMessagingRoutes(app) {
  const router = express.Router();
  async function auth(req, res, next) {
    try {
      const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!token) return res.status(401).json({ error: 'Sign-in required.' });
      const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
      const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
      if (!url || !key) return res.status(503).json({ error: 'Supabase authentication is not configured.' });
      const db = createClient(url, key, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user) return res.status(401).json({ error: 'Session expired.' });
      req.db = db; req.user = data.user; next();
    } catch { res.status(401).json({ error: 'Authentication failed.' }); }
  }
  async function workspace(req, res, next) {
    const id = req.body?.workspaceId || req.query.workspaceId;
    if (!uuid.test(id || '')) return res.status(400).json({ error: 'Valid workspaceId required.' });
    const { data, error } = await req.db.from('workspace_members').select('role').eq('workspace_id', id).eq('user_id', req.user.id).maybeSingle();
    if (error || !data) return res.status(403).json({ error: 'Workspace access denied.' });
    req.workspaceId = id; req.role = data.role; next();
  }
  async function credentials(workspaceId, provider) {
    const admin = adminClient();
    const { data, error } = await admin.from('mp_integration_secrets').select('encrypted_credentials').eq('workspace_id', workspaceId).eq('provider', provider).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return decrypt(data.encrypted_credentials);
  }
  async function recordMessage({ workspaceId, provider, externalId, customerName, text, timestamp, metadata = {} }) {
    const admin = adminClient();
    const sourceReference = `${provider}:${externalId}`;
    const channels = provider === 'whatsapp' ? { whatsapp: externalId } : { telegramChatId: externalId };
    const { data: prospect, error: pe } = await admin.from('mp_prospects').upsert({
      workspace_id: workspaceId, display_name: cleanText(customerName, 160) || `${provider} customer`,
      source_platform: provider, source_reference: sourceReference,
      contact_channels: channels, metadata: { nativeMessaging: true }
    }, { onConflict: 'workspace_id,source_platform,source_reference' }).select('id').single();
    if (pe) throw pe;
    const { data: conversation, error: ce } = await admin.from('mp_conversations').upsert({
      workspace_id: workspaceId, prospect_id: prospect.id, provider,
      provider_conversation_id: externalId, status: 'open', last_message_at: timestamp
    }, { onConflict: 'workspace_id,provider,provider_conversation_id' }).select('id').single();
    if (ce) throw ce;
    const providerMessageId = metadata.providerMessageId || null;
    if (providerMessageId) {
      const { error: auditError } = await admin.from('mp_webhook_events').upsert({
        workspace_id: workspaceId, provider, provider_event_id: providerMessageId,
        event_type: 'inbound_message', status: 'processed',
        payload_hash: crypto.createHash('sha256').update(`${externalId}:${text}`).digest('hex'),
        processed_at: new Date().toISOString()
      }, { onConflict: 'provider,provider_event_id', ignoreDuplicates: true });
      if (auditError) throw auditError;
    }
    const { error: me } = await admin.from('mp_messages').upsert({
      workspace_id: workspaceId, prospect_id: prospect.id, conversation_id: conversation.id,
      provider, direction: 'inbound', body: cleanText(text), provider_message_id: providerMessageId,
      status: 'received', metadata: { ...metadata, customerName }
    }, { onConflict: 'workspace_id,provider,provider_message_id', ignoreDuplicates: true });
    if (me) throw me;
    await admin.from('mp_conversations').update({ last_message_at: timestamp, status: 'open' }).eq('id', conversation.id).eq('workspace_id', workspaceId);
  }
  async function handleWhatsApp(payload) {
    if (payload.object !== 'whatsapp_business_account') return;
    const admin = adminClient();
    const { data: secrets, error } = await admin.from('mp_integration_secrets').select('workspace_id,encrypted_credentials').eq('provider', 'whatsapp');
    if (error) throw error;
    for (const entry of payload.entry || []) for (const change of entry.changes || []) {
      if (change.field !== 'messages') continue;
      const value = change.value || {};
      const phoneId = value.metadata?.phone_number_id;
      const match = (secrets || []).find(row => {
        try { return String(decrypt(row.encrypted_credentials).phoneNumberId) === String(phoneId); } catch { return false; }
      });
      if (!match) continue;
      const contacts = new Map((value.contacts || []).map(c => [c.wa_id, c.profile?.name]));
      let received = 0;
      for (const m of value.messages || []) {
        if (m.type !== 'text' || !m.from || !m.id) continue;
        await recordMessage({ workspaceId: match.workspace_id, provider: 'whatsapp', externalId: m.from, customerName: contacts.get(m.from), text: m.text?.body, timestamp: new Date(Number(m.timestamp || Date.now()/1000) * 1000).toISOString(), metadata: { providerMessageId: m.id, type: m.type } });
        received++;
      }
      if (received) await admin.from('mp_channel_connections').update({ status: 'verified', last_sync_at: new Date().toISOString(), last_checked_at: new Date().toISOString(), last_error: null }).eq('workspace_id', match.workspace_id).eq('provider', 'whatsapp');
    }
  }
  async function handleTelegram(payload, secret) {
    const admin = adminClient();
    const { data: secrets, error } = await admin.from('mp_integration_secrets').select('workspace_id,encrypted_credentials').eq('provider', 'telegram');
    if (error) throw error;
    const message = payload.message || payload.edited_message;
    if (!message?.chat?.id || !message?.text || !message?.message_id) return;
    const match = (secrets || []).find(row => {
      try { const c = decrypt(row.encrypted_credentials); return c.webhookSecret && c.webhookSecret === secret; } catch { return false; }
    });
    if (!match) return;
    const name = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(' ') || message.from?.username;
    await recordMessage({ workspaceId: match.workspace_id, provider: 'telegram', externalId: String(message.chat.id), customerName: name, text: message.text, timestamp: new Date((message.date || Date.now()/1000) * 1000).toISOString(), metadata: { providerMessageId: `${message.chat.id}:${message.message_id}`, username: message.from?.username || null } });
    await admin.from('mp_channel_connections').update({ status: 'verified', last_sync_at: new Date().toISOString(), last_checked_at: new Date().toISOString(), last_error: null }).eq('workspace_id', match.workspace_id).eq('provider', 'telegram');
  }

  // Meta webhook verification and signed inbound WhatsApp messages.
  router.get(['/webhook/whatsapp','/webhooks/whatsapp'], (req, res) => {
    const ok = req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] && req.query['hub.verify_token'] === (process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || process.env.META_WEBHOOK_VERIFY_TOKEN);
    if (!ok) return res.sendStatus(403);
    res.status(200).send(req.query['hub.challenge']);
  });
  router.post(['/webhook/whatsapp','/webhooks/whatsapp'], async (req, res) => {
    if (!verifyMeta(req)) return res.sendStatus(401);
    try { await handleWhatsApp(req.body || {}); res.sendStatus(200); }
    catch (e) { res.status(500).json({ error: safe(e) }); }
  });
  router.post(['/webhook/telegram','/webhooks/telegram'], async (req, res) => {
    try {
      const secret = req.get('x-telegram-bot-api-secret-token') || '';
      if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) return res.sendStatus(401);
      await handleTelegram(req.body || {}, secret);
      res.sendStatus(200);
    } catch (e) { res.status(500).json({ error: safe(e) }); }
  });

  router.post('/inbox', auth, workspace, async (req, res) => {
    try {
      const provider = req.body?.provider;
      let q = req.db.from('mp_conversations').select('*').eq('workspace_id', req.workspaceId).in('provider', PROVIDERS).order('last_message_at', { ascending: false }).limit(200);
      if (provider && PROVIDERS.includes(provider)) q = q.eq('provider', provider);
      const { data: conversations, error } = await q;
      if (error) throw error;
      const ids = (conversations || []).map(c => c.id);
      const prospectIds = [...new Set((conversations || []).map(c => c.prospect_id))];
      const [{ data: prospects, error: pError }, { data: messages, error: mError }] = await Promise.all([
        prospectIds.length ? req.db.from('mp_prospects').select('id,display_name,contact_channels').eq('workspace_id', req.workspaceId).in('id', prospectIds) : Promise.resolve({ data: [], error: null }),
        ids.length ? req.db.from('mp_messages').select('*').eq('workspace_id', req.workspaceId).in('conversation_id', ids).order('created_at', { ascending: true }) : Promise.resolve({ data: [], error: null })
      ]);
      if (pError) throw pError; if (mError) throw mError;
      const pMap = new Map((prospects || []).map(p => [p.id, p]));
      const mMap = new Map();
      for (const m of messages || []) { if (!mMap.has(m.conversation_id)) mMap.set(m.conversation_id, []); mMap.get(m.conversation_id).push(m); }
      res.json({ conversations: (conversations || []).map(c => ({ ...c, customerName: pMap.get(c.prospect_id)?.display_name || 'Customer', contactChannels: pMap.get(c.prospect_id)?.contact_channels || {}, messages: mMap.get(c.id) || [] })) });
    } catch (e) { res.status(500).json({ error: safe(e) }); }
  });
  router.post('/conversations/update', auth, workspace, async (req, res) => {
    try {
      const { conversationId, customerNotes, status } = req.body || {};
      if (!uuid.test(conversationId || '')) return res.status(400).json({ error: 'Valid conversationId required.' });
      const update = {};
      if (typeof customerNotes === 'string') update.customer_notes = customerNotes.slice(0, 4000);
      if (typeof status === 'string') {
        if (!['open', 'pending', 'closed'].includes(status)) return res.status(400).json({ error: 'Invalid conversation status.' });
        update.status = status;
      }
      if (!Object.keys(update).length) return res.status(400).json({ error: 'No supported conversation fields supplied.' });
      const { error } = await req.db.from('mp_conversations').update(update).eq('id', conversationId).eq('workspace_id', req.workspaceId);
      if (error) throw error;
      res.json({ updated: true });
    } catch (e) { res.status(400).json({ error: safe(e) }); }
  });
  router.post('/messages/send', auth, workspace, async (req, res) => {
    try {
      const { conversationId, provider, text } = req.body || {};
      if (!uuid.test(conversationId || '') || !PROVIDERS.includes(provider) || typeof text !== 'string' || !text.trim() || text.length > 3000) return res.status(400).json({ error: 'Valid conversation, provider and message (max 3,000 characters) required.' });
      if (!['owner', 'admin', 'operator', 'member'].includes(req.role)) return res.status(403).json({ error: 'Role cannot send messages.' });
      const { data: conversation, error: ce } = await req.db.from('mp_conversations').select('id,prospect_id,provider_conversation_id,status,last_message_at').eq('id', conversationId).eq('workspace_id', req.workspaceId).eq('provider', provider).maybeSingle();
      if (ce || !conversation) return res.status(404).json({ error: 'Conversation not found.' });
      if (conversation.status === 'closed') return res.status(409).json({ error: 'Reopen the conversation before replying.' });
      const { data: prospect, error: prospectError } = await req.db.from('mp_prospects').select('id,consent_status,suppressed').eq('id', conversation.prospect_id).eq('workspace_id', req.workspaceId).maybeSingle();
      if (prospectError || !prospect) return res.status(404).json({ error: 'Customer record not found.' });
      if (prospect.suppressed || prospect.consent_status!=='opted_in') return res.status(403).json({ error: 'Outbound messaging blocked: record customer opt-in before replying. Opt-outs are enforced.' });
      const { data: connection, error: coe } = await req.db.from('mp_channel_connections').select('status').eq('workspace_id', req.workspaceId).eq('provider', provider).maybeSingle();
      if (coe || !connection || connection.status !== 'verified') return res.status(409).json({ error: 'Provider connection is not verified.' });
      const creds = await credentials(req.workspaceId, provider);
      if (!creds) return res.status(409).json({ error: 'Provider credentials are unavailable.' });
      const bodyText = text.trim();
      let endpoint, headers = { 'Content-Type': 'application/json' }, body;
      if (provider === 'whatsapp') {
        if (!creds.accessToken || !creds.phoneNumberId) throw new Error('WhatsApp accessToken and phoneNumberId are required.');
        const lastInbound = await req.db.from('mp_messages').select('created_at').eq('workspace_id', req.workspaceId).eq('conversation_id', conversationId).eq('direction', 'inbound').order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (!lastInbound.data || Date.now()-new Date(lastInbound.data.created_at).getTime()>24*60*60*1000) return res.status(409).json({ error: 'WhatsApp free-form replies are only available within 24 hours of the latest customer message. Use an approved template outside that window.' });
        endpoint = `https://graph.facebook.com/${creds.apiVersion || 'v22.0'}/${encodeURIComponent(creds.phoneNumberId)}/messages`;
        headers.Authorization = `Bearer ${creds.accessToken}`;
        body = { messaging_product: 'whatsapp', recipient_type: 'individual', to: conversation.provider_conversation_id, type: 'text', text: { preview_url: false, body: bodyText } };
      } else {
        if (!creds.botToken) throw new Error('Telegram botToken is required.');
        endpoint = `https://api.telegram.org/bot${creds.botToken}/sendMessage`;
        body = { chat_id: conversation.provider_conversation_id, text: bodyText, disable_web_page_preview: true };
      }
      const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok === false) throw new Error(result.error?.message || result.description || `Provider returned ${response.status}`);
      const providerMessageId = result.messages?.[0]?.id || result.result?.message_id?.toString() || null;
      const { error: me } = await req.db.from('mp_messages').insert({ workspace_id: req.workspaceId, prospect_id: conversation.prospect_id, conversation_id: conversation.id, provider, direction: 'outbound', body: bodyText, provider_message_id: providerMessageId, status: 'sent', created_by: req.user.id, metadata: { attribution: 'marketpilot_operator' } });
      if (me) throw me;
      await req.db.from('mp_conversations').update({ last_message_at: new Date().toISOString() }).eq('id', conversation.id).eq('workspace_id', req.workspaceId);
      res.json({ sent: true, providerMessageId });
    } catch (e) { res.status(502).json({ sent: false, error: safe(e) }); }
  });
  app.use('/api/native', router);
}
