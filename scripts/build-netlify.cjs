'use strict';
const path=require('node:path');
require('esbuild').build({entryPoints:[path.join(__dirname,'../netlify/functions/farad.mjs')],outfile:path.join(__dirname,'../netlify-dist/farad.mjs'),bundle:true,minify:true,banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);"},format:'esm',platform:'node',target:'node22',external:['node:*'],sourcemap:false,legalComments:'none'}).then(()=>console.log('Netlify Node candidate bundled locally; no account or deployment created.')).catch(()=>{process.exitCode=1;});
