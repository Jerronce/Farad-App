// Explicitly scoped security overlay. Never replace rewrites, backend routing,
// auth handler files or another site's headers with a source deployment config.
export function applyFaradPolicy(liveConfig, firebaseConfig) {
  if(firebaseConfig?.hosting?.site!=='farad'||!Array.isArray(liveConfig?.headers))throw Error('Expected the existing Farad site');
  const config=structuredClone(liveConfig);
  const rules=firebaseConfig.hosting.headers.flatMap(rule=>rule.headers.filter(h=>h.key.toLowerCase()==='content-security-policy').map(h=>({glob:rule.source,value:h.value})));
  if(rules.length!==4||new Set(rules.map(r=>r.glob)).size!==4)throw Error('Unexpected security policy scope');
  for(const rule of rules){
    const directives=rule.value.split(';').map(v=>v.trim()),script=directives.find(d=>d.startsWith('script-src '));
    if(!script||script.includes("'unsafe-inline'")||script.includes("'unsafe-eval'")||!directives.includes("script-src-attr 'none'")||!directives.includes("object-src 'none'")||!directives.includes("frame-ancestors 'none'")||!script.includes('https://apis.google.com')||!rule.value.includes('https://checkout.flutterwave.com'))throw Error('Unsafe or incompatible Farad CSP');
  }
  // Preserve every non-CSP header and the order of existing rules. Final explicit
  // CSP-only overrides also cover legacy live configurations with different globs.
  for(const row of config.headers){if(row.headers&&typeof row.headers==='object'){for(const k of Object.keys(row.headers))if(k.toLowerCase()==='content-security-policy')delete row.headers[k];}}
  for(const rule of rules)config.headers.push({glob:rule.glob,headers:{'Content-Security-Policy':rule.value}});
  return config;
}
