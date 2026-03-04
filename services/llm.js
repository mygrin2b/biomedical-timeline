// services/llm.js - Moonshot API wrapper
// biomedical-timeline LLM service
const axios = require('axios');
const LLM_CONFIG = require('../config/llm.js');

const EXTRACTION_PROMPT = `You are a biomedical information analyst. Extract structured data from drug development, clinical trial, and regulatory articles.

Rules:
- Output ONLY a valid JSON array, no preamble or explanation
- Use null for uncertain fields, never guess
- chineseSummary: Chinese, max 80 chars
- eventType must be one of: preclinical_result, phase1_result, phase2_result, phase3_result, regulatory_submission, regulatory_approval, regulatory_rejection, trial_initiation, trial_completion, trial_termination, partnership_deal, acquisition, funding, safety_concern, market_launch, scientific_discovery, guideline_update, other
- significance: breakthrough (first-in-class/major OS improvement) | high (major endpoint met/major regulatory event) | medium (positive but not first-in-class) | low (negative/conference abstract)

Output JSON array format:
[{"articleId":"","entities":{"drugs":[{"name":"","brandName":null,"mechanismClass":"","targets":[]}],"diseases":[{"name":"","icdHint":null,"stage":null}],"companies":[{"name":"","role":"developer"}],"biomarkers":[],"trialIds":[]},"eventType":"","keyDataPoints":{"primaryEndpoint":null,"sampleSize":null,"followUpMonths":null,"pValue":null,"comparator":null,"safetySignal":null},"eventDate":"YYYY-MM","dateConfidence":"exact","significance":"medium","significanceReason":"","chineseSummary":""}]`;

const MERGE_PROMPT = `You are a biomedical research progress tracking expert maintaining a drug development event timeline.

You will receive: (1) newly extracted events list, (2) existing timeline JSON.

Tasks:
1. Check if each new event matches an existing timeline node (semantic dedup)
2. Same event: update node, append sources, enrich data - do NOT create duplicate
3. New event: create node at correct chronological position
4. Identify causal/progressive relationships, update relatedEventIds
5. Regenerate summary section
6. Output ONLY the complete updated TimelineSchema JSON, no explanation

Timeline Schema:
{"keyword":"","lastUpdated":"","totalEvents":0,"summary":{"overview":"300 char Chinese overview","currentStatus":"one sentence","keyMilestones":["milestone1"],"outlook":"100 char outlook"},"events":[{"id":"evt_xxx","date":"YYYY-MM-DD","dateDisplay":"YYYY年MM月","title":"title max 30 chars","summary":"150 char Chinese summary","detail":"500 char detail","eventType":"","phase":"preclinical|phase1|phase2|phase3|submitted|approved|launched|withdrawn|discovery","significance":"breakthrough|high|medium|low","entities":{"drugs":[],"diseases":[],"companies":[],"targets":[]},"keyDataPoints":{},"sourceArticles":[{"id":"","title":"","source":"","url":"","publishedAt":""}],"relatedEventIds":[],"tags":[],"createdAt":"","updatedAt":""}]}`;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function callLLM(systemPrompt, userMessage, taskType) {
  if (!taskType) taskType = 'extraction';
  const cfg = LLM_CONFIG.tasks[taskType] || LLM_CONFIG.tasks.extraction;
  for (let i = 0; i <= LLM_CONFIG.batch.retryAttempts; i++) {
    try {
      const resp = await axios.post(LLM_CONFIG.baseUrl + '/chat/completions', {
        model: LLM_CONFIG.model,
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }],
        temperature: cfg.temperature,
        max_tokens: cfg.max_tokens,
      }, {
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + LLM_CONFIG.apiKey },
        timeout: 90000,
      });
      const c = resp.data && resp.data.choices && resp.data.choices[0] && resp.data.choices[0].message && resp.data.choices[0].message.content;
      if (!c) throw new Error('Empty LLM response');
      return c;
    } catch (err) {
      console.warn('[LLM] attempt ' + (i+1) + ' failed: ' + err.message);
      if (i < LLM_CONFIG.batch.retryAttempts) await sleep(LLM_CONFIG.batch.retryDelayMs * (i+1));
      else throw err;
    }
  }
}

function extractJSON(text) {
  if (!text) return null;
  let s = text.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
  const idx = s.search(/[\[{]/);
  if (idx > 0) s = s.slice(idx);
  try { return JSON.parse(s); } catch(e) {
    const m = s.match(/([\[{][\s\S]*[\]}])/);
    if (m) { try { return JSON.parse(m[1]); } catch(e2) {} }
    return null;
  }
}

function chunkArray(arr, n) {
  const r = [];
  for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i+n));
  return r;
}

async function extractArticles(articles) {
  const all = [];
  for (const chunk of chunkArray(articles, LLM_CONFIG.batch.maxArticlesPerCall)) {
    const msg = chunk.map(a => '[ID:' + a.id + ']\nTitle: ' + a.title + '\nSource: ' + a.source + ' | ' + a.publishedAt + '\nAbstract: ' + (a.abstract||'').slice(0,800)).join('\n---\n');
    try {
      const raw = await callLLM(EXTRACTION_PROMPT, msg, 'extraction');
      const p = extractJSON(raw);
      if (Array.isArray(p)) p.forEach(x => all.push(x));
    } catch(e) { console.error('[LLM] chunk extract failed:', e.message); }
  }
  return all;
}

async function mergeIntoTimeline(events, timeline, keyword) {
  const msg = 'Keyword: ' + keyword + '\n\nNew events:\n' + JSON.stringify(events,null,2) + '\n\nExisting timeline:\n' + JSON.stringify(timeline,null,2) + '\n\nOutput updated timeline JSON.';
  const raw = await callLLM(MERGE_PROMPT, msg, 'merge');
  return extractJSON(raw);
}

async function rebuildTimeline(allArticles, keyword) {
  const extracted = await extractArticles(allArticles);
  const msg = 'Keyword: ' + keyword + '\n\nAll extracted events (' + extracted.length + '):\n' + JSON.stringify(extracted,null,2) + '\n\nBuild complete timeline from scratch. Output full TimelineSchema JSON.';
  const raw = await callLLM(MERGE_PROMPT, msg, 'rebuild');
  const tl = extractJSON(raw);
  if (tl) { tl.keyword = keyword; tl.lastUpdated = new Date().toISOString(); }
  return tl;
}

module.exports = { extractArticles, mergeIntoTimeline, rebuildTimeline, callLLM, extractJSON };
