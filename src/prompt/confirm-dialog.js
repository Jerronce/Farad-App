export function confirmAction(message){return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.className='account-settings-dialog';dialog.innerHTML='<h2>Check before continuing</h2><p data-message></p><button type="button" data-confirm>Yes, continue</button><button type="button" data-cancel>Go back</button>';
 dialog.querySelector('[data-message]').textContent=message;
 let done=false;const finish=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value);};
 dialog.querySelector('[data-confirm]').onclick=()=>finish(true);dialog.querySelector('[data-cancel]').onclick=()=>finish(false);dialog.oncancel=event=>{event.preventDefault();finish(false);};document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-cancel]').focus();
});}
