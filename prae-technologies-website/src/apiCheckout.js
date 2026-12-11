export function hostedCheckoutUrl(value){
  try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password&&/(^|\.)(?:flutterwave\.com|dev-flutterwave\.com)$/.test(url.hostname))return url.href;}catch{}
  return null;
}

// Build account-owned payment controls with text nodes; never trust provider HTML.
export function renderPendingCheckouts(container,orders,onVerify){
  container.replaceChildren();
  for(const order of orders||[]){
    const row=document.createElement('p'),label=document.createElement('span');
    label.textContent=`Unfinished ${order.plan_name||order.plan_id} checkout (${order.currency||'USD'} ${order.amount??''}). `;row.append(label);
    const url=hostedCheckoutUrl(order.payment_link);
    if(url){const link=document.createElement('a');link.className='button small';link.href=url;link.textContent='Continue payment';row.append(link);}
    const button=document.createElement('button');button.className='button small ghost';button.type='button';button.textContent='I have paid — check payment';
    button.onclick=()=>onVerify(order.reference);row.append(button);container.append(row);
  }
}
