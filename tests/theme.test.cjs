'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture({saved=null,dark=false,blocked=false}={}){
  const events={},mediaEvents={},root={dataset:{},style:{}},select={value:'',matches:()=>true};let color;
  const storage={getItem(){if(blocked)throw Error('Storage unavailable');return saved;},setItem(key,value){if(blocked)throw Error('Storage unavailable');saved=value;}};
  const media={matches:dark,addEventListener:(name,fn)=>{mediaEvents[name]=fn;}};
  const document={documentElement:root,querySelector:()=>({setAttribute:(name,value)=>{color=value;}}),querySelectorAll:()=>[select],addEventListener:(name,fn)=>{events[name]=fn;}};
  const window={matchMedia:()=>media,addEventListener:(name,fn)=>{events[name]=fn;}};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../public/theme.js'),'utf8'),{window,document,localStorage:storage});
  return {window,root,select,events,media,mediaEvents,saved:()=>saved,color:()=>color};
}
test('theme follows system initially and reacts to system changes without a page rerender',()=>{const f=fixture();assert.equal(f.root.dataset.theme,'light');f.media.matches=true;f.mediaEvents.change();assert.equal(f.root.dataset.theme,'dark');assert.equal(f.root.dataset.themePreference,'system');assert.equal(f.color(),'#07111f');});
test('explicit preference persists, overrides OS and survives a reload',()=>{const f=fixture({dark:true});f.window.FaradTheme.choose('light');assert.equal(f.saved(),'light');f.mediaEvents.change();assert.equal(f.root.dataset.theme,'light');const reloaded=fixture({saved:f.saved(),dark:true});assert.equal(reloaded.root.dataset.theme,'light');assert.match(reloaded.window.FaradTheme.control(),/value="light" selected/);});
test('theme ignores invalid stored/input values and remains usable when storage is blocked',()=>{const f=fixture({saved:'<script>not a theme</script>',blocked:true});assert.equal(f.root.dataset.themePreference,'system');f.window.FaradTheme.choose('dark');assert.equal(f.root.dataset.theme,'dark');f.window.FaradTheme.choose('invalid');assert.equal(f.root.dataset.theme,'dark');assert.ok(!f.window.FaradTheme.control().includes('<script>'));});
test('native selector and cross-tab changes synchronize theme; clearing storage restores system',()=>{const f=fixture();f.select.value='dark';f.events.change({target:f.select});assert.equal(f.root.dataset.theme,'dark');f.events.storage({key:'farad.theme',newValue:'light'});assert.equal(f.select.value,'light');f.events.storage({key:null,newValue:null});assert.equal(f.root.dataset.themePreference,'system');});
