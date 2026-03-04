// fetchers/clinicaltrials.js - ClinicalTrials.gov API v2
const axios = require('axios');
const CT_BASE = 'https://clinicaltrials.gov/api/v2';

async function fetchArticles(keyword, options) {
  options = options || {};
  const maxResults = options.maxResults || 20;
  try {
    const resp = await axios.get(CT_BASE + '/studies', {
      params: { 'query.term': keyword, pageSize: maxResults, format: 'json',
        fields: 'NCTId,BriefTitle,OfficialTitle,BriefSummary,OverallStatus,StartDate,LastUpdatePostDate,LeadSponsorName,Condition,InterventionName,Phase' },
      timeout: 15000,
    });
    const studies = resp.data && resp.data.studies;
    if (!studies || !studies.length) return [];
    return studies.map(normalizeStudy).filter(Boolean);
  } catch(e) {
    console.error('[ClinicalTrials] error:', e.message);
    return [];
  }
}

function normalizeStudy(study) {
  try {
    const p = study.protocolSection || {};
    const id = p.identificationModule || {};
    const desc = p.descriptionModule || {};
    const status = p.statusModule || {};
    const sponsor = p.sponsorCollaboratorsModule || {};
    const cond = p.conditionsModule || {};
    const interv = p.armsInterventionsModule || {};
    const design = p.designModule || {};
    const nctId = id.nctId || '';
    const title = id.briefTitle || id.officialTitle || '';
    if (!nctId || !title) return null;
    const overallStatus = status.overallStatus || '';
    const lastUpdate = (status.lastUpdatePostDateStruct && status.lastUpdatePostDateStruct.date) || '';
    const startDate = (status.startDateStruct && status.startDateStruct.date) || '';
    const conditions = cond.conditions || [];
    const interventions = (interv.interventions || []).map(i => i.name).filter(Boolean);
    const phases = design.phases || [];
    const leadSponsor = (sponsor.leadSponsor && sponsor.leadSponsor.name) || '';
    const abstract = (desc.briefSummary || '').slice(0, 600);
    return {
      id: 'ct_' + nctId, source: 'ClinicalTrials.gov', sourceType: 'clinical_trial',
      title: '[' + overallStatus + '] ' + title, abstract,
      url: 'https://clinicaltrials.gov/study/' + nctId,
      publishedAt: lastUpdate || startDate || new Date().toISOString().slice(0, 10),
      trialId: nctId, conditions, interventions, phases, leadSponsor,
      fetchedAt: new Date().toISOString(),
    };
  } catch(e) { return null; }
}

module.exports = { fetchArticles, name: 'ClinicalTrials.gov', sourceType: 'clinical_trial' };
