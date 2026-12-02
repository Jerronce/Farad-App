'use strict';
const {codes,aliases}=require('./countries.json');
function country(value){const s=typeof value==='string'?value.trim().toLowerCase():'';return Object.hasOwn(aliases,s)?aliases[s]:s.toUpperCase();}
function promptCountry(value){const s=String(value||'').trim().toLowerCase();if(Object.hasOwn(aliases,s))return aliases[s];const found=new Set();for(const [name,code] of Object.entries(aliases)){if(name.length<3)continue;const at=s.indexOf(name);if(at>=0&&!/[a-z]/.test(s[at-1]||'')&&!/[a-z]/.test(s[at+name.length]||''))found.add(code);}return found.size===1?[...found][0]:'';}
module.exports={codes,country,promptCountry};
