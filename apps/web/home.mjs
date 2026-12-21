import './support.mjs?v=1.2.1';
// Retain old shared bookmarks and old navigation anchors without external redirects.
const current=new URL(location.href);const params=current.searchParams;
const hash=current.hash;
const mpHashes=['#explore','#comparison','#reports','#history','#sources','#parties'];
if(params.has('mp')||params.has('year')||params.has('q')||mpHashes.includes(hash)){
 const next=new URL('mps.html',current);
 for(const key of ['mp','year','q'])if(params.has(key))next.searchParams.set(key,params.get(key));
 if(mpHashes.includes(hash))next.hash=hash;
 location.replace(next.href);
}else if(hash==='#methodology')location.replace(new URL('about.html#methodology',current).href);
