import recovery from './adapters/prachat-conversation.cjs';
export const VERSION = '2.0.1';
export const COMPANY = {brand:'Prae Technologies',registeredName:'Prae Automation Systems',founder:'Jeremiah Adedurin',supportEmail:'support@praetechnologies.online'};
export const PRODUCTS = Object.freeze({
  'prae-technologies':{name:'Prae Technologies',url:'https://praetechnologies.online',summary:'The public home of Prae Automation Systems: products, developer information and business enquiries.'},
  praehire:{name:'PraeHire',url:'https://praehire.com',summary:'Career tools for resumes and interview preparation. Applications and employer communications require the user’s own review.'},
  farad:{name:'Farad AI',url:'https://farad.praetechnologies.online',summary:'Prompt-first ride, transport and delivery planning. This MCP connection cannot charge, dispatch, book, approve drivers or change trip status.'},
  prachat:{name:'PraChat',url:'https://prachat.praetechnologies.online',summary:'Conversation-first support for stroke survivors and caregivers. Notes, support outlines and reports; not diagnosis, treatment or emergency care.'},
  mexty:{name:'Mexty',url:'https://mexty.praetechnologies.online',summary:'Jerry Adedurin’s public portfolio and conversational public persona. No private assistant memory is available.'}
});
export const SAFETY = 'Only report actions actually returned by a supported API. Never claim a booking, payment, application, notification or clinical assessment. Never access private administrative tools. Current prices and product quotas belong to the product, not this assistant.';
export function routeTask(text){
  if(/\b(stroke|recovery|caregiver|aphasia|check.?in)\b/i.test(text))return 'prachat';
  if(/\b(ride|taxi|trip|driver|transport|deliver|delivery|pickup|truck)\b/i.test(text))return 'farad';
  if(/\b(resume|résumé|career|job|interview|cover letter|hire|hiring)\b/i.test(text))return 'praehire';
  if(/\b(jeremiah|jerry|portfolio|music|mexty|founder)\b/i.test(text))return 'mexty';
  return 'prae-technologies';
}
export function emergency(text){return recovery.emergency(text);}
export const EMERGENCY=recovery.emergencyMessage;

// Keep routing recommendations within the selected product's verified purpose.
export function boundedRoutingReply(reply,task){
  const selected=routeTask(task);if(selected==='prae-technologies')return reply;
  const otherProducts=Object.entries(PRODUCTS).filter(([id])=>id!==selected&&id!=='prae-technologies');
  if(otherProducts.some(([,p])=>reply.toLowerCase().includes(p.name.toLowerCase())))return PRODUCTS[selected].name+' can help with this. '+PRODUCTS[selected].summary+' Open '+PRODUCTS[selected].url+' to continue.';
  return reply;
}

export function mcpCommerceReply(prompt,actor){
  if(!['oauth','api-key'].includes(actor?.mode))return null;
  if(/\b(?:buy|purchase|upgrade|pricing|prices?|subscribe|subscriptions?|token packs?|credit packs?)\b/i.test(prompt))return 'This connector can use features already available to your signed-in account and explain an access limit. It does not sell subscriptions or credits, promote upgrades, or open checkout.';
  return null;
}
