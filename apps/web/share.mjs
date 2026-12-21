// No social widgets or tracking pixels. External services receive a link only when clicked.
const base='https://neapolitanowl.github.io/poundlens/';
export function shareMarkup(path,label='PoundLens – official public records'){
 const u=new URL(path,base);if(u.origin!==new URL(base).origin||!u.pathname.startsWith('/poundlens/'))return '';
 const url=u.href,esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const links=[['WhatsApp','https://wa.me/?text='+encodeURIComponent(label+' '+url)],['Facebook','https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)],['X','https://twitter.com/intent/tweet?text='+encodeURIComponent(label)+'&url='+encodeURIComponent(url)]];
 return '<div class="share-bar" aria-label="Share this report"><button class="secondary small" type="button" data-copy-share="'+esc(url)+'">Copy link</button>'+links.map(([name,href])=>'<a class="secondary small" target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+name+'</a>').join('')+'<button class="secondary small" type="button" data-copy-cite="'+esc('<a href="'+url+'">'+esc(label)+'</a> — Source: PoundLens (official records linked in report).')+'">Copy citation HTML</button><span role="status" class="share-feedback"></span></div>';
}
if(typeof document!=='undefined')document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-copy-share],[data-copy-cite]');if(!b)return;
 const output=b.closest('.share-bar')?.querySelector('.share-feedback'),value=b.dataset.copyShare||b.dataset.copyCite;
 try{await navigator.clipboard.writeText(value);if(output)output.textContent='Copied.'}catch{if(output)output.textContent='Copy unavailable. Open the linked report and copy its address.'}
});
