import { serveActionBridge } from "./aw-action-transport.js";
serveActionBridge().catch(error => { document.body.textContent = `Action bridge error: ${error.message}`; });

