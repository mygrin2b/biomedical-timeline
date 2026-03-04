/**
 * src/llm/client.js
 * Moonshot API 客户端封装
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../env.config') });
const axios = require('axios');

const CONFIG = {
  apiKey:  process.env.MOONSHOT_API_KEY,
  baseUrl: process.env.MOONSHOT_BASE_URL || 'https://api.moonshot.cn/v1',
  model:   process.env.MOONSHOT_MODEL    || 'moonshot-v1-32k',
};

const TASK_PARAMS = {
  extraction: { temperature: 0.1, max_tokens: 3000 },
  merge:      { temperature: 0.2, max_tokens: 5000 },
  rebuild:    { temperature: 0.2, max_tokens: 6000 },
  summary:    { temperature: 0.4, max_tokens: 1000 },
};

async function callLLM(systemPrompt, userMessage, taskType = 'extraction') {
  const params = TASK_PARAMS[taskType] || TASK_PARAMS.extraction;
  const maxRetries = 3;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const resp = await axios.post(
        `${CONFIG.baseUrl}/chat/completions`,
        {
          model:       CONFIG.model,
          messages:    [
            { role: 'system', content: systemPrompt },
            { role: 'user',   content: userMessage  },
          ],
          temperature: params.temperature,
          max_tokens:  params.max_tokens,
        },
        {
          headers: {
            'Content-Type':  'application/json',
            'Authorization': `Bearer ${CONFIG.apiKey}`,
          },
          timeout: 60000,
        }
      );

      const content = resp.data?.choices?.[0]?.message?.content;
      if (!content) throw new Error('LLM 返回内容为空');
      return content;

    } catch (err) {
      const isLast = attempt === maxRetries;
      console.warn(`[LLM] 第 ${attempt} 次调用失败: ${err.message}`);
      if (!isLast) await sleep(2000 * attempt);
      else throw err;
    }
  }
}

function extractJSON(text) {
  if (!text) return null;
  // 尝试提取 ```json ... ``` 块
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1].trim() : text.trim();
  try {
    return JSON.parse(raw);
  } catch {
    // 尝试找到第一个 { 或 [ 开始的 JSON
    const start = raw.search(/[\[{]/);
    if (start !== -1) {
      try { return JSON.parse(raw.slice(start)); } catch {}
    }
    return null;
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { callLLM, extractJSON };
