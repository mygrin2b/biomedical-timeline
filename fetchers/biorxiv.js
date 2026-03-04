// fetchers/biorxiv.js - UPDATED - bioRxiv/medRxiv preprint API
const axios = require('axios');

async function fetchArticles(keyword, options) {
  options = options || {};
  const daysBack = options.daysBack || 30;
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - daysBack * 86400000).toISOString().slice(0, 10);
  const results = [];
  for (const server of ['biorxiv', 'medrxiv']) {
    try {
      const resp = await axios.get('https://api.biorxiv.org/details/' + server + '/' + startDate + '/' + endDate + '/0', { timeout: 15000 });
      const collection = resp.data && resp.data.collection;
      if (!collection) continue;
      const kw = keyword.toLowerCase();
      const filtered = collection.filter(a => {
        const hay = ((a.title || '') + ' ' + (a.abstract || '') + ' ' + (a.category || '')).toLowerCase();
        return kw.split(' ').some(w => w.length > 3 && hay.includes(w));
      });
      filtered.slice(0, 15).forEach(a => {
        results.push({
          id: server + '_' + (a.doi || '').replace(/[^a-z0-9]/gi, '_'),
          source: server === 'medrxiv' ? 'medRxiv' : 'bioRxiv',
          sourceType: 'preprint',
          title: a.title || '',
          abstract: (a.abstract || '').slice(0, 800),
          url: 'https://doi.org/' + (a.doi || ''),
          publishedAt: a.date || new Date().toISOString().slice(0, 10),
          authors: (a.authors || '').split(';').slice(0, 5).map(s => s.trim()),
          journal: server === 'medrxiv' ? 'medRxiv' : 'bioRxiv',
          doi: 'https://doi.org/' + (a.doi || ''),
          fetchedAt: new Date().toISOString(),
        });
      });
    } catch(e) {
      console.error('[bioRxiv/' + server + '] error:', e.message);
    }
  }
  return results;
}

module.exports = { fetchArticles, name: 'bioRxiv/medRxiv', sourceType: 'preprint' };
