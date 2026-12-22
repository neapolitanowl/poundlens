import {siteConfig,donationLink,donationWidgetLink,correctionLink} from './site-config.mjs?v=2.2.4&ui=10';
const url=donationLink(siteConfig.donationUrl);
const widgetUrl=donationWidgetLink(siteConfig.donationUrl);
let dialog,frame;
function makeDialog(){
 dialog=document.createElement('dialog');dialog.className='support-dialog';dialog.setAttribute('aria-labelledby','support-title');
 dialog.innerHTML='<div class="support-top"><div><h2 id="support-title">Support PoundLens</h2><p>Free for everyone, thanks to voluntary support.</p></div><button class="secondary" type="button" data-close-support aria-label="Close donation window">✕</button></div><p>Choose a suggested amount or enter your own using Buy Me a Coffee. No donation is required.</p><div class="support-fallback"><a class="action-button" data-external-support target="_blank" rel="noopener noreferrer">Open secure checkout ↗</a><span>Use this link if the embedded form does not load or your browser blocks it.</span></div><div class="checkout-host"></div><p class="support-payment-note">Payments and confirmation are handled by Buy Me a Coffee, not PoundLens.</p>';
 dialog.querySelector('[data-external-support]').href=url;
 dialog.querySelector('[data-close-support]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{if(!dialog.open){frame?.remove();frame=null}});
 document.body.append(dialog);
}
function openSupport(e){
 // Keep normal link behaviour for new-tab shortcuts and browsers without dialogs.
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!widgetUrl||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 if(!dialog)makeDialog();
 if(dialog.open){e.preventDefault();return}
 try{dialog.showModal()}catch{return} // Normal link opens if modal is unavailable.
 e.preventDefault();
 frame=document.createElement('iframe');frame.title='Buy Me a Coffee secure donation checkout';frame.className='donation-frame';frame.referrerPolicy='no-referrer';
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation');
 frame.setAttribute('allow','payment');
 frame.src=widgetUrl;
 dialog.querySelector('.checkout-host').replaceChildren(frame);
}
function supportLink(label,cls){
 const link=document.createElement('a');link.className=cls;link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label;link.addEventListener('click',openSupport);return link;
}
if(url){
 for(const node of document.querySelectorAll('[data-donation]'))node.replaceChildren(supportLink('☕ Support PoundLens','action-button'));
 const header=document.querySelector('.header-actions');if(header)header.prepend(supportLink('☕ Donate','secondary support-trigger'));
}
for(const node of document.querySelectorAll('[data-contact]')){const url=correctionLink(siteConfig.correctionsEmail);if(url){const a=document.createElement('a');a.href=url;a.textContent='Contact the project privately';node.replaceChildren(a)}else node.textContent='A dedicated private corrections and privacy contact is not yet configured. Please do not submit sensitive information on GitHub.'}
