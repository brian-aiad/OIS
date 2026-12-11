import {readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,relative,dirname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

// The Vercel Node builder can leave extensionless ESM imports in traced output.
// Bundle the actual generated handler graph, preserving its version and runtime env.
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);const option=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
const root=resolve(option('--functions-output')||resolve(repo,'.vercel/output/functions'));
if(root!==repo&&!root.startsWith(repo+sep))throw Error('Function output must stay within this checkout.');
const only=option('--only');if(only&&!/^[a-z0-9/_-]+$/.test(only))throw Error('Choose an exact function name.');
const {rolldown}=await import(pathToFileURL(resolve(repo,'original-insurance/node_modules/rolldown/dist/index.mjs')).href);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');const records=[];
async function visit(directory){for(const entry of await readdir(directory,{withFileTypes:true})){if(!entry.isDirectory())continue;const child=resolve(directory,entry.name);if(!entry.name.endsWith('.func')){await visit(child);continue;}const name=relative(root,child).replaceAll(sep,'/').replace(/\.func$/,'');if(only&&name!==only)continue;const configPath=resolve(child,'.vc-config.json');const original=await readFile(configPath);const config=JSON.parse(original);if(!String(config.runtime).startsWith('nodejs'))continue;const input=resolve(child,config.handler);if(!input.startsWith(child+sep))throw Error('Generated handler path escapes its function.');const inputHash=digest(await readFile(input));const bundle=await rolldown({input,platform:'node',tsconfig:false,resolve:{alias:{tslib:resolve(repo,'original-insurance/node_modules/tslib/tslib.es6.mjs')}},onwarn(warning){throw Error('Function '+name+' bundling warning: '+warning.code+' '+warning.message);}});try{await bundle.write({file:resolve(child,'index.mjs'),format:'esm',codeSplitting:false,sourcemap:false});}finally{await bundle.close();}const output=await readFile(resolve(child,'index.mjs'));config.handler='index.mjs';await writeFile(configPath,JSON.stringify(config,null,2)+'\n');const received=JSON.parse(await readFile(configPath,'utf8'));if(received.handler!=='index.mjs')throw Error('Generated handler update not received.');records.push({function:name,runtime:config.runtime,originalHandler:relative(child,input).replaceAll(sep,'/'),originalHandlerSha256:inputHash,bundleSha256:digest(output),bytes:output.length});}}
await visit(root);if(!records.length)throw Error('No matching Node function output was bundled.');
await writeFile(resolve(root,'bundle-manifest.json'),JSON.stringify({format:1,method:'Bundle generated Vercel handler graph; no environment substitution',records},null,2)+'\n');
console.log('Bundled '+records.length+' generated Node function(s); runtime environment remains external.');
