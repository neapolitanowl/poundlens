import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const web=new URL('../../apps/web/',import.meta.url);
const read=f=>readFileSync(new URL(f,web),'utf8');
const version=JSON.parse(read('release.json')).version;
const pages=['index.html','mps.html','government.html','records.html','about.html','ministerial.html','statistics.html','connections.html'];

test('all page links and home/brand navigation target the current version',()=>{
 for (const page of pages) {
  const source=read(page);
  assert.ok(source.includes('v'+version+'</span>'));
  const links=[...source.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
  assert.equal(links.filter(h=>h==='index.html?v='+version).length,page==='ministerial.html'?3:2,page);
  assert.ok(!links.includes('./'),page);
  for(const link of links) {
   if (!pages.some(p=>link===p||link.startsWith(p+'?')||link.startsWith(p+'#'))) continue;
   assert.equal(new URL(link,'https://example.invalid/poundlens/').searchParams.get('v'),version,page+': '+link);
  }
  for(const [,asset] of source.matchAll(/(?:src|href)="([^"]+\.(?:mjs|js|css|png)\?v=[^"]+)"/g))
    assert.equal(new URL(asset,'https://example.invalid/poundlens/').searchParams.get('v'),version);
 }
});
test('both GET search forms carry release version separately from query',()=>{
 const forms=[...read('index.html').matchAll(/<form action="(mps|government)\.html" method="get">([\s\S]*?)<\/form>/g)];
 assert.equal(forms.length,2);
 for(const [,dest,form] of forms){
  assert.ok(form.includes('name="v" value="'+version+'"'),dest);
  assert.ok(form.includes('name="q"'),dest);
 }
});
test('legacy bookmarks preserve MP, year, search and anchor without a redirect loop',()=>{
 const code=read('home.mjs').replace(/^import [^\n]+;\n/gm,'');
 function redirect(path) {
  const urls=[];
  vm.runInNewContext(code,{URL,document:{getElementById:()=>null},location:{href:'https://example.invalid/poundlens/'+path,replace:u=>urls.push(new URL(u))}});
  return urls;
 }
 let [u]=redirect('?mp=123&year=2025-26&q=rent#reports');
 assert.equal(u.pathname,'/poundlens/mps.html');
 assert.equal(u.searchParams.get('v'),version);
 assert.equal(u.searchParams.get('mp'),'123');
 assert.equal(u.searchParams.get('year'),'2025-26');
 assert.equal(u.searchParams.get('q'),'rent');
 assert.equal(u.hash,'#reports');
 [u]=redirect('#methodology');
 assert.equal(u.pathname,'/poundlens/about.html');
 assert.equal(u.searchParams.get('v'),version);
 assert.equal(u.hash,'#methodology');
 assert.equal(redirect('index.html?v='+version).length,0);
});
