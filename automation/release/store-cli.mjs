import {upload} from './stores.mjs';
await upload(...process.argv.slice(2));
console.log('Provider upload completed; receipt retained. No public release submitted.');
