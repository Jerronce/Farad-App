import { defineConfig } from 'vite';
export default defineConfig({build:{outDir:'dist',emptyOutDir:true,rollupOptions:{input:{main:'index.html',beta:'beta.html'}}},server:{host:'127.0.0.1',port:4173}});
