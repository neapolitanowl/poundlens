// Public configuration only. Never commit personal contact details or API keys.
export const siteConfig=Object.freeze({donationUrl:'https://buymeacoffee.com/poundlens',correctionsEmail:''});
export function donationLink(value){try{const u=new URL(value);return u.protocol==='https:'&&['buymeacoffee.com','www.buymeacoffee.com'].includes(u.hostname)&&!/[:@]/.test(u.host)&&/^\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)&&!u.search&&!u.hash&&!u.username&&!u.password?u.href:null}catch{return null}}
export function donationWidgetLink(value){
 const link=donationLink(value);if(!link)return null;
 const profile=new URL(link).pathname.split('/')[1];
 const widget=new URL('https://buymeacoffee.com/widget/page/'+encodeURIComponent(profile));
 widget.searchParams.set('description','Support PoundLens');
 widget.searchParams.set('color','#12664f');
 return widget.href;
}
export function correctionLink(value){return /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)?'mailto:'+value:null}
