export const capabilities = ["Cloud & infrastructure","Microsoft 365","Engineering technology","Cybersecurity","Technical documentation","Digital accessibility"];
export const samples = [
{ id:"DEMO-001",title:"Cloud inventory and infrastructure assessment",agency:"Fictional regional water authority",location:"Central Virginia",due:"2027-01-20",tags:["Cloud & infrastructure","Technical documentation"],swam:false,requirements:["Inventory of cloud and on-premises resources","Written assessment and prioritized remediation roadmap","Two recent references","Confirm scope, data access and security expectations"],summary:"Assess an organization's infrastructure and deliver an inventory, risk register and modernization roadmap."},
{ id:"DEMO-002",title:"Microsoft 365 migration and staff enablement",agency:"Fictional municipal government",location:"Northern Virginia",due:"2027-01-22",tags:["Microsoft 365","Technical documentation","Cybersecurity"],swam:true,requirements:["SharePoint and Teams migration plan","Role-based training materials","Security and data-retention plan","Example of prior M365 delivery","Verify the notice's certification requirements"],summary:"Migrate shared documents and train staff on Microsoft 365 collaboration, retention and security."},
{ id:"DEMO-003",title:"Engineering document management support",agency:"Fictional transportation agency",location:"Virginia / hybrid",due:"2027-02-03",tags:["Engineering technology","Technical documentation"],swam:false,requirements:["ProjectWise or equivalent administration experience","CAD document workflow documentation","Support coverage and escalation plan","Confirm any vendor-specific qualifications"],summary:"Support engineering information workflows, workspace diagnostics, project filing and document controls."},
{ id:"DEMO-004",title:"Cybersecurity baseline and incident response planning",agency:"Fictional public utility",location:"Remote",due:"2027-02-05",tags:["Cybersecurity","Cloud & infrastructure"],swam:false,requirements:["Inventory and scope confirmation","Baseline assessment and incident response plan","Confirm applicable framework and control requirements","Evidence of relevant experience"],summary:"Develop a defensible baseline and incident response playbook for a public utility."},
{ id:"DEMO-005",title:"Accessible digital archives pilot",agency:"Fictional public university",location:"Virginia",due:"2027-02-11",tags:["Digital accessibility","Technical documentation"],swam:true,requirements:["Sample accessibility remediation workflow","Metadata and quality-assurance plan","Training and knowledge transfer","Verify certification and accessibility criteria"],summary:"Prepare a pilot to make historical documents searchable and accessible while preserving source metadata."}
].map(x=>({...x,source:"Fictional demonstration — not a real opportunity",imported:false}));
export const defaults=["Cloud & infrastructure","Microsoft 365","Engineering technology","Technical documentation"];
export function analyze(opportunity,profile){
 const matched=opportunity.tags.filter(c=>profile.capabilities.includes(c));
 const missing=opportunity.tags.filter(c=>!profile.capabilities.includes(c));
 const overlap=opportunity.tags.length?Math.round(matched.length/opportunity.tags.length*100):0;
 const flags=[];
 if(missing.length) flags.push("Capability gaps: "+missing.join(", ")+". Verify delivery capacity or teaming.");
 if(opportunity.swam&&!profile.swam) flags.push("Sample certification consideration: SWaM not selected. Confirm whether certification is mandatory.");
 if(opportunity.imported) flags.push("Imported notice: classification is user-selected; requirements have not been independently verified.");
 else flags.push("Fictional demo record — no actual bid is open.");
 if(!opportunity.due) flags.push("Submission deadline missing. Verify it on the official notice.");
 else flags.push("Confirm exact deadline time, time zone, amendments and submission method.");
 flags.push("Verify mandatory eligibility, contract terms, insurance, registrations and staffing before a bid/no-bid decision.");
 return {matched,missing,overlap,flags,decision:matched.length?(missing.length?"Investigate capability gaps":"Review for potential pursuit"):"Low capability overlap — review or pass",checklist:["Read the full notice and all amendments","Verify eligibility and mandatory requirements","Confirm technical capacity, staffing and references","Validate pricing, schedule, and submission instructions","Document human bid/no-bid decision"]};
}
export function sanitizeImport(input){
 const val=k=>String(input[k]||"").trim();
 const title=val("title"),agency=val("agency"),location=val("location"),cat=val("category"),url=new URL(val("url")),requirements=val("requirements"),due=val("due");
 if(url.protocol!=="https:"||url.username||url.password)throw Error("Use an HTTPS public notice link, without credentials.");
 if(!title||!agency||!location||!requirements||!capabilities.includes(cat))throw Error("Complete the required fields.");
 if(title.length>160||agency.length>160||location.length>100||requirements.length>12000||url.href.length>500)throw Error("One or more fields exceed the listed limits.");
 if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due))throw Error("Use a valid date.");
 return {id:"IMPORT-"+globalThis.crypto.randomUUID().slice(0,8),title,agency,location,due:due||null,tags:[cat],requirements:[],summary:requirements,source:url.href,swam:false,imported:true};
}
