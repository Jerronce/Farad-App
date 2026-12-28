import {createSocialProvider,configuredProviders} from '../auth/social-providers.js';
import providerConfig from '../auth/provider-config.json';
import { initializeApp } from "firebase/app";
import { browserLocalPersistence, connectAuthEmulator, OAuthProvider, GithubAuthProvider, FacebookAuthProvider, TwitterAuthProvider, linkWithPopup, GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, verifyBeforeUpdateEmail, sendPasswordResetEmail, sendEmailVerification, setPersistence, signInWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  connectFirestoreEmulator,
  onSnapshot,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from "firebase/firestore";
import { getStorage, connectStorageEmulator, ref, uploadBytes, getDownloadURL } from "firebase/storage";
const runtimeEnv = typeof window !== "undefined" && window.env ? window.env : {};
const readEnv = (key, fallback = "") => {
  if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  return runtimeEnv[key] || fallback;
};
export const ROOT_ADMIN_EMAILS = new Set(); // UI compatibility only; signed custom claims grant authority.
export const firebaseConfig = {
  apiKey: readEnv("VITE_FIREBASE_API_KEY"),
  authDomain: readEnv("VITE_FIREBASE_AUTH_DOMAIN", "farad-5bc61.firebaseapp.com"),
  projectId: readEnv("VITE_FIREBASE_PROJECT_ID", "farad-5bc61"),
  storageBucket: readEnv("VITE_FIREBASE_STORAGE_BUCKET", "farad-5bc61.firebasestorage.app"),
  messagingSenderId: readEnv("VITE_FIREBASE_MESSAGING_SENDER_ID"),
  appId: readEnv("VITE_FIREBASE_APP_ID"),
  measurementId: readEnv("VITE_FIREBASE_MEASUREMENT_ID")
};
export const firebaseReady = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);
export const firebaseApp = firebaseReady ? initializeApp(firebaseConfig) : null;
export const auth = firebaseReady ? getAuth(firebaseApp) : null;
export const db = firebaseReady ? getFirestore(firebaseApp) : null;
export const storage = firebaseReady ? getStorage(firebaseApp) : null;
// Isolated local QA only: this guard cannot switch a production-origin session to emulators.
if (firebaseReady && /^demo-/.test(firebaseConfig.projectId) && ['127.0.0.1','localhost'].includes(window.location.hostname) && runtimeEnv.FARAD_USE_LOCAL_EMULATORS === true) {
 connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true});
 connectFirestoreEmulator(db,'127.0.0.1',18080);
 connectStorageEmulator(storage,'127.0.0.1',19199);
}

let persistenceReady = Promise.resolve();
if (auth) {
  persistenceReady = setPersistence(auth, browserLocalPersistence).catch(() => null);
}
export async function signUpAccount({
  role,
  fullName,
  email,
  phone = "",
  password
}) {
  if (!auth || !db) {
    throw new Error("Firebase is not configured yet.");
  }
  if(window.env?.FARAD_STAGE_MODE===true)throw new Error('This private test preview uses the owner’s existing Farad account. Please sign in instead.');
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, {
    displayName: fullName
  });
  const emailLower = email.trim().toLowerCase();
  const baseRecord = {
    uid: credential.user.uid,
    role,
    fullName,
    email,
    emailLower,
    phone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (role === "driver") {
    await setDoc(doc(db, "drivers", credential.user.uid), {
      ...baseRecord,
      status: "pending_profile",
      verification: {
        state: "not_started",
        message: "Driver profile is waiting for vehicle onboarding."
      },
      pricing: {
        currency: "USD",
        baseFeeUsd: 0,
        perKmUsd: 0
      },
      contact: {
        phone,
        countryCode: "",
        country: ""
      }
    });
  } else {
    await setDoc(doc(db, "users", credential.user.uid), {
      ...baseRecord,
      subscription_status: "inactive",
      premium_access: {
        farad: false,
        praehire: false
      }
    });
  }
  return credential.user;
}
export async function ensureAccountExistsBeforeLogin(role, email) {
  if (!db) {
    throw new Error("Firebase is not configured yet.");
  }
  if (!auth?.currentUser) throw new Error('Sign in before loading account records.');
  const record = await loadAccountRecord(auth.currentUser.uid);
  if (!record || record.role !== role || record.emailLower !== email.trim().toLowerCase()) throw new Error('No matching account record.');
  return record;
}
export async function signInAccount({
  role,
  email,
  password
}) {
  if (!auth) {
    throw new Error("Firebase is not configured yet.");
  }
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const registered = await loadAccountRecord(credential.user.uid);
  if (!registered || registered.role !== role) {
    await signOut(auth);
    throw new Error(role === 'driver' ? 'Create a driver account first. Your customer account does not grant driver access.' : 'Create your Farad account first, then sign in.');
  }
  return credential.user;
}
export async function loadAccountRecord(uid) {
  if(window.env?.FARAD_STAGE_MODE===true){if(auth?.currentUser?.uid!==uid)throw Error("Sign in first.");const {faradRequest}=await import("../services/farad-api.js");const result=await faradRequest("/staging/account",{role:readPreferredRole()});return result.account;}
  if(db&&readPreferredRole()==="driver"){const record=await getDoc(doc(db,"drivers",uid));return record.exists()?{id:record.id,...record.data(),role:'driver'}:null;}
  if (!db) {
    return null;
  }

  const userDoc = await getDoc(doc(db, "users", uid));
  if (userDoc.exists()) {
    return { id: userDoc.id, ...userDoc.data() };
  }

  const driverDoc = await getDoc(doc(db, "drivers", uid));
  if (driverDoc.exists()) {
    return { id: driverDoc.id, ...driverDoc.data() };
  }

  return null;
}
export async function updateAccountRecord(collectionName, uid, payload) {
  if(window.env?.FARAD_STAGE_MODE===true)throw Error("Account changes are disabled in this isolated preview.");
  if (!db) {
    throw new Error("Firebase is not configured yet.");
  }

  await updateDoc(doc(db, collectionName, uid), {
    ...payload,
    updatedAt: serverTimestamp()
  });
}
export async function createTripRecord(payload) {
  if (!db) {
    throw new Error("Firebase is not configured yet.");
  }

  const tripRef = await addDoc(collection(db, "trips"), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  return tripRef.id;
}
export async function uploadVehicleImage(uid, file) {
  if (!storage) {
    throw new Error("Firebase Storage is not configured yet.");
  }
  const imageRef = ref(storage, `driver_vehicles/${uid}/${Date.now()}-${file.name}`);
  if (auth?.currentUser?.uid !== uid || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Upload an image under 5 MB from your own driver account.');
  await uploadBytes(imageRef, file);
  return imageRef.fullPath;
}
export async function requestPasswordReset(email) {
  if (!auth) {
    throw new Error("Firebase is not configured yet.");
  }

  try {
    await sendPasswordResetEmail(auth, String(email).trim());
  } catch (error) {
    // Keep the same public response for an unknown email address.
    if (error?.code !== 'auth/user-not-found') throw error;
  }
}
export function subscribeToAuth(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }

  return onAuthStateChanged(auth, callback);
}
export async function logout() {
  if (!auth) {
    return;
  }

  await signOut(auth);
}
export const firebaseHelpers = {
  addDoc,
  setDoc,
  collection,
  onSnapshot,
  query,
  where,
  limit,
  getDocs,
  doc,
  updateDoc,
  getDoc,
  serverTimestamp
};
export async function requestEmailVerification() {
  if (!auth?.currentUser) throw new Error("Sign in first.");
  await sendEmailVerification(auth.currentUser);
}

// Recovered from the verified published auth contract; role preferences never grant authority.
const PREFERRED_ROLE_KEY = 'farad_preferred_role';
const GOOGLE_FLOW_KEY = 'farad_google_flow';
const roleValue = value => value === 'driver' ? 'driver' : 'user';
const local = { get(key) {try{return window.localStorage.getItem(key);}catch{return null;}},set(key,value){try{window.localStorage.setItem(key,value);}catch{}},remove(key){try{window.localStorage.removeItem(key);}catch{}} };
export function readPreferredRole() {return roleValue(local.get(PREFERRED_ROLE_KEY));}
export function rememberPreferredRole(role) {local.set(PREFERRED_ROLE_KEY,roleValue(role));}
export async function ensureAuthPersistence() {if(!auth)return null;await persistenceReady;return auth;}
export async function waitForCurrentAuthUser(timeoutMs=5000) {
 if(!auth)return null;await ensureAuthPersistence();if(auth.currentUser)return auth.currentUser;
 return new Promise(resolve=>{let stop=()=>{};let done=false;const finish=user=>{if(done)return;done=true;clearTimeout(timer);stop();resolve(user);};const timer=setTimeout(()=>finish(auth.currentUser),Math.min(Math.max(Number(timeoutMs)||5000,100),10000));stop=onAuthStateChanged(auth,user=>finish(user),()=>finish(null));if(done)stop();});
}
export async function ensureSocialAccountRecord(user, {intent='login',requestedRole}={}) {
 if(window.env?.FARAD_STAGE_MODE===true)return loadAccountRecord(user.uid);
 if(!user?.uid||!user.email||!db||auth?.currentUser?.uid!==user.uid)throw Error('A current signed-in account is required.');
 const role=requestedRole===undefined?readPreferredRole():roleValue(requestedRole);
 const own=await getDoc(doc(db,role==='driver'?'drivers':'users',user.uid));if(auth?.currentUser?.uid!==user.uid)throw Error('Your session changed. Please sign in again.');if(own.exists())return {id:own.id,...own.data()};
 if(intent!=='signup'){await signOut(auth);throw new Error(role==='driver'?'Create a driver account first. Your customer account does not grant driver access.':'Create your Farad account first, then sign in.');}
 const record={uid:user.uid,role,fullName:user.displayName||'',email:user.email,emailLower:user.email.toLowerCase(),phone:user.phoneNumber||'',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
 const extra=role==='driver'?{status:'pending_profile',verification:{approved:false,state:'not_started'},pricing:{currency:'USD',baseFeeUsd:0,perKmUsd:0},contact:{phone:user.phoneNumber||'',country:'',countryCode:''}}:{subscription_status:'inactive',premium_access:{farad:false,praehire:false}};
 await setDoc(doc(db,role==='driver'?'drivers':'users',user.uid),{...record,...extra});return {...record,...extra};
}
export const ensureGoogleAccountRecord=ensureSocialAccountRecord;
const SOCIAL_FLOW_KEY='farad_social_flow';
const socialSdk={OAuthProvider,GoogleAuthProvider,GithubAuthProvider,FacebookAuthProvider,TwitterAuthProvider};
export async function signInWithSocialFlow(name,{role='user',intent='login'}={}) {
 if(!auth||!db)throw Error('Firebase is not configured yet.');
 if(!configuredProviders(providerConfig).includes(name))throw Object.assign(Error('This sign-in option is not available yet.'),{code:'auth/operation-not-allowed'});
 await ensureAuthPersistence();rememberPreferredRole(role);
 const flow={provider:name,role:roleValue(role),intent:intent==='signup'?'signup':'login'};
 local.set(SOCIAL_FLOW_KEY,JSON.stringify(flow));const provider=createSocialProvider(name,socialSdk);
 try{const credential=await signInWithPopup(auth,provider);await ensureSocialAccountRecord(credential.user,{intent:flow.intent,requestedRole:flow.role});local.remove(SOCIAL_FLOW_KEY);return {user:credential.user,...flow};}
 catch(error){if(error?.code==='auth/popup-blocked'){try{await signInWithRedirect(auth,provider);return null;}catch(redirectError){local.remove(SOCIAL_FLOW_KEY);throw redirectError;}}local.remove(SOCIAL_FLOW_KEY);throw error;}
}
export function signInWithGoogleFlow(options){return signInWithSocialFlow('google',options);}
export async function linkSocialAccount(name){
 if(!auth?.currentUser)throw Error('Sign in first.');
 if(!configuredProviders(providerConfig).includes(name))throw Object.assign(Error('This option is not ready.'),{code:'auth/operation-not-allowed'});
 const uid=auth.currentUser.uid;const result=await linkWithPopup(auth.currentUser,createSocialProvider(name,socialSdk));
 if(result.user.uid!==uid)throw Error('Your account changed. Sign in again.');return result.user;
}
export async function resolveGoogleRedirectFlow() {
 if(!auth)return null;await ensureAuthPersistence();const credential=await getRedirectResult(auth);if(!credential?.user)return null;let flow={role:readPreferredRole(),intent:'login'};try{flow={...flow,...JSON.parse(local.get(SOCIAL_FLOW_KEY)||local.get(GOOGLE_FLOW_KEY)||'{}')};}catch{}local.remove(GOOGLE_FLOW_KEY);local.remove(SOCIAL_FLOW_KEY);rememberPreferredRole(flow.role);await ensureGoogleAccountRecord(credential.user,{intent:flow.intent,requestedRole:flow.role});return {user:credential.user,role:roleValue(flow.role),intent:flow.intent==='signup'?'signup':'login'};
}
export async function loadAccessApprovalByEmail(email) {
 if(!auth?.currentUser||auth.currentUser.email?.toLowerCase()!==String(email).trim().toLowerCase())return null;
 // Legacy email documents are not proof of payment. The trusted subscription endpoint owns access.
 const {faradRequest}=await import('../services/farad-api.js');return faradRequest('/subscription');
}

export async function saveOwnAccountDetails({name,email}){const person=auth?.currentUser;if(!person)throw Error('Sign in first.');const uid=person.uid,record=await loadAccountRecord(uid);if(!record)throw Error('Your account could not be loaded.');const fullName=String(name||'').trim();if(!fullName||fullName.length>70)throw Error('Enter your name using no more than 70 letters.');await updateProfile(person,{displayName:fullName});if(auth.currentUser?.uid!==uid)throw Error('Your account changed.');await updateAccountRecord(record.role==='driver'?'drivers':'users',uid,{fullName});if(email&&email.trim()!==person.email){await verifyBeforeUpdateEmail(person,email.trim());return 'Check your new email address to confirm the change. Your trips and plan stay on this account.';}return 'Your name has been saved.';}
