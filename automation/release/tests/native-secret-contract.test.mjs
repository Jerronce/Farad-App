import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow=fs.readFileSync(new URL('../../../.github/workflows/prae-ci-core.yml',import.meta.url),'utf8');
const keys=['ANDROID_KEYSTORE_B64','ANDROID_STORE_PASSWORD','ANDROID_KEY_ALIAS','ANDROID_KEY_PASSWORD'];
test('reusable native CI explicitly declares the four scoped Android secret slots',()=>{
  const declaration=workflow.split('\njobs:')[0];
  for(const key of keys){
    assert.match(declaration,new RegExp('^      '+key+': \\{required: false\\}$','m'));
  }
  assert.doesNotMatch(workflow,/secrets: inherit/);
});
test('Android signing secret values remain scoped to protected native jobs',()=>{
  const native=workflow.split('\n  native:')[1];
  const web=workflow.split('\n  native:')[0];
  assert.match(native,/environment: \$\{\{ inputs\.product \}\}-signing/);
  assert.match(native,/github\.event_name == 'push'/);
  assert.match(native,/check-gate\.mjs "\$PRODUCT" publish-download "\$CONTROL_REF"/);
  const signing=native.split('Compile and reuse the existing Android signing identity')[1].split('Compile unsigned Apple or Windows review package')[0];
  assert.match(signing,/matrix\.platform == 'android' \|\| matrix\.platform == 'quest'/);
  for(const key of keys){
    const needle='$'+'{{ secrets.'+key+' }}';
    assert.ok(signing.includes(needle));
    assert.ok(!web.includes(needle));
    assert.equal(native.split(needle).length,2);
  }
});
