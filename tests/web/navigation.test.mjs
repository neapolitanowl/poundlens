import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const web=new URL('../../apps/web/',import.meta.url);
const read=f=>readFileSync(new URL(f,web),'utf8');
const version=JSON.parse(read('release.json')).version;
const pages=['index.html','mps.html','government.html','records.html','about.html','ministerial.html','statistics.html','connections.html','councils.html','historical-data.html','history.html'];

test('all internal navigation uses canonical URLs while assets may be versioned',()=>{
 for (const page of pages) {
  const source=read(page);
  assert.ok(source.includes('v'+version+'</span>'));
  const links=[...source.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
  assert.ok(links.includes('index.html'),page);
  assert.ok(!links.includes('./'),page);
  for(const link of links) {
   if (!pages.some(p=>link===p||link.startsWith(p+'?')||link.startsWith(p+'#'))) continue;
   assert.equal(new URL(link,'https://example.invalid/poundlens/').searchParams.get('v'),null,page+': '+link);
  }
  for(const [,asset] of source.matchAll(/(?:src|href)="([^"]+\.(?:mjs|js|css|png)\?v=[^"]+)"/g))
    assert.equal(new URL(asset,'https://example.invalid/poundlens/').searchParams.get('v'),version);
 }
});
test('GET search forms do not carry a release version',()=>{
 const forms=[...read('index.html').matchAll(/<form action="(mps|government)\.html" method="get">([\s\S]*?)<\/form>/g)];
 assert.equal(forms.length,2);
 for(const [,dest,form] of forms){
  assert.ok(!form.includes('name="v"'),dest);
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
 assert.equal(u.searchParams.get('v'),null);
 assert.equal(u.searchParams.get('mp'),'123');
 assert.equal(u.searchParams.get('year'),'2025-26');
 assert.equal(u.searchParams.get('q'),'rent');
 assert.equal(u.hash,'#reports');
 [u]=redirect('#methodology');
 assert.equal(u.pathname,'/poundlens/about.html');
 assert.equal(u.searchParams.get('v'),null);
 assert.equal(u.hash,'#methodology');
 assert.equal(redirect('index.html?v='+version).length,0);
});

test('all primary pages have a consistent complete menu and breadcrumbs directly below the heading',()=>{
 const expected=['index.html','mps.html','government.html','ministerial.html','councils.html','records.html','connections.html','history.html','historical-data.html','statistics.html','about.html'];
 for(const p of pages){
  const html=read(p),nav=html.match(/<nav class="main-nav" aria-label="Main navigation">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(nav,p);
  const hrefs=[...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(hrefs,expected,p);
  assert.doesNotMatch(nav, /<details|<summary/ ,p);
  assert.equal((nav.match(/aria-current="page"/g)||[]).length,1,p);
  assert.match(html,/<\/h1><nav class="breadcrumbs(?: page-crumb)?"[^>]*aria-label="Breadcrumb">/,p);
 }
});
test('home exposes MP, national and council spending searches in the same grid',()=>{
 const grid=read('index.html').split('<div class="home-search-primary">')[1].split('<section class="featured-home">')[0];
 for(const page of ['mps','government','councils'])assert.match(grid,new RegExp('form action="'+page+'\\.html" method="get"'));
 assert.match(read('councils.html'),/id="council-browse"/);
});
