// fetchers/index.js - updated - unified fetcher manager
const pubmed = require('./pubmed');
const clinicaltrials = require('./clinicaltrials');
const biorxiv = require('./biorxiv');
const rss = require('./rss');

const ALL_FETCHERS = [pubmed, clinicaltrials, biorxiv, rss];

async function fetchAll(keyword, options) {
  options = options || {};
  const results = await Promise.allSettled(
    ALL_FETCHERS.map(f => f.fetchArticles(keyword, options))
  );
  const articles = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      console.log('[Fetcher:' + ALL_FETCHERS[i].name + '] got', r.value.length, 'articles');
      r.value.forEach(a => articles.push(a));
    } else {
      console.error('[Fetcher:' + ALL_FETCHERS[i].name + '] failed:', r.reason && r.reason.message);
    }
  });
  return articles;
}

module.exports = { fetchAll, fetchers: ALL_FETCHERS };
