// fetchers/rss.js - RSS feed fetcher (FDA, STAT News, FierceBiotech, etc.)
const axios = require('axios');
const RSSParser = require('rss-parser');
const rssParser = new RSSParser({ timeout: 10000 });

const RSS_SOURCES = [
  { name: 'FDA', type: 'regulatory', url: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/fda-news-releases/rss.xml' },
  { name: 'STAT News', type: 'media', url: 'https://www.statnews.com/feed/' },
  { name: 'FierceBiotech', type: 'media', url: 'https://www.fiercebiotech.com/rss/xml' },
  { name: 'FiercePharma', type: 'media', url: 'https://www.fiercepharma.com/rss/xml' },
  { name: 'Nature News', type: 'media', url: 'https://www.nature.com/nature.rss' },
];

async function fetchArticles(keyword, options) {
  options = options || {};
  const daysBack = options.daysBack || 14;
  const cutoff = Date.now() - daysBack * 86400000;
  const kwWords = keyword.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const results = [];

  for (const src of RSS_SOURCES) {
    try {
      const feed = await rssParser.parseURL(src.url);
      for (const item of (feed.items || [])) {
        const pubDate = new Date(item.pubDate || item.isoDate || 0).getTime();
        if (pubDate < cutoff) continue;
        const text = ((item.title || '') + ' ' + (item.contentSnippet || '')).toLowerCase();
        if (!kwWords.some(w => text.includes(w))) continue;
        const url = item.link || item.guid || '';
        const idHash = url.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0).toString(36);
        results.push({
          id: src.name.replace(/\W/g, '_').toLowerCase() + '_' + idHash,
          source: src.name, sourceType: src.type,
          title: item.title || '',
          abstract: (item.contentSnippet || '').replace(/<[^>]+>/g, '').slice(0, 600),
          url, publishedAt: new Date(item.pubDate || item.isoDate || Date.now()).toISOString().slice(0, 10),
          fetchedAt: new Date().toISOString(),
        });
      }
    } catch(e) { console.error('[RSS:' + src.name + '] error:', e.message); }
  }
  return results;
}

module.exports = { fetchArticles, name: 'RSS Feeds', sourceType: 'media' };
