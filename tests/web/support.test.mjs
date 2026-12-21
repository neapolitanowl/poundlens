import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the checkout wiring without a browser or a request to the payment provider.
test('donate opens the valid widget, preserves a direct checkout link and normal new-tab shortcuts',async()=>{
 const created=[];
 class Element {
  constructor(tag){this.tagName=tag;this.attrs={};this.children=[];this.events={};this.open=false}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,fn){this.events[k]=fn}
  replaceChildren(...children){this.children=children}
  prepend(child){this.children.unshift(child)}
  append(child){this.children.push(child)}
  querySelector(s){return(this.nodes??={})[s]??=new Element(s)}
  showModal(){this.open=true}
  close(){this.open=false;this.events.close?.()}
  remove(){this.removed=true}
 }
 const header=new Element('header'),slot=new Element('support'),body=new Element('body');
 globalThis.HTMLDialogElement=Element;
 globalThis.document={
  body,
  createElement(tag){const node=new Element(tag);created.push(node);return node},
  querySelectorAll(s){return s==='[data-donation]'?[slot]:[]},
  querySelector(s){return s==='.header-actions'?header:null}
 };
 try{
  await import('../../apps/web/support.mjs?test=checkout');
  assert.equal(header.children.length,1);
  const link=header.children[0];assert.equal(link.href,'https://buymeacoffee.com/poundlens');assert.equal(slot.children[0].href,link.href);
  const click=(extra={})=>{let prevented=false;link.events.click({button:0,preventDefault(){prevented=true},...extra});return prevented};
  assert.equal(click({metaKey:true}),false);assert.equal(body.children.length,0);
  assert.equal(click(),true);const dialog=body.children[0];assert.equal(dialog.open,true);
  assert.equal(dialog.querySelector('[data-external-support]').href,link.href);
  const frame=dialog.querySelector('.checkout-host').children[0];
  assert.equal(new URL(frame.src).pathname,'/widget/page/poundlens');
  assert.equal(frame.attrs.allow,'payment');
  assert.equal(click(),true);assert.equal(created.filter(n=>n.tagName==='iframe').length,1);
  dialog.querySelector('[data-close-support]').onclick();assert.equal(frame.removed,true);assert.equal(dialog.open,false);
  assert.equal(click(),true);assert.equal(created.filter(n=>n.tagName==='iframe').length,2);
  dialog.close();globalThis.HTMLDialogElement=undefined;
  assert.equal(click(),false);
 }finally{delete globalThis.document;delete globalThis.HTMLDialogElement}
});
