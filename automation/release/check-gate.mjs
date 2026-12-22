import {guard} from './core.mjs';
await guard(...process.argv.slice(2));
console.log('Owner approval barrier and free public-runner eligibility verified.');
