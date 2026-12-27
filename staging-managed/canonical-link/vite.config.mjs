import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({
 root:resolve('staging-managed/canonical-link'),publicDir:false,base:'/migration/',
 resolve:{alias:{'@supabase/supabase-js':resolve('staging-managed/node_modules/@supabase/supabase-js')}},
 build:{outDir:resolve('dist-farad-canonical-link'),emptyOutDir:true,sourcemap:false,rollupOptions:{input:resolve('staging-managed/canonical-link/identity.html')}}
});
