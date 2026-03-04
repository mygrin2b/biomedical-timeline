/**
 * src/llm/processor.js
 * LLM 处理层：信息提取 + 时间线归并
 */

const { callLLM, extractJSON } = require('./client');
const {
  EXTRACTION_SYSTEM, MERGE_SYSTEM, REBUILD_SYSTEM,
  buildExtractionPrompt, buildMergePrompt, buildRebuildPrompt,
} = require('./prompts');

const BATCH_SIZE = 10; // 每批最多送入文章数

/**
 * 批量信息提取
 * @param {Array} articles 标准化文章数组
 * @returns {Array} 提取结果数组
 */
async function extractArticles(articles) {
  const results = [];

  for (let i = 0; i < articles.length; i += BATCH_SIZE) {
    const batch = articles.slice(i, i + BATCH_SIZE);
    console.log(`[Processor] 提取第 ${i + 1}-${i + batch.length} 篇文章...`);

    try {
      const prompt = buildExtractionPrompt(batch);
      const raw = await callLLM(EXTRACTION_SYSTEM, prompt, 'extraction');
      const parsed = extractJSON(raw);

      if (Array.isArray(parsed)) {
        results.push(...parsed);
      } else {
        console.warn('[Processor] 提取结果非数组，跳过本批');
      }
    } catch (err) {
      console.error(`[Processor] 批次提取失败: ${err.message}`);
    }

    // 避免 API 限流
    if (i + BATCH_SIZE < articles.length) {
      await sleep(1500);
    }
  }

  return results;
}

/**
 * 增量归并到现有时间线
 * @param {string} keyword 关键词
 * @param {Array} newExtracted 新提取事件
 * @param {Object} existingTimeline 现有时间线（可为 null）
 * @returns {Object} 更新后的时间线
 */
async function mergeToTimeline(keyword, newExtracted, existingTimeline) {
  console.log(`[Processor] 归并 ${newExtracted.length} 条新事件到时间线...`);

  const prompt = buildMergePrompt(keyword, newExtracted, existingTimeline);
  const raw = await callLLM(MERGE_SYSTEM, prompt, 'merge');
  const parsed = extractJSON(raw);

  if (!parsed || !parsed.events) {
    throw new Error('时间线归并结果格式错误');
  }

  // 确保字段完整
  parsed.keyword = keyword;
  parsed.lastUpdated = new Date().toISOString();
  parsed.totalEvents = parsed.events.length;
  parsed.createdAt = existingTimeline?.createdAt || new Date().toISOString();

  return parsed;
}

/**
 * 全量重建时间线
 * @param {string} keyword 关键词
 * @param {Array} allArticles 所有历史文章
 * @returns {Object} 完整时间线
 */
async function rebuildTimeline(keyword, allArticles) {
  console.log(`[Processor] 全量重建：共 ${allArticles.length} 篇文章`);

  // 分批提取所有文章
  const allExtracted = await extractArticles(allArticles);
  console.log(`[Processor] 提取完成，共 ${allExtracted.length} 条事件记录`);

  // 全量重建
  const prompt = buildRebuildPrompt(keyword, allExtracted);
  const raw = await callLLM(REBUILD_SYSTEM, prompt, 'rebuild');
  const parsed = extractJSON(raw);

  if (!parsed || !parsed.events) {
    throw new Error('全量重建结果格式错误');
  }

  parsed.keyword = keyword;
  parsed.lastUpdated = new Date().toISOString();
  parsed.totalEvents = parsed.events.length;
  parsed.createdAt = new Date().toISOString();

  return parsed;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { extractArticles, mergeToTimeline, rebuildTimeline };
