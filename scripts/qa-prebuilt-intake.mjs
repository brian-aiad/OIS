import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const root=resolve(repo,'.vercel/output/functions/api/intake.func');
const config=JSON.parse(await readFile(resolve(root,'.vc-config.json'),'utf8'));
assert.equal(config.handler,'index.mjs');
globalThis.fetch=()=>{throw Error('The OIS marketing website must not contact an intake writer');};
const handler=(await import(pathToFileURL(resolve(root,config.handler)).href)).default;
for(const method of ['GET','POST']){
 const response=await handler.fetch(new Request('https://originalinsurance.net/api/intake',{method}));
 assert.equal(response.status,409);
 assert.equal((await response.json()).formUrl,'https://quotzal.com/f/original-insurance');
}
console.log('PASS bundled legacy intake rejects GET/POST before any network call or storage write.');
