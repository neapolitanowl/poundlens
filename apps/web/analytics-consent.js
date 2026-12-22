/* Basic consent mode: the Google tag is not requested until explicit consent.
   Never send raw searches, postcodes, donation names, query strings or claim IDs. */
(() => {
 'use strict';
 const ID='G-4YW4CCHJ5E', KEY='poundlens.analytics.v2', topics=new Set(['mp-expenses','government','ministers','travel','hospitality','connected','tv-licences','rent','council-tax','donors','contracts','councils','statistics']);
 const page=location.origin+location.pathname;
 let enabled=false,choice=null,tagState='not loaded',observedCollect=false,observer=null;
 function reportStatus(){
  const el=document.getElementById('analytics-tag-status');
  if(el)el.textContent=choice==='yes'?'Analytics consent granted · Google tag '+ID+': '+tagState+'. '+(observedCollect?'A Google Analytics collection request was observed by this browser. ':'No collection request observed yet (browser timing support varies). ')+'Confirm receipt in GA4 Realtime or DebugView.':choice==='no'?'Analytics declined · no Google tag requested.':'Analytics consent not yet granted · no Google tag requested.';
  const test=document.getElementById('analytics-test');
  if(test)test.disabled=!enabled||choice!=='yes'||tagState!=='script loaded';
 }
 function inspectRequests(entries){
  if(!enabled||choice!=='yes')return;
  for(const entry of entries){
   try{const u=new URL(entry.name);if((u.hostname==='google-analytics.com'||u.hostname.endsWith('.google-analytics.com')||u.hostname==='analytics.google.com'||u.hostname.endsWith('.analytics.google.com'))&&/^\/(?:g\/)?collect(?:\/|$)/.test(u.pathname)){observedCollect=true;reportStatus();break}}catch{}
  }
 }
 function watchRequests(){
  if(typeof PerformanceObserver!=='function')return;
  try{observer=new PerformanceObserver(list=>inspectRequests(list.getEntries()));observer.observe({type:'resource',buffered:true})}catch{}
 }
 try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&['yes','no'].includes(saved.value)&&Date.now()-saved.at<180*86400000)choice=saved.value}catch{}
 window['ga-disable-'+ID]=true;
 function enable(){
  if(enabled||choice!=='yes')return;
  enabled=true;window['ga-disable-'+ID]=false;window.dataLayer=window.dataLayer||[];watchRequests();
  // A real arguments object is expected by gtag.
  window.gtag=function(){window.dataLayer.push(arguments)};
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('js',new Date());
  window.gtag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:page,page_referrer:'',page_title:document.title,cookie_expires:15552000,cookie_update:false,cookie_path:'/poundlens/'});
  window.gtag('event','page_view',{send_to:ID,page_location:page,page_referrer:'',page_title:document.title});
  const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;s.referrerPolicy='no-referrer';tagState='loading';s.onload=()=>{tagState='script loaded';reportStatus()};s.onerror=()=>{tagState='failed to load (network or blocker)';reportStatus()};document.head.append(s);reportStatus();
  const route=location.pathname.split('/').filter(Boolean).at(-1)||'';
  const qs=new URLSearchParams(location.search);
  const view=qs.get('view'),metric=qs.get('metric')||'',type=qs.get('type');
  let topic=({'government.html':'government','connections.html':'connected','statistics.html':'statistics','mps.html':'mp-expenses','ministerial.html':'ministers'})[route];
  if(route==='records.html'&&['donors','contracts','councils'].includes(view))topic=view;
  if(route==='mps.html'){if(metric.includes('_tv'))topic='tv-licences';else if(metric.includes('_rent'))topic='rent';else if(metric.includes('council_tax'))topic='council-tax'}
  if(route==='ministerial.html'){if(type==='travel')topic='travel';if(type==='hospitality')topic='hospitality';if(qs.has('event')||qs.get('linked')==='1')topic='connected'}
  if(topic)window.trackPoundLensLookup('topic',topic);
 }
 window.trackPoundLensLookup=(type,key)=>{
  if(!enabled||choice!=='yes'||typeof window.gtag!=='function')return;
  // Entity IDs are public Parliament IDs, never user IDs. Topic labels are fixed.
  const valid=(type==='mp'||type==='minister')&&/^\d{1,7}$/.test(String(key))||type==='topic'&&topics.has(key);
  if(!valid)return;
  window.gtag('event','poundlens_lookup',{send_to:ID,lookup_type:type,lookup_key:String(key),page_location:page,page_referrer:''});
 };
 function withdrawCookies(){
  // Remove this site's GA cookies at known host/path variants, not other sites' cookies.
  for(const name of document.cookie.split(';').map(x=>x.trim().split('=')[0]).filter(n=>/^_ga(?:_|$)/.test(n))){
   for(const path of ['/','/poundlens','/poundlens/'])for(const domain of ['',location.hostname,'.'+location.hostname]){
    document.cookie=name+'=; Max-Age=0; path='+path+(domain?'; domain='+domain:'')+'; SameSite=Lax; Secure';
   }
  }
 }
 function choose(value){
  const wasEnabled=enabled;choice=value;
  try{localStorage.setItem(KEY,JSON.stringify({value,at:Date.now()}))}catch{}
  document.getElementById('analytics-banner')?.remove();
  if(value==='yes')enable();
  else{window['ga-disable-'+ID]=true;enabled=false;tagState='not loaded';observedCollect=false;observer?.disconnect();observer=null;withdrawCookies();reportStatus();if(wasEnabled)location.reload()}
 }
 function banner(){
  if(document.getElementById('analytics-banner'))return;
  const el=document.createElement('aside');el.id='analytics-banner';el.className='analytics-banner';el.setAttribute('aria-label','Analytics and privacy choices');
  el.innerHTML='<div><h2>Help improve PoundLens?</h2><p>Optional Google Analytics measures page views and selections of published topics or MP records. We do not send typed searches or postcodes. No advertising cookies. You can change your choice any time.</p><a href="https://neapolitanowl.github.io/poundlens/about.html?v=2.2.0#privacy">Privacy and data use</a></div><div class="analytics-choices"><button type="button" class="secondary" data-consent="yes">Accept analytics</button><button type="button" class="secondary" data-consent="no">Necessary only</button></div>';
  el.querySelectorAll('[data-consent]').forEach(button=>button.onclick=()=>choose(button.dataset.consent));
  // A manual, non-modal popover sits in the browser's top layer. It does not
  // make the underlying page inert or require consent to read the site.
  if(typeof el.showPopover==='function'){
   el.setAttribute('popover','manual');document.body.append(el);
   try{el.showPopover()}catch{el.removeAttribute('popover')}
  }else document.body.append(el);
 }
 function init(){
  const button=document.createElement('button');button.type='button';button.className='secondary small';button.textContent='Cookie settings';button.onclick=banner;(document.querySelector('footer .footer-inner')||document.body).append(button);
  if(choice==='yes')enable();else if(choice===null)banner();else withdrawCookies();reportStatus();
  document.getElementById('analytics-settings')?.addEventListener('click',banner);
  const test=document.getElementById('analytics-test');
  test?.addEventListener('click',()=>{
   if(choice!=='yes'||!enabled||tagState!=='script loaded')return;
   window.gtag('event','poundlens_diagnostic',{send_to:ID,debug_mode:true,page_location:page,page_referrer:'',page_title:document.title});
   const result=document.getElementById('analytics-test-result');
   if(result)result.textContent='Test event requested: poundlens_diagnostic. Check GA4 Realtime or DebugView for receipt. No search text or postcode is included.';
  });
  reportStatus();

 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
