#!/usr/bin/env node
// Read-only federal award market research. No external requests unless --live is supplied.
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const ENDPOINT = 'https://api.usaspending.gov/api/v2/search/spending_by_award/';
export const DEFAULT_NAICS = ['541511','541512','541513','541519','423430'];
export const DEFAULT_STATES = ['VA','MD','DC','PA'];
const FIELDS = ['Award ID','Recipient Name','Recipient UEI','Awarding Agency','Awarding Sub Agency',
  'Description','Start Date','End Date','Award Amount','NAICS','PSC','Place of Performance State Code'];
const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const clean = v => typeof v === 'string' && v.trim() ? v.trim() : null;
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v ? v : null;
const finite = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
export function defaults(now = new Date()) {
  const end = now.toISOString().slice(0,10);
  const start = new Date(now); start.setUTCFullYear(start.getUTCFullYear()-1);
  return { states: [...DEFAULT_STATES], naics: [...DEFAULT_NAICS], start:start.toISOString().slice(0,10), end, maxPages:2, limit:50 };
}
export function validate(options) {
  const o = {...defaults(),...options};
  if (!Array.isArray(o.states) || !o.states.length || o.states.length > 10 || o.states.some(x=>!STATES.has(x))) throw Error('Use 1–10 valid US state abbreviations.');
  if (!Array.isArray(o.naics) || !o.naics.length || o.naics.length > 15 || o.naics.some(x=>!/^\d{6}$/.test(x))) throw Error('Use 1–15 six-digit NAICS codes.');
  if (!date(o.start) || !date(o.end) || o.start > o.end) throw Error('Provide valid YYYY-MM-DD dates in chronological order.');
  if (!Number.isInteger(o.maxPages) || o.maxPages<1 || o.maxPages>5 || !Number.isInteger(o.limit) || o.limit<1 || o.limit>50) throw Error('Maximum 5 pages of up to 50 awards.');
  return {...o,states:[...new Set(o.states)],naics:[...new Set(o.naics)]};
}
export function buildRequest(options, page=1) {
  const o=validate(options);
  if (!Number.isInteger(page)||page<1||page>o.maxPages) throw Error('Invalid page.');
  return {
    filters:{time_period:[{start_date:o.start,end_date:o.end}],award_type_codes:['A','B','C','D'],
      place_of_performance_locations:o.states.map(state=>({country:'USA',state})),
      naics_codes:{require:o.naics}},
    fields:[...FIELDS],page,limit:o.limit,sort:'Award Amount',order:'desc',subawards:false
  };
}
export function normalize(row) {
  if (!row || typeof row !== 'object') throw Error('Unexpected award record.');
  const id=clean(row.generated_internal_id);
  if (!id) throw Error('Award lacks a source identifier; report abandoned to avoid ambiguous evidence.');
  const amount=finite(row['Award Amount']);
  return {source:'USAspending.gov',recordType:'historical_federal_prime_award',id,awardId:clean(row['Award ID']),
    sourceUrl:'https://www.usaspending.gov/award/'+encodeURIComponent(id),
    recipient:clean(row['Recipient Name']),recipientUEI:clean(row['Recipient UEI']),
    agency:clean(row['Awarding Agency']),subAgency:clean(row['Awarding Sub Agency']),
    description:clean(row.Description),startDate:date(row['Start Date']),endDate:date(row['End Date']),
    reportedAwardAmountUSD:amount,naics:row.NAICS??null,psc:row.PSC??null,
    performanceState:row['Place of Performance State Code']??null,
    opportunityStatus:'not_an_open_solicitation'};
}
export function summarize(records) {
  const partners=new Map();
  for (const r of records) {
    if (!r.recipient) continue;
    const key=r.recipientUEI ? 'uei:'+r.recipientUEI : 'name:'+r.recipient.toUpperCase();
    if (!partners.has(key)) partners.set(key,{recipient:r.recipient,recipientUEI:r.recipientUEI,awardCount:0,agencies:new Set(),exampleAwardUrls:[],latestReportedEndDate:null});
    const p=partners.get(key); p.awardCount++;
    if(r.agency)p.agencies.add(r.agency);
    if(p.exampleAwardUrls.length<3)p.exampleAwardUrls.push(r.sourceUrl);
    if(r.endDate && (!p.latestReportedEndDate||r.endDate>p.latestReportedEndDate))p.latestReportedEndDate=r.endDate;
  }
  return [...partners.values()].map(p=>({...p,agencies:[...p.agencies].sort(),nextAction:'Verify recipient, capability fit and supplier contact via official sources; confirm actual subcontracting need.'})).sort((a,b)=>b.awardCount-a.awardCount||a.recipient.localeCompare(b.recipient));
}
export async function research(options, {fetchImpl=globalThis.fetch, now=()=>new Date()}={}) {
  const o=validate(options); let hasNext=true, page=1; const seen=new Map(), messages=[];
  while(hasNext&&page<=o.maxPages){
    const response=await fetchImpl(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(buildRequest(o,page)),signal:AbortSignal.timeout(20000),redirect:'error'});
    if(!response.ok)throw Error('USAspending returned HTTP '+response.status+'; no report saved.');
    const data=await response.json();
    if(!Array.isArray(data.results)||data.results.length>o.limit||data.page_metadata?.page!==page||typeof data.page_metadata?.hasNext!=='boolean')throw Error('Unexpected USAspending response; no report saved.');
    for(const row of data.results){ const r=normalize(row); if(!seen.has(r.id))seen.set(r.id,r); }
    if(Array.isArray(data.messages)) messages.push(...data.messages.filter(x=>typeof x==='string'));
    hasNext=data.page_metadata.hasNext;
    if(hasNext&&!data.results.length)throw Error('Inconsistent pagination; no report saved.');
    page++;
  }
  const records=[...seen.values()];
  return {schema:'civicspan.award-intelligence.v1',mode:'live_public_market_research',retrievedAt:now().toISOString(),source:ENDPOINT,
    filters:{states:o.states,naics:o.naics,start:o.start,end:o.end},pagesFetched:page-1,hasMoreResults:hasNext,recordCount:records.length,
    caveat:'Bounded historical award sample, not active solicitations, guaranteed recompetes, company revenue or verified subcontract leads. Award amounts and end dates can change.',
    sourceMessages:messages,records,recipientResearch:summarize(records)};
}
export function parseArgs(args) {
  const o=defaults();let live=false,out=null,help=false;
  for(let i=0;i<args.length;i++){
    const a=args[i]; if(a==='--live'){live=true;continue;} if(a==='--help'){help=true;continue;}
    const v=args[++i]; if(!v||v.startsWith('--'))throw Error('Missing value for '+a);
    if(a==='--states')o.states=v.toUpperCase().split(',').map(x=>x.trim());
    else if(a==='--naics')o.naics=v.split(',').map(x=>x.trim());
    else if(a==='--start')o.start=v;else if(a==='--end')o.end=v;
    else if(a==='--pages')o.maxPages=Number(v);else if(a==='--limit')o.limit=Number(v);
    else if(a==='--out')out=v;else throw Error('Unknown option '+a);
  }
  return {options:validate(o),live,out,help};
}
export async function main(args=process.argv.slice(2)){
  const {options,live,out,help}=parseArgs(args);
  if(help){console.log('node tools/award-intelligence.mjs [--live] [--states VA,MD,DC,PA] [--naics 541511,541512,541513,541519,423430] [--start YYYY-MM-DD] [--end YYYY-MM-DD] [--pages 2] [--limit 50] [--out awards.json]\nDefault: dry run, no network. --live queries public award records only. Output files are never overwritten.');return;}
  const report=live?await research(options):{mode:'dry_run_NO_NETWORK',endpoint:ENDPOINT,maxPages:options.maxPages,request:buildRequest(options),note:'Add --live to fetch records. No award results were obtained.'};
  const result=JSON.stringify(report,null,2)+'\n';
  if(out){await writeFile(out,result,{flag:'wx'});console.error('Saved '+out);} else process.stdout.write(result);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(e=>{console.error('Award research stopped: '+e.message);process.exitCode=1;});
}
