// routes/scheduler.js - cron-based periodic fetching
const cron = require('node-cron');
const storage = require('../services/storage');

let keywordsRoute = null;

// Lazy-load to avoid circular deps
function getKeywordsRoute() {
  if (!keywordsRoute) keywordsRoute = require('./keywords');
  return keywordsRoute;
}

// Run every 6 hours
const job = cron.schedule('0 */6 * * *', async () => {
  console.log('[Scheduler] periodic fetch triggered at', new Date().toISOString());
  const keywords = storage.listKeywords();
  for (const kw of keywords) {
    console.log('[Scheduler] processing:', kw);
    await getKeywordsRoute().runFetchAndProcess(kw, { daysBack: 7 });
  }
}, { scheduled: false });

function start() {
  job.start();
  console.log('[Scheduler] started, runs every 6 hours');
}

function stop() { job.stop(); }

module.exports = { start, stop };
