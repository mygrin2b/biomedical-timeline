// routes/timeline.js - timeline read and export API
const express = require('express');
const router = express.Router();
const storage = require('../services/storage');
const path = require('path');
const fs = require('fs');

// GET /api/timeline/:keyword - get current timeline
router.get('/:keyword', (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  const timeline = storage.loadTimeline(kw);
  if (!timeline) return res.status(404).json({ success: false, error: 'Timeline not found. Add keyword first.' });
  res.json({ success: true, timeline });
});

// GET /api/timeline/:keyword/export/md - export as markdown
router.get('/:keyword/export/md', (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  const timeline = storage.loadTimeline(kw);
  if (!timeline) return res.status(404).json({ success: false, error: 'No timeline found' });
  const file = storage.exportMarkdown(kw, timeline);
  res.download(file, path.basename(file));
});

// GET /api/timeline/:keyword/export/csv - export as CSV
router.get('/:keyword/export/csv', (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  const timeline = storage.loadTimeline(kw);
  if (!timeline) return res.status(404).json({ success: false, error: 'No timeline found' });
  const file = storage.exportCSV(kw, timeline);
  res.download(file, path.basename(file));
});

// GET /api/timeline/:keyword/export/json - export as JSON
router.get('/:keyword/export/json', (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  const timeline = storage.loadTimeline(kw);
  if (!timeline) return res.status(404).json({ success: false, error: 'No timeline found' });
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', 'attachment; filename=timeline_' + date + '.json');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(timeline, null, 2));
});

// GET /api/timeline/:keyword/stats
router.get('/:keyword/stats', (req, res) => {
  const kw = decodeURIComponent(req.params.keyword);
  res.json({ success: true, stats: storage.getStats(kw) });
});

module.exports = router;
