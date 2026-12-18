import {getWorkspace,getDetail} from "./app.js";
export function registerActions(actions){
 actions.register({name:"read_workspace",description:"Read the current workspace profile, public sample/visitor-imported titles, source statuses and selected listing ID. Always read before referring to workspace records.",effect:"read",inputSchema:{type:"object",properties:{},additionalProperties:false},execute:()=>getWorkspace()});
 actions.register({name:"read_opportunity",description:"Read the selected opportunity's public details, source, capability-overlap heuristic, review flags, and checklist. Use only an ID returned by read_workspace.",effect:"read",inputSchema:{type:"object",properties:{id:{type:"string",description:"Exact opportunity ID"}},required:["id"],additionalProperties:false},execute:args=>getDetail(args.id)});
}
