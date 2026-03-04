// fetchers/pubmed.js - PubMed E-utilities API
const axios = require('axios');

const PUBMED_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';

async function fetchArticles(keyword, options) {
  options = options || {};
  const maxResults = options.maxResults || 30;
  const daysBack = options.daysBack || 60;
  const minDate = new Date(Date.now() - daysBack * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
  try {
    const sResp = await axios.get(PUBMED_BASE + '/esearch.fcgi', {
      params: { db: 'pubmed', term: keyword, retmax: maxResults, mindate: minDate, datetype: 'pdat', retmode: 'json' },
      timeout: 15000,
    });
    const ids = sResp.data && sResp.data.esearchresult && sResp.data.esearchresult.idlist;
    if (!ids || !ids.length) return [];
    const fResp = await axios.get(PUBMED_BASE + '/efetch.fcgi', {
      params: { db: 'pubmed', id: ids.join(','), retmode: 'xml', rettype: 'abstract' },
      timeout: 20000,
    });
    return parsePubMedXML(fResp.data);
  } catch(e) {
    console.error('[PubMed] error:', e.message);
    return [];
  }
}

function parsePubMedXML(xml) {
  const arts = [];
  const blocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || [];
  for (const b of blocks) {
    try {
      const pmid = (b.match(/<PMID[^>]*>(\d+)<\/PMID>/) || [])[1] || '';
      const title = st((b.match(/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/) || [])[1] || '');
      const abs = (b.match(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g) || []).map(s => st(s)).join(' ');
      const journal = st((b.match(/<Title>([\s\S]*?)<\/Title>/) || [])[1] || '');
      const year = (b.match(/<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/) || [])[1] || '';
      const month = (b.match(/<PubDate>[\s\S]*?<Month>(\w+)<\/Month>/) || [])[1] || '01';
      const doi = (b.match(/<ELocationID EIdType="doi"[^>]*>([\s\S]*?)<\/ELocationID>/) || [])[1] || '';
      const authors = (b.match(/<LastName>([\s\S]*?)<\/LastName>/g) || []).slice(0, 5).map(s => st(s));
      if (!pmid || !title) continue;
      arts.push({
        id: 'pubmed_' + pmid, source: 'PubMed', sourceType: 'academic',
        title, abstract: abs, url: 'https://pubmed.ncbi.nlm.nih.gov/' + pmid,
        publishedAt: year + '-' + nm(month) + '-01', authors, journal,
        doi: doi ? 'https://doi.org/' + doi : '', pmid,
        fetchedAt: new Date().toISOString(),
      });
    } catch(e) {}
  }
  return arts;
}

function st(s) { return (s||'').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/&quot;/g,'"').trim(); }
function nm(m) { const mp={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'}; return mp[m]||(m.length<=2?m.padStart(2,'0'):'01'); }

module.exports = { fetchArticles, name: 'PubMed', sourceType: 'academic' };
