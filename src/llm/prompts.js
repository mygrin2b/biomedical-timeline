/**
 * src/llm/prompts.js
 * 所有 LLM Prompt 模板
 */

const EXTRACTION_SYSTEM = `你是一位生物医学领域的专业信息分析师，擅长从药物研发、临床试验、监管审批相关文章中提取结构化信息。

你的任务：
1. 仔细阅读提供的文章列表（每篇含标题、摘要、来源）
2. 对每篇文章输出一个结构化 JSON 对象
3. 仅输出合法 JSON 数组，不含任何前言或解释文字
4. 对不确定的字段使用 null，而非猜测
5. chineseSummary 字段必须使用中文

eventType 取值范围（必须从这些中选一个）：
preclinical_result, phase1_result, phase2_result, phase3_result,
regulatory_submission, regulatory_approval, regulatory_rejection,
trial_initiation, trial_completion, trial_termination,
partnership_deal, acquisition, funding, safety_concern,
market_launch, scientific_discovery, guideline_update, other

significance 取值：
- breakthrough: 首创疗法 / 重大OS改善 / 领域范式转变
- high: 重要临床终点达到 / 重要审批事件
- medium: 阳性结果但非首创 / 早期阶段积极数据
- low: 阴性结果 / 中间分析 / 会议摘要预告

输出格式为 JSON 数组，每个元素对应一篇文章：
[
  {
    "articleId": "文章ID",
    "entities": {
      "drugs": [{"name":"", "brandName":null, "mechanismClass":"", "targets":[]}],
      "diseases": [{"name":"", "icdHint":null, "stage":null}],
      "companies": [{"name":"", "role":""}],
      "biomarkers": [],
      "trialIds": []
    },
    "eventType": "",
    "keyDataPoints": {
      "primaryEndpoint": null,
      "sampleSize": null,
      "followUpMonths": null,
      "pValue": null,
      "comparator": null,
      "safetySignal": null
    },
    "eventDate": "YYYY-MM",
    "dateConfidence": "exact|approximate|inferred",
    "significance": "high",
    "significanceReason": "",
    "chineseSummary": ""
  }
]`;

const MERGE_SYSTEM = `你是一位生物医学研究进展追踪专家，负责维护药物研发事件时间线。

你将收到：
1. 新提取的事件列表（来自最新文章）
2. 现有时间线 JSON（可能为空）

你的任务：
1. 语义去重：判断新事件是否与现有时间线某节点属于同一事件 → 若是，合并来源文章，更新数据，不创建新节点
2. 新增节点：真正的新事件创建新节点，插入正确时间位置（events 数组按 date 升序）
3. 关联识别：更新 relatedEventIds，标注因果/递进关系（如 phase2→phase3→approval）
4. 重新生成 summary 总结（中文）
5. 仅输出完整 TimelineSchema JSON，不含任何解释

输出格式：
{
  "keyword": "",
  "lastUpdated": "ISO8601",
  "totalEvents": 0,
  "summary": {
    "overview": "整体进展概述（300字内，中文）",
    "currentStatus": "当前状态一句话",
    "keyMilestones": ["里程碑1", "里程碑2"],
    "outlook": "未来展望（100字内，中文）"
  },
  "events": [
    {
      "id": "evt_001",
      "date": "YYYY-MM-DD",
      "dateDisplay": "YYYY年MM月",
      "title": "事件标题（30字内）",
      "summary": "事件摘要（150字内，中文）",
      "detail": "详细描述（500字内，中文）",
      "eventType": "",
      "phase": "discovery|preclinical|phase1|phase2|phase3|submitted|approved|launched|withdrawn",
      "significance": "breakthrough|high|medium|low",
      "entities": {
        "drugs": [],
        "diseases": [],
        "companies": [],
        "targets": []
      },
      "keyDataPoints": {},
      "sourceArticles": [{"id":"","title":"","source":"","url":"","publishedAt":""}],
      "relatedEventIds": [],
      "tags": [],
      "createdAt": "ISO8601",
      "updatedAt": "ISO8601"
    }
  ]
}`;

const REBUILD_SYSTEM = `你是一位生物医学研究进展追踪专家，负责从大量原始文章中重新构建完整的药物研发事件时间线。

你将收到关键词和一批文章（已提取的结构化信息）。

你的任务：
1. 将所有事件按时间排序，合并同一事件的多篇报道
2. 识别事件之间的因果关系链（如临床前→1期→2期→申报→批准）
3. 为整条时间线生成连贯的中文叙事总结
4. 输出完整 TimelineSchema JSON（与 merge 任务格式相同）

重点：历史事件之间的关联关系（relatedEventIds）要尽可能完整。`;

function buildExtractionPrompt(articles) {
  const articleList = articles.map((a, i) =>
    `--- 文章 ${i + 1} (ID: ${a.id}) ---\n` +
    `来源: ${a.source} (${a.sourceType})\n` +
    `标题: ${a.title}\n` +
    `发表时间: ${a.publishedAt}\n` +
    `摘要: ${a.abstract || '（无摘要）'}\n`
  ).join('\n');

  return `请对以下 ${articles.length} 篇文章提取结构化信息：\n\n${articleList}`;
}

function buildMergePrompt(keyword, newEvents, existingTimeline) {
  return `关键词：${keyword}\n\n` +
    `【新提取的事件列表】\n${JSON.stringify(newEvents, null, 2)}\n\n` +
    `【现有时间线】\n${JSON.stringify(existingTimeline || { keyword, events: [] }, null, 2)}`;
}

function buildRebuildPrompt(keyword, allExtracted) {
  return `关键词：${keyword}\n\n` +
    `【全部提取事件（共 ${allExtracted.length} 条）】\n` +
    JSON.stringify(allExtracted, null, 2);
}

module.exports = {
  EXTRACTION_SYSTEM,
  MERGE_SYSTEM,
  REBUILD_SYSTEM,
  buildExtractionPrompt,
  buildMergePrompt,
  buildRebuildPrompt,
};
