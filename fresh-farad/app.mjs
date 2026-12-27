import {blank,normalize,outlineFromPrompt,missingFields,confirmOutline} from './planner.mjs';
const $=id=>document.getElementById(id);
const form=$('review-form'),fields=Object.keys(blank());
const gather=()=>Object.fromEntries(fields.map(name=>[name,form.elements.namedItem(name).value]));
const setFields=plan=>{for(const name of fields)form.elements.namedItem(name).value=plan[name];};
let confirmed=false;
function render(){
 const raw=gather(),plan=normalize(raw),missing=missingFields(raw);
 $('map-from').textContent=plan.pickup||'Pickup point';
 $('map-to').textContent=plan.destination||'Destination';
 $('missing').textContent=missing.length?'Still needed: '+missing.join(', ')+'.':'Ready for your review. Confirm the outline only when these details are correct.';
 $('confirm').disabled=missing.length>0||confirmed;
 $('outline-state').textContent=confirmed?'Confirmed outline':missing.length?'Draft':'Ready to review';
 $('confirmation').hidden=!confirmed;
}
function changed(){confirmed=false;render();}
$('prompt-form').addEventListener('submit',event=>{
 event.preventDefault();
 const result=outlineFromPrompt($('prompt').value,gather());
 setFields(result.plan);$('reply').textContent=result.reply;
 changed();
});
document.querySelectorAll('[data-example]').forEach(button=>button.addEventListener('click',()=>{$('prompt').value=button.dataset.example;$('prompt').focus();}));
form.addEventListener('input',changed);
form.addEventListener('change',changed);
form.addEventListener('submit',event=>{
 event.preventDefault();const result=confirmOutline(gather());
 if(!result.ok){confirmed=false;render();return;}
 confirmed=true;render();
});
$('reset').addEventListener('click',()=>{
 setFields(blank());$('prompt').value='';$('reply').textContent='Start with a journey you want to plan.';changed();$('prompt').focus();
});
setFields(blank());render();
