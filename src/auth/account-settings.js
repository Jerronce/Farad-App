import {faradRequest} from '../services/farad-api.js';
import {auth,loadAccountRecord,updateAccountRecord,linkSocialAccount,subscribeToAuth,saveOwnAccountDetails} from '../config/firebase.js';
import config from './provider-config.json';
import {configuredProviders,providerDetails,internationalPhone,socialAuthMessage} from './social-providers.js';

// Contact information is not proof of phone ownership. Only Firebase's linked,
// verified phone credential can ever be used as an authentication identity.
export async function openAccountSettings(){
 if(!auth?.currentUser)throw Error('Sign in to open Settings.');
 const uid=auth.currentUser.uid,account=await loadAccountRecord(uid);
 if(!account)throw Error('Your account could not be loaded. Please sign in again.');
 const dialog=document.createElement('dialog');dialog.className='account-settings-dialog';
 dialog.setAttribute('aria-labelledby','account-settings-title');
 dialog.innerHTML='<h2 id="account-settings-title">Settings</h2><form id="account-profile-form"><label for="account-name">Your name</label><input id="account-name" autocomplete="name" maxlength="70" required><label for="account-email">Your email</label><input id="account-email" type="email" autocomplete="email" required><p>We will ask you to verify a new email. Your trips and plan stay with you.</p><button type="submit">Save account details</button></form><form id="account-contact-form"><label for="account-phone">Contact phone number</label><input id="account-phone" type="tel" autocomplete="tel" maxlength="24" placeholder="+234…"><p>This is optional. Include your country code. Saving a contact number does not verify it or turn on phone login.</p><button type="submit" class="button primary">Save number</button></form><h3>Sign-in methods</h3><p id="linked-methods"></p><div id="link-providers"></div><p id="phone-login-status"></p><p role="status" id="account-settings-status"></p><button type="button" class="button" id="close-account-settings">Close</button>';
 document.body.append(dialog);
 const find=id=>dialog.querySelector('#'+id),message=text=>{find('account-settings-status').textContent=text;};
 find('account-name').value=account.fullName||auth.currentUser.displayName||'';find('account-email').value=auth.currentUser.email||'';find('account-profile-form').onsubmit=async event=>{event.preventDefault();try{if(auth.currentUser?.uid!==uid)throw Error('Sign in again.');message(await saveOwnAccountDetails({name:find('account-name').value,email:find('account-email').value}));}catch(error){message(error.code==='auth/requires-recent-login'?'Sign out and sign in again before changing your email.':'Your details could not be saved. Please check them and try again.');}};
 find('account-phone').value=account.phone||'';
 const linked=()=>{find('linked-methods').textContent='Connected: '+auth.currentUser.providerData.map(p=>p.providerId==='password'?'Email and password':p.providerId.replace('.com','')).join(', ');};linked();
 find('phone-login-status').textContent=config.phoneLoginEnabled?'Phone login requires a verified number linked to this same account.':'Phone login is not available yet. Your existing email and Google sign-in still work.';
 for(const name of configuredProviders(config)){
  const provider=providerDetails(name);
  const button=document.createElement('button');button.type='button';button.className='button secondary';button.textContent='Connect '+provider.label;
  button.disabled=auth.currentUser.providerData.some(p=>p.providerId===provider.id);
  button.onclick=async()=>{button.disabled=true;try{await linkSocialAccount(name);if(auth.currentUser?.uid!==uid)throw Error('Your session changed.');linked();message(provider.label+' connected to your existing account.');}catch(e){button.disabled=false;message(socialAuthMessage(e));}};
  find('link-providers').append(button);
 }
 find('account-contact-form').onsubmit=async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('button');button.disabled=true;
  try{if(auth.currentUser?.uid!==uid)throw Error('Your session changed. Sign in again.');const value=find('account-phone').value.trim();const phone=value?internationalPhone(value):'';await updateAccountRecord(account.role==='driver'?'drivers':'users',uid,{phone});message('Contact number saved. Your sign-in and plan are unchanged.');}
  catch{message('The number could not be saved. Include + and your country code, then try again.');}
  finally{button.disabled=false;}
 };
 if(account.role==='driver'){
 const panel=document.createElement('fieldset');panel.innerHTML='<legend>Your public driver profile</legend><p>Only approved drivers with completed real trips appear. Practice trips never count. Sharing is optional.</p><label><input type="checkbox" data-share-name> Show my name and completed-trip count</label><label><input type="checkbox" data-share-photo> Include my sign-in profile photo</label><button type="button" data-save-public>Save sharing choice</button>';dialog.querySelector('#account-settings-status').before(panel);
 panel.querySelector('[data-share-name]').checked=account.publicProfile?.enabled===true;panel.querySelector('[data-share-photo]').checked=Boolean(account.publicProfile?.photoUrl);
 panel.querySelector('[data-save-public]').onclick=async event=>{event.currentTarget.disabled=true;try{if(auth.currentUser?.uid!==uid)throw Error();await faradRequest('/drivers/public-profile',{enabled:panel.querySelector('[data-share-name]').checked,showPhoto:panel.querySelector('[data-share-photo]').checked});message('Your sharing choice is saved. Only completed real trips can appear.');}catch{message('Your sharing choice could not be saved. Please try again.');}finally{event.currentTarget.disabled=false;}};
 }
 const unsubscribe=subscribeToAuth(current=>{if(current?.uid!==uid)dialog.close();});
 dialog.addEventListener('close',()=>{unsubscribe();dialog.remove();},{once:true});
 find('close-account-settings').onclick=()=>dialog.close();dialog.showModal();find('account-phone').focus();
}
