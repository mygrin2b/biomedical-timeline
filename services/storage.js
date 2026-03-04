// services/storage.js
const fs   = require('fs');
const path = require('path');
const BASE = path.join(__dirname, '..', 'data');
const RAW  = path.join(BASE, 'raw');
const TL   = path.join(BASE, 'timelines');
const EXP  = path.join(BASE, 'exports');
function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function slug(kw) { return kw.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '_').slice(0, 80); }
function appendArticles(keyword, articles) {
  const dir = path.join(RAW, slug(keyword)); ensureDir(dir);
  fs.appendFileSync(path.join(dir,'articles.jsonl'), articles.map(a=>JSON.stringify(a)).join('\n')+'\n','utf8');
}
function loadAllArticles(keyword) {
  const file = path.join(RAW, slug(keyword), 'articles.jsonl');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file,'utf8').split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch(e) { return null; } }).filter(Boolean);
}
function loadArticleIds(keyword) {
  const file = path.join(RAW, slug(keyword), 'seen_ids.json');
  if (!fs.existsSync(file)) return new Set();
  try { return new Set(JSON.parse(fs.readFileSync(file,'utf8'))); } catch(e) { return new Set(); }
}
function saveArticleIds(keyword, idSet) {
  const dir = path.join(RAW, slug(keyword)); ensureDir(dir);
  fs.writeFileSync(path.join(dir,'seen_ids.json'), JSON.stringify([...idSet]),'utf8');
}
function appendFetchLog(keyword, entry) {
  const dir = path.join(RAW, slug(keyword)); ensureDir(dir);
  fs.appendFileSync(path.join(dir,'fetch_log.jsonl'), JSON.stringify(entry)+'\n','utf8');
}
function saveTimeline(keyword, timeline) {
  const dir = path.join(TL, slug(keyword)); ensureDir(dir);
  fs.writeFileSync(path.join(dir,'timeline.json'), JSON.stringify(timeline,null,2),'utf8');
  const snapDir = path.join(dir,'snapshots'); ensureDir(snapDir);
  const snapFile = path.join(snapDir, new Date().toISOString().slice(0,10)+'.json');
  fs.writeFileSync(snapFile, JSON.stringify(timeline,null,2),'utf8');
}
function loadTimeline(keyword) {
  const file = path.join(TL, slug(keyword), 'timeline.json');
  if (!fs.existsSync(file)) return null;
  try { return JSON.parse(fs.readFileSync(file,'utf8')); } catch(e) { return null; }
}
function listKeywords() {
  ensureDir(RAW);
  return fs.readdirSync(RAW).filter(d => fs.statSync(path.join(RAW,d)).isDirectory());
}
function getStats(keywordSlug) {
  const rawDir=path.join(RAW,keywordSlug), tlFile=path.join(TL,keywordSlug,'timeline.json'), logFile=path.join(rawDir,'fetch_log.jsonl');
  let articleCount=0, lastFetch=null, eventCount=0, lastUpdated=null;
  const artFile=path.join(rawDir,'articles.jsonl');
  if (fs.existsSync(artFile)) articleCount=fs.readFileSync(artFile,'utf8').split('\n').filter(Boolean).length;
  if (fs.existsSync(logFile)) { const lines=fs.readFileSync(logFile,'utf8').split('\n').filter(Boolean); if (lines.length) try { lastFetch=JSON.parse(lines[lines.length-1]).time; } catch(e) {} }
  if (fs.existsSync(tlFile)) { try { const tl=JSON.parse(fs.readFileSync(tlFile,'utf8')); eventCount=(tl.events||[]).length; lastUpdated=tl.lastUpdated||null; } catch(e) {} }
  return { keyword:keywordSlug, articleCount, eventCount, lastFetch, lastUpdated };
}
const SIG_ICON={breakthrough:'🏆',high:'⭐⭐⭐',medium:'⭐⭐',low:'⭐'};
const PHASE_CN={discovery:'基础发现',preclinical:'临床前',phase1:'I期',phase2:'II期',phase3:'III期',submitted:'递交审批',approved:'已获批',launched:'已上市',withdrawn:'撤市'};
const TYPE_CN={preclinical_result:'临床前结果',phase1_result:'I期结果',phase2_result:'II期结果',phase3_result:'III期结果',regulatory_submission:'递交申请',regulatory_approval:'监管批准',regulatory_rejection:'监管拒绝',trial_initiation:'试验启动',trial_completion:'试验完成',trial_termination:'试验终止',partnership_deal:'合作交易',acquisition:'并购',funding:'融资',safety_concern:'安全性问题',market_launch:'上市销售',scientific_discovery:'科学发现',guideline_update:'指南更新',other:'其他'};
function exportMarkdown(keyword, timeline) {
  const date=new Date().toISOString().slice(0,10), dir=path.join(EXP,slug(keyword)); ensureDir(dir);
  const file=path.join(dir,'timeline_'+date+'.md'), s=timeline.summary||{};
  const events=(timeline.events||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  let md=`# ${keyword} — 事件时间线\n> 最后更新：${(timeline.lastUpdated||date).slice(0,10)} | 共 ${events.length} 个事件节点\n\n---\n\n## 总览\n\n${s.overview||'暂无总览'}\n\n**当前状态**：${s.currentStatus||'—'}\n\n`;
  if (s.keyMilestones&&s.keyMilestones.length) { md+='**关键里程碑**：\n'; s.keyMilestones.forEach(m=>{ md+=`- ${m}\n`; }); md+='\n'; }
  if (s.outlook) md+=`**未来展望**：${s.outlook}\n\n`;
  md+='---\n\n## 事件时间线\n\n';
  for (const ev of events) {
    const ents=ev.entities||{}, kd=ev.keyDataPoints||{};
    md+=`### ${SIG_ICON[ev.significance]||'•'} ${ev.dateDisplay||ev.date} · ${ev.title}\n\n`;
    md+=`**类型**：${TYPE_CN[ev.eventType]||ev.eventType||''}`;
    if (ev.phase) md+=` | **阶段**：${PHASE_CN[ev.phase]||ev.phase}`;
    md+='\n\n';
    if (ents.drugs&&ents.drugs.length) md+=`**药物**：${ents.drugs.join('、')}\n\n`;
    if (ents.diseases&&ents.diseases.length) md+=`**适应症**：${ents.diseases.join('、')}\n\n`;
    if (ents.companies&&ents.companies.length) md+=`**公司**：${ents.companies.join('、')}\n\n`;
    md+=`${ev.summary||ev.detail||''}\n\n`;
    const kdParts=[];
    if (kd.primaryEndpoint) kdParts.push(kd.primaryEndpoint);
    if (kd.sampleSize) kdParts.push(`n=${kd.sampleSize}`);
    if (kd.pValue) kdParts.push(kd.pValue);
    if (kdParts.length) md+=`**关键数据**：${kdParts.join('，')}\n\n`;
    if (ev.sourceArticles&&ev.sourceArticles.length) md+=`**来源**：${ev.sourceArticles.slice(0,3).map(s=>`[${s.source}, ${(s.publishedAt||'').slice(0,7)}](${s.url})`).join(' | ')}\n\n`;
    if (ev.tags&&ev.tags.length) md+=`**标签**：${ev.tags.map(t=>'`'+t+'`').join(' ')}\n\n`;
    md+='---\n\n';
  }
  fs.writeFileSync(file,md,'utf8'); return file;
}
function exportCSV(keyword, timeline) {
  const date=new Date().toISOString().slice(0,10), dir=path.join(EXP,slug(keyword)); ensureDir(dir);
  const file=path.join(dir,'timeline_'+date+'.csv');
  const header='date,dateDisplay,title,eventType,phase,significance,drugs,diseases,companies,primaryEndpoint,sampleSize,pValue,summary,sourceCount,mainSourceUrl\n';
  const events=(timeline.events||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const rows=events.map(ev=>{
    const ents=ev.entities||{},kd=ev.keyDataPoints||{};
    return [ev.date||'',ev.dateDisplay||'',ev.title||'',ev.eventType||'',ev.phase||'',ev.significance||'',(ents.drugs||[]).join(';'),(ents.diseases||[]).join(';'),(ents.companies||[]).join(';'),kd.primaryEndpoint||'',kd.sampleSize||'',kd.pValue||'',(ev.summary||'').replace(/"/g,'""'),(ev.sourceArticles||[]).length,(ev.sourceArticles&&ev.sourceArticles[0]&&ev.sourceArticles[0].url)||''].map(v=>`"${v}"`).join(',');
  });
  fs.writeFileSync(file,'\uFEFF'+header+rows.join('\n'),'utf8'); return file;
}
module.exports = { appendArticles, loadAllArticles, loadArticleIds, saveArticleIds, appendFetchLog, saveTimeline, loadTimeline, listKeywords, getStats, exportMarkdown, exportCSV, slug };
