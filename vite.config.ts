import {defineConfig} from 'vite';

export default defineConfig({
  publicDir:false,
  plugins:[{
    name:'sky-dev-entry',
    apply:'serve',
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace(/<script src="dist\/sky\.js[^"]*"/,'<script type="module" src="/src/flight.js"')
    }
  }],
  build:{
    target:'es2022',outDir:'dist',emptyOutDir:false,
    lib:{entry:'src/flight.js',name:'SkyDominion',formats:['iife'],fileName:()=> 'sky.js'}
  }
});
