import type { Response } from "express";

export function consent(res: Response, request: string, callback: string, scopes: string[]) {
  const destination = new URL(callback);
  const name = destination.hostname === "chatgpt.com" ? "ChatGPT" :
    destination.hostname === "claude.ai" ? "Claude" : "a local app on your computer";
  const permissions = [
    ["mcp:read", "View connected accounts, posts and media"],
    ["mcp:write", "Create, edit and delete drafts"],
    ["mcp:publish", "Publish and schedule posts"],
  ].filter(([scope]) => scopes.includes(scope!)).map(([,label]) => `<li>${label}</li>`).join("");
  res.set({
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    // Keep Origin on the same-site form POST so /approve can verify it.
    "Referrer-Policy": "same-origin",
    "Cache-Control": "no-store",
    "X-Frame-Options": "DENY",
  }).type("html").send(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connect Current Phase</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b0b0c;color:#fafafa;font:16px/1.5 system-ui;display:grid;min-height:100svh;place-items:center}
main{width:min(440px,92vw);padding:26px 8px}b{letter-spacing:-.05em;font-size:22px}small{color:#69bdff;border-left:2px solid #269ef8;padding-left:12px;margin-left:12px}
h1{font-size:26px;letter-spacing:-.04em}li,p{color:#ccc}code,input{background:#19191b;border:1px solid #333;color:white}
code,input,button{padding:13px;width:100%;display:block;border-radius:12px;margin:10px 0 18px;font-size:15px;overflow-wrap:anywhere}
button{color:white;background:linear-gradient(105deg,#207ce5,#008baa);border:none;font-weight:650;cursor:pointer}
</style><main><b>current phase</b><small>Community Edition</small>
<h1>Connect ${name}?</h1><ul>${permissions}</ul>
<p>Continue only if you started this connection. Run this command in the Compose folder on your VPS.</p>
<code>docker compose exec mcp node mcp-server/dist/pair.js</code>
<form method="post" action="/approve"><input type="hidden" name="request" value="${request}">
<label>One-time code<input name="code" type="password" maxlength="43" required autocomplete="off"></label>
<button>Allow access</button></form><p>Close this tab to cancel</p></main></html>`);
}
