// No social SDKs, tracking pixels or third-party assets. Sharing is user initiated.
const base='https://neapolitanowl.github.io/poundlens/';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 linkedin:'<path d="M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5.6 18h2.8V9.6H5.6Zm4.6 0H13v-4.6c0-2.2 2.7-2.4 2.7 0V18h2.8v-5.4c0-4-4-4.1-5.5-2.2V9.6h-2.8Z" fill-rule="evenodd"/>',
 whatsapp:'<path d="M20.5 11.7a8.5 8.5 0 0 1-12.4 7.5L3 20.7l1.5-5A8.5 8.5 0 1 1 20.5 11.7Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 7.2c-.8.2-1.3 1-1.2 2.2.5 3.3 3.5 6.3 6.9 7 .9.2 2-.5 2.4-1.5l.1-.9-2.6-1.3-.9 1c-1.7-.6-2.9-1.8-3.5-3.4l.9-.9L9 7.1Z"/>',
 facebook:'<path d="M13.6 22v-9h3l.45-3.5h-3.45V7.3c0-1 .3-1.7 1.8-1.7H17V2.4c-.4-.1-1.4-.2-2.8-.2-2.9 0-4.8 1.8-4.8 5v2.3H6.2V13h3.2v9Z"/>',
 x:'<path d="M18.5 2H22l-7.6 8.7L23 22h-6.8l-5.4-7.1L4.6 22H1l8.2-9.4L1 2h7l4.8 6.5L18.5 2Zm-1.2 18h1.9L6.8 4H4.7Z"/>',
 messenger:'<path d="M12 2C6 2 2 6.4 2 11.7c0 3 1.4 5.4 3.8 7.1v3.4l3.3-1.8c.9.3 1.9.4 2.9.4 6 0 10-4.3 10-9.2S18 2 12 2Zm-1.1 10.8-5.2 2.8 4.7-5.9 3.1 2.6 5.1-2.8-4.7 5.9Z"/>',
 citation:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" stroke-width="2"/>'
};
const icon=name=>'<svg class="share-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">'+icons[name]+'</svg>';
export function shareMarkup(path,label='PoundLens – official public records',{compact=true,citation=null,slug=null}={}){
 const u=new URL(path,base);if(u.origin!==new URL(base).origin||!u.pathname.startsWith('/poundlens/'))return '';
 u.searchParams.delete('v');
 const url=slug&&/^(?:mp|ministerial)\/[A-Za-z0-9_-]+$/.test(slug)?new URL('share/'+slug+'.html',base).href:u.href;
 const citationText=(citation||label)+' '+url;
 const links=[['whatsapp','WhatsApp','https://wa.me/?text='+encodeURIComponent(label+' '+url)],['facebook','Facebook','https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)],['x','X','https://twitter.com/intent/tweet?text='+encodeURIComponent(label)+'&url='+encodeURIComponent(url)],['linkedin','LinkedIn','https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(url)]];
 const controlLabel=(key,name)=>icon(key)+'<span class="share-label">'+esc(name)+'</span>';
 const accessible=name=>' aria-label="'+esc(name)+'" title="'+esc(name)+'"';
 return '<div class="share-bar'+(compact?' share-bar-compact':'')+'" role="group" aria-label="Share this report"><button class="secondary share-control" type="button" data-copy-share="'+esc(url)+'"'+accessible('Copy link')+'>'+controlLabel('copy','Copy link')+'</button>'+
 links.map(([key,name,href])=>'<a class="share-control share-'+key+'" target="_blank" rel="noopener noreferrer" href="'+esc(href)+'"'+accessible('Share on '+name)+'>'+controlLabel(key,name)+'</a>').join('')+
 '<button class="share-control share-messenger" type="button" data-messenger="'+esc(url)+'" aria-label="Share on Messenger" title="Choose Messenger in your device’s share menu, or copy the link and open Messenger">'+controlLabel('messenger','Messenger')+'</button>'+
 '<button class="secondary share-control" type="button" data-copy-cite="'+esc(citationText)+'"'+accessible('Copy citation + link')+'>'+controlLabel('citation','Copy citation + link')+'</button><span role="status" class="share-feedback"></span></div>';
}
if(typeof document!=='undefined')document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-copy-share],[data-copy-cite],[data-messenger]');if(!b)return;
 const output=b.closest('.share-bar')?.querySelector('.share-feedback'),show=s=>{if(output)output.textContent=s};
 if(b.dataset.messenger){
  const url=b.dataset.messenger;
  // Messenger direct web Send Dialog needs a Meta application. No SDK/account is
  // assumed; use the device share sheet, with a copy-and-paste fallback.
  if(typeof navigator.share==='function'){
   try{await navigator.share({url});show('Share menu closed.');return}catch(err){if(err.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(url);show('Link copied. Open Messenger and paste it into a conversation.')}catch{show('Copy the report link and paste it into a Messenger conversation.')}
  if(output){const a=document.createElement('a');a.href='https://www.messenger.com/';a.target='_blank';a.rel='noopener noreferrer';a.textContent=' Open Messenger ↗';output.append(a)}
  return;
 }
 try{await navigator.clipboard.writeText(b.dataset.copyShare||b.dataset.copyCite);show('Copied.')}catch{show('Copy unavailable. Open the linked report and copy its address.')}
});
