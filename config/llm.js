// config/llm.js
require('dotenv').config();

const LLM_CONFIG = {
  apiKey:  process.env.MOONSHOT_API_KEY || 'sk-rJECXVRv1JHkzBa2kw0iBtkoSdHI82eYHRMzfvJzrcHZ57GU',
  baseUrl: process.env.MOONSHOT_BASE_URL || 'https://api.moonshot.cn/v1',
  model:   process.env.MOONSHOT_MODEL   || 'moonshot-v1-32k',

  tasks: {
    extraction: { temperature: 0.1, max_tokens: 4000 },
    merge:      { temperature: 0.2, max_tokens: 6000 },
    rebuild:    { temperature: 0.2, max_tokens: 8000 },
    summary:    { temperature: 0.4, max_tokens: 1500 },
  },

  batch: {
    maxArticlesPerCall: 10,
    retryAttempts:      3,
    retryDelayMs:       2000,
  },
};

module.exports = LLM_CONFIG;
