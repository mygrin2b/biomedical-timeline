// config/sources.js

const SOURCES = {
  pubmed: {
    name: 'PubMed',
    type: 'academic',
    priority: 5,
    fetchIntervalHours: 6,
    baseUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
    enabled: true,
  },
  clinicaltrials: {
    name: 'ClinicalTrials.gov',
    type: 'clinical_trial',
    priority: 5,
    fetchIntervalHours: 12,
    baseUrl: 'https://clinicaltrials.gov/api/v2',
    enabled: true,
  },
  biorxiv: {
    name: 'bioRxiv',
    type: 'preprint',
    priority: 4,
    fetchIntervalHours: 6,
    baseUrl: 'https://api.biorxiv.org',
    enabled: true,
  },
  fda: {
    name: 'FDA',
    type: 'regulatory',
    priority: 4,
    fetchIntervalHours: 4,
    rssUrl: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/fda-news-releases/rss.xml',
    enabled: true,
  },
  statnews: {
    name: 'STAT News',
    type: 'media',
    priority: 3,
    fetchIntervalHours: 1,
    rssUrl: 'https://www.statnews.com/feed/',
    enabled: true,
  },
  fiercebiotech: {
    name: 'FierceBiotech',
    type: 'media',
    priority: 3,
    fetchIntervalHours: 1,
    rssUrl: 'https://www.fiercebiotech.com/rss/xml',
    enabled: true,
  },
  fiercepharma: {
    name: 'FiercePharma',
    type: 'media',
    priority: 3,
    fetchIntervalHours: 1,
    rssUrl: 'https://www.fiercepharma.com/rss/xml',
    enabled: true,
  },
  nature_news: {
    name: 'Nature News',
    type: 'media',
    priority: 3,
    fetchIntervalHours: 4,
    rssUrl: 'https://www.nature.com/nature.rss',
    enabled: true,
  },
};

module.exports = SOURCES;
