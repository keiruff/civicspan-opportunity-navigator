const status=document.getElementById("assistant-status");
const base=new URL("./",import.meta.url).href;
try{
 const {boot}=await import("./aw-index.js");
 const {engine}=await boot("#agent-app",{originUrl:base,sandboxWorkerUrl:new URL("aw-sandbox-worker.js",base).href});
 status.textContent=engine.byokKey&&engine.byokKey!=="demo"?"Live agent workspace ready. Review provider settings before sharing data.":"Reference runtime loaded. Open AI model settings to connect a provider and start agent conversations.";
}catch(e){status.textContent="The AI runtime could not start. The independent readiness workspace above remains usable.";console.error("Agent startup:",e)}
