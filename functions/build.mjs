import {build} from 'esbuild';
for (const entry of ['index','engine','authority']) await build({entryPoints:[`src/${entry}.js`],bundle:true,platform:'node',format:'esm',packages:'external',outfile:`lib/${entry}.js`,define:{'import.meta.env.BASE_URL':'"/carteado-da-probabilidade/"'}});
