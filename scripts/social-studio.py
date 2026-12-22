#!/usr/bin/env python3
"""Draft and (only after explicit approval) publish source-grounded PoundLens posts."""
import argparse, base64, datetime as dt, hashlib, json, os, random, re, sys, time
from pathlib import Path
from urllib.parse import urljoin, urlparse
from urllib.request import urlopen, Request
from zoneinfo import ZoneInfo
from PIL import Image, ImageDraw, ImageFont

DEFAULT_SITE='https://neapolitanowl.github.io/poundlens/'
DEFAULT_QUEUE=Path.home()/'Library/Application Support/PoundLens/social'
TZ=ZoneInfo('Europe/London')
FACEBOOK_PAGE_ID='61597697770186'
X_USERNAME='noctuanorma'
BRAND_FONTS=Path(__file__).resolve().parents[1]/'assets/noctuanorma/fonts'
APPROVAL_FILES=('caption.txt','x.txt','card-1080.jpg','card-1350.jpg','x-card-1080.jpg')
def today():return dt.datetime.now(TZ).date()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(p,data):
    t=p.with_suffix('.tmp');t.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');t.replace(p)
def https(url):
    u=urlparse(url)
    if u.scheme!='https' or not u.hostname or u.username or u.password:raise ValueError('Expected a public HTTPS URL')
    return url
def snapshot(a):
    if a.local:return json.loads(Path(a.local).read_text())
    with urlopen(Request(urljoin(https(a.site.rstrip('/')+'/'),'transparency/social-records.json'),headers={'User-Agent':'PoundLens-social-studio/2.2.4'}),timeout=30) as r:
        return json.load(r)
def valid(r):
    return (r.get('kind') in ('ministerial','ipsa','gift','hospitality') and isinstance(r.get('amount'),int) and r['amount']>0
        and r.get('amountLabel') in ('Reported public cost','IPSA published paid amount','Declared benefit value')
        and r.get('status') in ('published','Reported government cost','Paid','Declared benefit')
        and (r.get('kind') not in ('gift','hospitality') or r.get('amountLabel')=='Declared benefit value') and not r.get('repaid') and r.get('date','')<=str(today()) and bool(r.get('person') and r.get('what') and r.get('date'))
        and urlparse(r.get('source','')).hostname in ('www.gov.uk','assets.publishing.service.gov.uk','www.theipsa.org.uk')
        and not urlparse(r.get('link','')).scheme and not r.get('link','').startswith('/'))
def font(size,bold=False):
    paths=['/System/Library/Fonts/Supplemental/Arial Bold.ttf' if bold else '/System/Library/Fonts/Supplemental/Arial.ttf',
           '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    for path in paths:
        if Path(path).exists():return ImageFont.truetype(path,size)
    return ImageFont.load_default(size=size)
def wrap(draw,text,f,width):
    lines=[];line=''
    for word in text.split():
        proposed=(line+' '+word).strip()
        if line and draw.textlength(proposed,font=f)>width:lines.append(line);line=word
        else:line=proposed
    return '\n'.join(lines+[line])
def amount(p):return f'£{p/100:,.2f}'
def render(r,folder,site):
    for h in (1080,1350):
        im=Image.new('RGB',(1080,h),'#102c25');d=ImageDraw.Draw(im)
        d.rounded_rectangle((42,42,1038,h-42),radius=34,fill='#f4f6f2')
        d.ellipse((82,85,150,153),fill='#11654e')
        d.text((101,84),'£',font=font(49,True),fill='white')
        d.text((172,88),'PoundLens',font=font(47,True),fill='#102c25')
        d.text((83,182),r['category'],font=font(28,True),fill='#12654f')
        y=244
        for text,size,bold,colour in [(r['person'],56,True,'#102c25'),(amount(r['amount']),78,True,'#12654f'),(r['amountLabel'],30,False,'#102c25'),(r['what'],36,False,'#102c25')]:
            f=font(size,bold);txt=wrap(d,text,f,900)
            while d.multiline_textbbox((83,y),txt,font=f,spacing=8)[3]>h-285 and size>20:
                size-=2;f=font(size,bold);txt=wrap(d,text,f,900)
            if d.multiline_textbbox((83,y),txt,font=f,spacing=8)[3]>h-285:raise ValueError('Card text too long; choose another record')
            d.multiline_text((83,y),txt,font=f,fill=colour,spacing=8);y=d.multiline_textbbox((83,y),txt,font=f,spacing=8)[3]+18
        d.text((83,h-258),'Source date: '+dt.date.fromisoformat(r['date']).strftime('%d %B %Y'),font=font(29,True),fill='#102c25')
        caveat='Published claim date; purpose and rules matter.' if r['kind']=='ipsa' else 'Declared benefit value; not proof of public payment.' if r['kind'] in ('gift','hospitality') else 'Published travel cost; not a finding of misuse.'
        d.multiline_text((83,h-209),wrap(d,caveat,font(28),900),font=font(28),fill='#284f43',spacing=5)
        d.line((83,h-142,997,h-142),fill='#a9c2b5',width=2)
        d.multiline_text((83,h-125),wrap(d,urlparse(site).netloc+urlparse(site).path,font(24,True),900),font=font(24,True),fill='#12654f')
        im.save(folder/f'card-{h}.jpg',quality=92,optimize=True)
def nnfont(family,size,weight='Regular'):
    path=BRAND_FONTS/(family+'.ttf')
    if not path.is_file():raise ValueError('Missing NoctuaNorma font: '+family)
    f=ImageFont.truetype(str(path),size)
    try:f.set_variation_by_name(weight)
    except ValueError:pass
    return f

def render_x(r,folder,site):
    """X is NoctuaNorma; PoundLens remains the named data product."""
    bg, surface, border, gold, ivory, ash='#0A0A0A','#141414','#262626','#D4AF37','#F5F3EE','#A3A096'
    im=Image.new('RGB',(1080,1080),bg);d=ImageDraw.Draw(im)
    d.rounded_rectangle((38,38,1042,1042),radius=18,fill=surface,outline=border,width=2)
    word=nnfont('spacegrotesk',37,'Medium')
    x=80
    for char in 'NOCTUANORMA':
        d.text((x,72),char,font=word,fill=ivory);x+=d.textlength(char,font=word)+4
    d.text((80,130),'PoundLens · public records',font=nnfont('inter',26),fill=ash)
    d.line((80,180,1000,180),fill=border,width=2)
    y=208
    for value,size,family,weight,colour in [(r['person'],53,'spacegrotesk','SemiBold',ivory),(amount(r['amount']),76,'jetbrainsmono','Medium',gold),(r['amountLabel'],30,'inter','Medium',ivory),(r['what'],36,'inter','Regular',ivory)]:
        f=nnfont(family,size,weight);txt=wrap(d,value,f,920)
        while d.multiline_textbbox((80,y),txt,font=f,spacing=10)[3]>790 and size>20:
            size-=2;f=nnfont(family,size,weight);txt=wrap(d,value,f,920)
        if d.multiline_textbbox((80,y),txt,font=f,spacing=10)[3]>790:raise ValueError('Record does not fit NoctuaNorma card')
        d.multiline_text((80,y),txt,font=f,fill=colour,spacing=10);y=d.multiline_textbbox((80,y),txt,font=f,spacing=10)[3]+18
    d.line((80,810,1000,810),fill=border,width=2)
    date=dt.date.fromisoformat(r['date']).strftime('%d %B %Y')
    d.text((80,828),'Record date: '+date,font=nnfont('inter',26,'Medium'),fill=ivory)
    caveat='IPSA claim date may be a processing date or aggregate.' if r['kind']=='ipsa' else 'Declared benefit value; public payment not established.' if r['kind'] in ('gift','hospitality') else 'Reported public cost; not a finding of misuse.'
    d.multiline_text((80,872),wrap(d,caveat,nnfont('inter',23),920),font=nnfont('inter',23),fill=ash,spacing=4)
    source=urlparse(r['source']).netloc
    d.text((80,942),'Source: '+('IPSA' if source=='www.theipsa.org.uk' else 'GOV.UK')+(' · row '+str(r['sourceRow']) if r.get('sourceRow') is not None else '')+' · full source in record',font=nnfont('inter',23),fill=ash)
    d.text((80,980),urlparse(site).netloc+urlparse(site).path,font=nnfont('inter',23,'Medium'),fill=gold)
    im.save(folder/'x-card-1080.jpg',quality=92,optimize=True)

def draft(a):
    q=a.queue;q.mkdir(parents=True,exist_ok=True)
    for f in ('spacegrotesk','inter','jetbrainsmono'):
        if not (BRAND_FONTS/(f+'.ttf')).exists():raise SystemExit('Missing bundled NoctuaNorma font '+f)
    used={p.parent.name for p in q.glob('*/post.json')}
    # IDs are hashed from the stable canonical record and source; never repeat a previously drafted item.
    rows=[r for r in snapshot(a)['rows'] if valid(r) and (not a.person or all(t in r['person'].casefold() for t in a.person.casefold().split())) and (a.kind=='any' or r['kind']==a.kind or a.kind=='benefits' and r['kind'] in ('gift','hospitality')) and (not a.year or r['date'].startswith(a.year))]
    for r in rows:r['draft_id']=hashlib.sha256((r['id']+'|'+r['source']).encode()).hexdigest()[:16]
    rows=[r for r in rows if r['draft_id'] not in used]
    if a.mode=='new':rows.sort(key=lambda r:r['date'],reverse=True);rows=rows[:max(1,min(20,len(rows)))]
    elif a.mode=='old':rows.sort(key=lambda r:r['date']);rows=rows[:max(1,min(20,len(rows)))]
    random.shuffle(rows)
    for r in rows:
        folder=q/r['draft_id'];folder.mkdir(mode=0o700,exist_ok=False)
        try:render(r,folder,a.site);render_x(r,folder,a.site)
        except ValueError:
            for f in folder.iterdir():f.unlink()
            folder.rmdir();continue
        url=urljoin(https(a.site.rstrip('/')+'/'),r['link'])
        display_date=dt.date.fromisoformat(r['date']).strftime('%d %B %Y')
        fact=f"{r['person']} — {amount(r['amount'])}\n{r['what']}\nPublished record date: {display_date}."
        caveat='IPSA paid claim; the source date may be a processing date or aggregate. Business costs may be allowed under IPSA rules.' if r['kind']=='ipsa' else 'Declared value of a benefit from the named provider; not evidence of a public payment, private use or conflict of interest.' if r['kind'] in ('gift','hospitality') else 'Government-reported cost; it can cover accompanying officials. The purpose does not establish private use or misuse.'
        caption=f"{fact}\n\n{caveat}\n\nFull record: {url}\nOfficial source: {r['source']}\nSource row: {r.get('sourceRow','Not stated')}\n\nPoundLens — independent, non-partisan public spending data. #PoundLens #PublicSpending #UKPolitics"
        x=f"NoctuaNorma | PoundLens — {r['person']}: {amount(r['amount'])} ({r['amountLabel']}). Record date {display_date}. See purpose, original source and scope. {url}"
        # Never trim factual caveats into an allegation. A short URL is counted as 23 by X.
        if len(x)-len(url)+23>280:x=f"PoundLens | {r['person']} — {amount(r['amount'])}. {r['amountLabel']}, {display_date}. Check purpose and source: {url}"
        (folder/'caption.txt').write_text(caption+'\n');(folder/'x.txt').write_text(x+'\n')
        save(folder/'post.json',{'schema':1,'created':str(today()),'record':r,'url':url,'publications':{}})
        print('Draft:',folder);print(caption);return
    print('No unused, suitable source-grounded records; nothing drafted.')
def approved(folder):
    p=folder/'approval.json'
    if not p.is_file() or not all((folder/f).is_file() for f in APPROVAL_FILES):return False
    return json.loads(p.read_text())['hashes']=={f:sha(folder/f) for f in APPROVAL_FILES}
def approve(a):
    folder=a.queue/a.id
    data=json.loads((folder/'post.json').read_text())
    if not all((folder/f).is_file() for f in APPROVAL_FILES):raise SystemExit('Old draft format: generate a new draft before approval.')
    print('Approve only after reading official source:',data['record']['source'])
    save(folder/'approval.json',{'date':str(today()),'hashes':{f:sha(folder/f) for f in APPROVAL_FILES}})
    print('Approved:',folder)
def env(name):
    v=os.environ.get(name)
    if not v:raise ValueError('Missing configuration '+name)
    return v
def verify_account(platform,token,version):
    import requests
    if platform=='facebook':
        page=os.environ.get('META_PAGE_ID',FACEBOOK_PAGE_ID)
        if page!=FACEBOOK_PAGE_ID:raise ValueError('Facebook destination must be PoundLens')
        res=requests.get(f'https://graph.facebook.com/{version}/me',params={'fields':'id,name'},headers={'Authorization':'Bearer '+token},timeout=20)
        if not res.ok or str(res.json().get('id'))!=page:raise ValueError('Token is not for the configured PoundLens Page')
        return page
    if platform=='x':
        res=requests.get('https://api.x.com/2/users/me',headers={'Authorization':'Bearer '+token},timeout=20)
        if not res.ok or res.json().get('data',{}).get('username','').casefold()!=X_USERNAME:raise ValueError('X token is not for @noctuanorma')
        return X_USERNAME
    raise ValueError('Unsupported account verification')

def send(platform,folder,post):
    import requests
    def call(url,token,**kw):
        r=requests.post(url,headers={'Authorization':'Bearer '+token},timeout=45,**kw)
        if not r.ok:raise RuntimeError(f'{platform} API HTTP {r.status_code}; check developer console (not automatically retried)')
        return r.json()
    caption=(folder/'caption.txt').read_text().strip()
    version=os.getenv('META_GRAPH_VERSION','v27.0')
    if not re.fullmatch(r'v\d+\.\d+',version):raise ValueError('Invalid Graph API version')
    if platform=='facebook':
        token=env('META_PAGE_TOKEN');page=verify_account('facebook',token,version)
        if not page.isdigit():raise ValueError('Invalid page ID')
        with (folder/'card-1080.jpg').open('rb') as image:
            result=call(f'https://graph.facebook.com/{version}/{page}/photos',token,files={'source':('card.jpg',image,'image/jpeg')},data={'message':caption,'published':'true'})
        return result.get('post_id') or result['id']
    if platform=='instagram':
        token=env('IG_USER_TOKEN');ig=env('IG_USER_ID')
        if not ig.isdigit():raise ValueError('Invalid Instagram ID')
        # Publish only a byte-identical approved image, hosted on HTTPS.
        url=https(env('SOCIAL_IMAGE_BASE').rstrip('/')+'/'+folder.name+'/card-1350.jpg')
        with urlopen(url,timeout=20) as r:remote=r.read(6_000_000)
        if hashlib.sha256(remote).hexdigest()!=sha(folder/'card-1350.jpg'):raise ValueError('Hosted image missing or not the approved image')
        base=f'https://graph.instagram.com/{version}/{ig}'
        container=call(base+'/media',token,data={'image_url':url,'caption':caption})['id']
        # Meta may process the container asynchronously; no duplicate publish retry.
        for _ in range(12):
            poll=requests.get(f'https://graph.instagram.com/{version}/{container}',params={'fields':'status_code'},headers={'Authorization':'Bearer '+token},timeout=20)
            if poll.ok and poll.json().get('status_code')=='FINISHED':break
            if poll.ok and poll.json().get('status_code') in ('ERROR','EXPIRED'):raise RuntimeError('Instagram media container failed')
            time.sleep(5)
        else:raise RuntimeError('Instagram container not ready')
        return call(base+'/media_publish',token,data={'creation_id':container})['id']
    if platform=='x':
        token=env('X_USER_TOKEN');verify_account('x',token,version)
        media=base64.b64encode((folder/'x-card-1080.jpg').read_bytes()).decode()
        result=call('https://api.x.com/2/media/upload',token,json={'media':media,'media_category':'tweet_image','media_type':'image/jpeg'})
        media_id=result['data']['id']
        return call('https://api.x.com/2/tweets',token,json={'text':(folder/'x.txt').read_text().strip(),'media':{'media_ids':[media_id]}})['data']['id']
    raise ValueError('Unknown platform')
def publish(a):
    q=a.queue;q.mkdir(parents=True,exist_ok=True)
    if a.delay:time.sleep(random.randint(0,a.delay))
    lock=q/'.publish-lock'
    try:lock.mkdir()
    except FileExistsError:raise SystemExit('Another publishing process is running, or a previous attempt needs manual review.')
    try:
        folders=[q/a.id] if a.id else sorted(p.parent for p in q.glob('*/approval.json'))
        for folder in folders:
            if not approved(folder):continue
            post=json.loads((folder/'post.json').read_text())
            pending=[pl for pl in a.platform if pl not in post['publications']]
            if not pending:continue
            for pl in pending:
                # Block unattended retries even if the response is lost after a post was created.
                if any(json.loads(p.read_text()).get('publications',{}).get(pl,{}).get('day')==str(today()) for p in q.glob('*/post.json')):continue
                post['publications'][pl]={'state':'attempting','day':str(today())};save(folder/'post.json',post)
                try:
                    pid=send(pl,folder,post);post['publications'][pl]={'state':'published','id':str(pid),'day':str(today())}
                    print(pl,'published ID',pid)
                except Exception as e:
                    post['publications'][pl]={'state':'manual-review','day':str(today())}
                    print(pl,type(e).__name__, 'Check the platform and configuration before retrying.',file=sys.stderr)
                save(folder/'post.json',post)
            return
        print('No approved unpublished draft available.')
    finally:lock.rmdir()
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--queue',type=Path,default=DEFAULT_QUEUE);p.add_argument('--site',default=DEFAULT_SITE)
    sub=p.add_subparsers(dest='command',required=True)
    d=sub.add_parser('draft');d.add_argument('--local',type=Path);d.add_argument('--mode',choices=('mix','new','old'),default='mix');d.add_argument('--person',help='Name or partial name of any politician in the indexed source');d.add_argument('--kind',choices=('any','ministerial','ipsa','benefits','gift','hospitality'),default='any');d.add_argument('--year',help='Calendar year, including older records');d.set_defaults(fn=draft)
    ap=sub.add_parser('approve');ap.add_argument('id');ap.set_defaults(fn=approve)
    pu=sub.add_parser('publish');pu.add_argument('id',nargs='?');pu.add_argument('--platform',choices=('facebook','instagram','x'),nargs='+',required=True);pu.add_argument('--delay',type=int,default=0,choices=range(0,21601),metavar='SECONDS');pu.set_defaults(fn=publish)
    a=p.parse_args()
    if getattr(a,'id',None) and not re.fullmatch(r'[a-f0-9]{16}',a.id):p.error('Invalid draft ID')
    a.fn(a)
if __name__=='__main__':main()
