// routes/keywords.js - keyword management API
const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const { fetchAll } = require('../fetchers/index');
const llm = require('../services/llm');

router.get('/', (req, res) => {
  try {
    const keywords = storage.listKeywords();
    const stats = keywords.map(k => storage.getStats(k));
    res.json({ success: true, keywords: stats });
  } catch(e) { res.status(500).json({ success: false, error: e.message }); }
});

router.post('/', async (req, res) => {
  const keyword = req.body && req.body.keyword;
  if (!keyword || !keyword.trim()) return res.status(400).json({ success: false, error: 'keyword required' });
  const kw = keyword.trim();
  res.json({ success: true, message: 'Keyword added, fetching started', keyword: kw });
  setImmediate(() => runFetchAndProcess(kw, { daysBack: 180 }));
});

router.post('/:keyword/fetch', async (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  res.json({ success: true, message: 'Fetch triggered for: ' + kw });
  setImmediate(() => runFetchAndProcess(kw));
});

router.post('/:keyword/rebuild', async (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  res.json({ success: true, message: 'Full rebuild triggered for: ' + kw });
  setImmediate(async () => {
    try {
      const allArticles = storage.loadAllArticles(kw);
      if (!allArticles.length) return;
      const timeline = await llm.rebuildTimeline(allArticles, kw);
      if (timeline) { timeline.lastUpdated = new Date().toISOString(); timeline.totalEvents = (timeline.events||[]).length; storage.saveTimeline(kw, timeline); console.log('[Rebuild] done:', timeline.totalEvents, 'events'); }
    } catch(e) { console.error('[Rebuild] error:', e.message); }
  });
});

async function runFetchAndProcess(keyword, options) {
  options = options || {};
  try {
    console.log('[Pipeline] start:', keyword);
    const rawArticles = await fetchAll(keyword, options);
    if (!rawArticles.length) { console.log('[Pipeline] no articles fetched'); return; }
    const existingIds = storage.loadArticleIds(keyword);
    const newArticles = rawArticles.filter(a => !existingIds.has(a.id));
    if (!newArticles.length) { console.log('[Pipeline] all already processed'); return; }
    storage.appendArticles(keyword, newArticles);
    newArticles.forEach(a => existingIds.add(a.id));
    storage.saveArticleIds(keyword, existingIds);
    storage.appendFetchLog(keyword, { time: new Date().toISOString(), count: newArticles.length });
    console.log('[Pipeline] saved', newArticles.length, 'new articles');
    const extracted = await llm.extractArticles(newArticles);
    if (!extracted.length) { console.log('[Pipeline] no events extracted'); return; }
    const existing = storage.loadTimeline(keyword) || { keyword, events: [], totalEvents: 0 };
    const updated = await llm.mergeIntoTimeline(extracted, existing, keyword);
    if (updated) { updated.lastUpdated = new Date().toISOString(); updated.totalEvents = (updated.events||[]).length; storage.saveTimeline(keyword, updated); console.log('[Pipeline] timeline:', updated.totalEvents, 'events'); }
  } catch(e) { console.error('[Pipeline] error for', keyword + ':', e.message); }
}

module.exports = router;
module.exports.runFetchAndProcess = runFetchAndProcess;
