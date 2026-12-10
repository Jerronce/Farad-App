// Supabase terminates public TLS and hands the worker an internal HTTP URL.
// Map that trusted platform boundary to the configured public origin. Never
// derive the authority from a caller-controlled Host/Forwarded header. Browser
// Origin, authorization, method, path, query and cancellation stay unchanged.
export function platformRequest(request){
  const incoming=new URL(request.url),publicUrl=new URL('https://ghilioncpsqcaixzppid.supabase.co');
  publicUrl.pathname=incoming.pathname;publicUrl.search=incoming.search;
  return new Request(publicUrl,{method:request.method,headers:request.headers,signal:request.signal,...(['GET','HEAD'].includes(request.method)?{}:{body:request.body,duplex:'half'})});
}
