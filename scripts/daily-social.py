"""Generate a balanced, factual share-card draft. No publication or social account credentials."""
import datetime as dt
from pathlib import Path
from zoneinfo import ZoneInfo
from PIL import Image, ImageDraw, ImageFont
import textwrap
OUT=Path('data/processed/social-draft')
OUT.mkdir(parents=True,exist_ok=True)
date=dt.datetime.now(ZoneInfo('Europe/London')).date()
cards=[
 ('MP expenses are not MP salary','Office rent and staff pay are business costs. Check the original IPSA figures before comparing MPs.','mps.html','IPSA annual publications'),
 ('£676.60','Average UK household weekly spending, April 2024 to March 2025. Compare it with published MP salary and business costs — different measures.','mps.html','ONS Family Spending, 2024–25'),
 ('A gift is not cash','A declared hospitality value is the estimated value of something received, not a cash payment to a minister.','ministerial.html','Government ministerial transparency disclosures'),
 ('Follow the public pound','Explore how Treasury spending is divided between health, pensions, education and more. See the source before drawing conclusions.','government.html','HM Treasury PESA, July 2026'),
 ('Who gives, and to whom?','Political donations can be cash, non-cash support or public funding. See the declared recipient and source rather than assume a personal payment.','records.html?view=donors','Electoral Commission register'),
]
title,body,path,source=cards[date.toordinal()%len(cards)]
url='https://neapolitanowl.github.io/poundlens/'+path
regular='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(n,strong=False): return ImageFont.truetype(bold if strong else regular,n)
def wrap(draw,text,f,width):
    lines=[]; current=''
    for word in text.split():
        candidate=(current+' '+word).strip()
        if current and draw.textlength(candidate,font=f)>width: lines.append(current);current=word
        else: current=candidate
    return '\n'.join(lines+[current])
for height in (1080,1920):
    im=Image.new('RGB',(1080,height),'#113a32');d=ImageDraw.Draw(im)
    d.rounded_rectangle((52,52,1028,height-52),radius=40,fill='#f3f5ef')
    d.ellipse((104,104,184,184),fill='#18644f');d.text((124,108),'£',font=font(53,True),fill='white')
    d.text((207,120),'PoundLens',font=font(49,True),fill='#17372f')
    y=250 if height==1080 else 445
    heading=wrap(d,title,font(75,True),860);d.multiline_text((105,y),heading,font=font(75,True),fill='#17372f',spacing=8)
    y=d.multiline_textbbox((105,y),heading,font=font(75,True),spacing=8)[3]+45
    d.multiline_text((105,y),wrap(d,body,font(43),860),font=font(43),fill='#274b41',spacing=13)
    d.line((105,height-240,975,height-240),fill='#b4c6ba',width=3)
    d.text((105,height-205),source,font=font(31),fill='#17372f')
    d.text((105,height-145),'neapolitanowl.github.io/poundlens',font=font(35,True),fill='#18644f')
    im.save(OUT/f'poundlens-{date}-{1080}x{height}.png',optimize=True)
(OUT/'caption.txt').write_text(title+'\n\n'+body+'\nSource: '+source+'\n'+url+'\n\nFree, independent public data. Review links and context before publishing.\n')
print('Social drafts:',OUT)
