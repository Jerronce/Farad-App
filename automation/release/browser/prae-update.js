/* Public update controls only. No account, prompt or payment data is stored here. */
(() => {
  if (!('serviceWorker' in navigator) || !isSecureContext || location.protocol !== 'https:') return;
  let shown = false, applying = false;
  function ready(registration) {
    if (!registration.waiting || shown) return;
    shown = true;
    const panel = document.createElement('aside');
    panel.setAttribute('role','status'); panel.setAttribute('aria-label','Website update');
    Object.assign(panel.style,{position:'fixed',bottom:'1rem',left:'1rem',right:'1rem',maxWidth:'34rem',zIndex:'2147480000',padding:'1rem',background:'#10243a',color:'#fff',border:'1px solid #83d9e8',borderRadius:'1rem',font:'16px/1.5 system-ui'});
    const label=document.createElement('p'); label.textContent='An update is ready. Your account will stay the same. Finish what you are doing before updating.';
    const apply=document.createElement('button'); apply.type='button';apply.textContent='Update now';
    const later=document.createElement('button');later.type='button';later.textContent='Later';
    for(const button of [apply,later])Object.assign(button.style,{minHeight:'44px',padding:'.6rem 1rem',marginRight:'.5rem',cursor:'pointer',color:'#10243a',background:'#fff',border:'2px solid #83d9e8',borderRadius:'.5rem'});
    apply.addEventListener('click',()=>{
      if (!window.confirm('Save any unfinished message or form first. Reload this page to apply the update?')) return;
      if(!registration.waiting)return;
      applying=true;apply.disabled=true;registration.waiting.postMessage({type:'PRAE_APPLY_UPDATE'});
    });
    later.addEventListener('click',()=>panel.remove());
    panel.append(label,apply,later);document.body.append(panel);
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(applying)location.reload();});
  window.addEventListener('load',async()=>{
    try {
      const reg=await navigator.serviceWorker.register('/prae-sw.js',{scope:'/',updateViaCache:'none'});
      ready(reg);reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',()=>{if(reg.waiting)ready(reg);}));
      await reg.update();
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{});});
    } catch { /* Update failure must not interrupt normal use. */ }
  },{once:true});
})();
