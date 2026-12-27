import {mountPreviewAccount} from './preview-auth.mjs';
// This preview never bridges a staging auth result to production developer or operator access.
export async function requireCompanyAccount(){throw Error('Developer account, API metadata, billing and company operator access are disabled in this migration preview.');}
export function companyAccountEpoch(){return 0;}
const host=document.createElement('section');host.id='migration-preview-account';host.className='section is-visible';host.innerHTML='<h2>Preview account</h2><p>Public company showcase only. Protected account, admin and billing access is not available here. The optional target account preview is separate.</p>';
document.querySelector('main')?.append(host);
mountPreviewAccount(host);
function disable(){
 for(const el of document.querySelectorAll('.api-plan-button,.copy-api-key,.rotate-api-key,#api-dashboard-form input,#api-dashboard-form button,.contact-form input,.contact-form textarea,.contact-form button,.beta-form input,.beta-form textarea,.beta-form button')){
  if(!el.disabled)el.disabled=true;el.setAttribute('aria-disabled','true');
 }
 const message=document.querySelector('[data-dashboard-field="message"]');
 if(message&&message.textContent!=='Developer metadata disabled in this migration preview.')message.textContent='Developer metadata disabled in this migration preview.';
}
disable();new MutationObserver(disable).observe(document.querySelector('main')??document.body,{subtree:true,childList:true});
document.addEventListener('submit',event=>{if(event.target.matches?.('.contact-form,.beta-form,#api-dashboard-form')){event.preventDefault();event.stopImmediatePropagation();}},true);
