// Serialise only the curated public modules, not raw upstream data.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const base=process.argv[2]||'apps/web';
const load=f=>import(pathToFileURL(resolve(base,f)).href);
const {records,sources,contexts,people,reviewedOn}=await load('ministerial-records.mjs');
const {evidence}=await load('evidence.mjs');
const {sharedCases,statements}=await load('editorial.mjs');
console.log(JSON.stringify({ministerial:{schema:1,reviewedOn,records,sources,contexts,people},evidence:{schema:1,evidence,sharedCases,statements}}));
