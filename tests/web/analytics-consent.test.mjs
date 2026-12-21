import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../../apps/web/analytics-consent.js',import.meta.url),'utf8');
const ID='G-4YW4CCHJ5E', key='poundlens.analytics.v2';
function harness(saved){
 const elements=new Map(), scripts=[], settings=[], writes=[], reloads=[];
 let observer;
 function element(tag){
  const attrs=new Map();
  const el={tag,attrs,children:[],textContent:'',disabled:false,open:false,
   setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)},
   showPopover(){this.open=true},
   append(child){this.children.push(child);if(child.id)elements.set(child.id,child)},
   remove(){elements.delete(this.id);this.open=false},
   querySelectorAll(){return this.buttons??=[]},
   addEventListener(name,fn){this['on'+name]=fn}
  };
  if(tag==='aside')el.buttons=['yes','no'].map(consent=>({dataset:{consent}}));
  return el;
 }
 for(const id of ['analytics-tag-status','analytics-test','analytics-test-result','analytics-settings']){
  const el=element('button');el.id=id;elements.set(id,el);
 }
 const body=element('body'),head={append(s){scripts.push(s)}};
 const document={title:'PoundLens',readyState:'complete',body,head,cookie:'',
  getElementById:id=>elements.get(id),
  querySelector:()=>({append:node=>settings.push(node)}),
  createElement:element
 };
 const location={origin:'https://neapolitanowl.github.io',pathname:'/poundlens/mps.html',
  search:'?q=private-postcode-sentinel&mp=4082&metric=office_tv',hostname:'neapolitanowl.github.io',reload(){reloads.push(true)}};
 const window={};
 const localStorage={getItem(k){return k===key&&saved?JSON.stringify(saved):null},setItem(k,v){writes.push([k,JSON.parse(v)])}};
 class PerformanceObserver{
  constructor(callback){observer=this;this.callback=callback}
  observe(){}
  disconnect(){this.disconnected=true}
 }
 vm.runInNewContext(source,{document,location,window,localStorage,URL,URLSearchParams,PerformanceObserver});
 return {window,document,settings,elements,scripts,writes,reloads,get observer(){return observer},
  choose(v){elements.get('analytics-banner').buttons.find(x=>x.dataset.consent===v).onclick()},
  events(){return (window.dataLayer||[]).map(args=>Array.from(args))}};
}

test('necessary-only choice never requests Google; controls use non-modal popover',()=>{
 const h=harness();
 assert.equal(h.scripts.length,0);
 assert.equal(h.window['ga-disable-'+ID],true);
 assert.equal(h.elements.get('analytics-banner').attrs.get('popover'),'manual');
 assert.equal(h.elements.get('analytics-banner').open,true);
 h.choose('no');
 assert.equal(h.elements.has('analytics-banner'),false);
 assert.equal(h.scripts.length,0);
 assert.equal(h.writes.at(-1)[1].value,'no');
 h.settings[0].onclick();
 assert.equal(h.elements.get('analytics-banner').open,true);
});

test('explicit consent configures direct GA4, sends safe events only and supports diagnostic',()=>{
 const h=harness();
 h.choose('yes');
 assert.equal(h.scripts.length,1);
 assert.equal(h.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id='+ID);
 assert.equal(h.window['ga-disable-'+ID],false);
 const config=h.events().find(e=>e[0]==='config');
 assert.equal(config[1],ID);
 assert.equal(config[2].send_page_view,false);
 assert.equal(config[2].allow_google_signals,false);
 assert.equal(h.events().filter(e=>e[0]==='event'&&e[1]==='page_view').length,1);
 for(const e of h.events().filter(e=>e[0]==='event')){
  assert.equal(e[2].send_to,ID);
  assert.equal(e[2].page_location,'https://neapolitanowl.github.io/poundlens/mps.html');
  assert.equal(e[2].page_referrer,'');
 }
 assert(!JSON.stringify(h.events()).includes('private-postcode-sentinel'));
 h.window.trackPoundLensLookup('mp','not a public ID');
 assert(!JSON.stringify(h.events()).includes('not a public ID'));
 assert.equal(h.elements.get('analytics-test').disabled,true);
 h.scripts[0].onload();
 assert.equal(h.elements.get('analytics-test').disabled,false);
 h.elements.get('analytics-test').onclick();
 const diagnostic=h.events().find(e=>e[1]==='poundlens_diagnostic');
 assert.equal(diagnostic[2].debug_mode,true);
 assert.equal(diagnostic[2].send_to,ID);
 h.observer.callback({getEntries:()=>[{name:'https://www.google-analytics.com/g/collect?tid='+ID}]});
 assert.match(h.elements.get('analytics-tag-status').textContent,/collection request was observed/);
 assert.match(h.elements.get('analytics-tag-status').textContent,/Confirm receipt/);
 h.settings[0].onclick();
 h.choose('no');
 assert.equal(h.window['ga-disable-'+ID],true);
 assert.equal(h.observer.disconnected,true);
 assert.equal(h.elements.get('analytics-test').disabled,true);
 const n=h.events().length;
 h.window.trackPoundLensLookup('mp','4082');
 assert.equal(h.events().length,n);
 assert.equal(h.reloads.length,1);
});

test('saved consent reloads tag, declined and expired consent do not',()=>{
 const yes=harness({value:'yes',at:Date.now()});
 assert.equal(yes.scripts.length,1);
 yes.scripts[0].onerror();
 assert.equal(yes.elements.get('analytics-test').disabled,true);
 assert.match(yes.elements.get('analytics-tag-status').textContent,/failed to load/);
 const no=harness({value:'no',at:Date.now()});
 assert.equal(no.scripts.length,0);
 assert.equal(no.elements.has('analytics-banner'),false);
 const expired=harness({value:'yes',at:Date.now()-181*86400000});
 assert.equal(expired.scripts.length,0);
 assert.equal(expired.elements.has('analytics-banner'),true);
});
