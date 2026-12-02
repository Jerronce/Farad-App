// Email delivery and account checks stay with Firebase. No anonymous profile lookup.
export function openPasswordReset({email='',send}) {
  const previous=document.activeElement;
  const dialog=document.createElement('dialog');
  dialog.className='reset-dialog';
  dialog.setAttribute('aria-labelledby','reset-title');
  dialog.innerHTML='<form class="stack-form" id="reset-password-form"><h2 id="reset-title">Reset your password</h2><p>Enter the email you used to join Farad. If you joined with Google, you can also use Continue with Google.</p><label for="reset-email">Your email<input id="reset-email" type="email" autocomplete="email" required></label><p data-reset-status role="status" aria-live="polite"></p><button class="button primary" type="submit">Send reset link</button><button class="button secondary" type="button" data-reset-close>Back to login</button></form>';
  const close=()=>{dialog.close?.();dialog.remove();if(previous?.isConnected)previous.focus();else document.querySelector('#forgot-password')?.focus();};
  dialog.querySelector('#reset-email').value=email;
  dialog.querySelector('[data-reset-close]').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.querySelector('form').addEventListener('submit',async event=>{
    event.preventDefault();const button=dialog.querySelector('[type=submit]'),status=dialog.querySelector('[data-reset-status]');if(button.disabled)return;
    button.disabled=true;status.textContent='Please wait…';
    try{await send(dialog.querySelector('#reset-email').value.trim());status.textContent='If you have a Farad account with this email, we will send a reset link. Check your inbox and spam folder.';}
    catch{status.textContent='We could not send the request just now. Check your email and try again.';}
    finally{button.disabled=false;}
  });
  document.body.append(dialog);
  if(typeof dialog.showModal==='function')dialog.showModal();else{dialog.setAttribute('open','');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');}
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}if(event.key==='Tab'){const items=[...dialog.querySelectorAll('input,button')].filter(x=>!x.disabled);const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
  dialog.querySelector('#reset-email').focus();
  return {close};
}
