import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../../apps/web/',import.meta.url);
class El{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.hidden=false;this.style={}}
 append(...a){this.children.push(...a);if(this.tagName==='select'&&!this.value)this.value=a[0]?.value||'';}
 replaceChildren(...a){this.children=[];this.value='';this.append(...a)}
 scrollIntoView(){}
}
class Opt{constructor(text,value){this.textContent=text;this.value=value}}
test('home council query resolves to actual reviewed annual data even without staged shards',async()=>{
 const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,new El(id==='council-year'?'select':'div'));return ids.get(id)};
 const url=new URL('https://example.test/councils.html?q=Rochdale');
 const fetch=async path=>{try{const data=JSON.parse(await fs.readFile(new URL(path,root),'utf8'));return {ok:true,json:async()=>data}}catch{return {ok:false}}};
 const index=JSON.parse(await fs.readFile(new URL('transparency/history/index.json',root),'utf8'));
 const historyEntries=async kind=>index.entries.filter(e=>e.dataset===kind);
 const readHistory=async e=>(await fetch('transparency/history/'+e.dataset+'-'+e.sha256+'.json')).json();
 const code=(await fs.readFile(new URL('councils.mjs',root),'utf8')).replace(/^import .+;\n/,'');
 const ctx={document:{getElementById:get,createElement:t=>new El(t)},fetch,historyEntries,readHistory,location:url,history:{replaceState(){}},URL,URLSearchParams,Option:Opt,Intl,Map,Promise};
 vm.runInNewContext(code,ctx);
 await new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{if(get('council-figures').children.some(x=>x.className==='stat')){clearInterval(timer);resolve()}else if(++n>100){clearInterval(timer);reject(Error(get('council-status').textContent+' / '+get('council-coverage').textContent))}},20)});
 assert.match(get('council-name').textContent,/Rochdale/);
 assert.ok(get('council-year').children.length>=7);
 assert.ok(get('council-figures').children.some(x=>x.className==='council-note'&&x.textContent.includes('Public spending')));
 assert.ok(get('council-figures').children.some(x=>x.className==='stat'&&x.children[1].textContent.includes('£')));
});
