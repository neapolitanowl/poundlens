#!/usr/bin/env python3
"""Render static, crawler-readable record pages and matching 1200x630 PNGs.
The output is a deployment staging tree. Cache is never served or committed.
"""
import argparse, hashlib, html, io, json, re, os
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from PIL import Image, ImageDraw, ImageFont, ImageOps

BASE="https://neapolitanowl.github.io/poundlens/"
FONT_DIR=Path(os.environ.get("POUNDLENS_FONT_DIR","/usr/share/fonts/truetype/dejavu"))
Image.MAX_IMAGE_PIXELS=10_000_000
def sha(v):return hashlib.sha256(v).hexdigest()
def font(n,bold=False):
    candidates=[FONT_DIR/("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"),Path("/System/Library/Fonts/Supplemental")/("Arial Bold.ttf" if bold else "Arial.ttf")]
    for p in candidates:
        if p.exists():return ImageFont.truetype(str(p),n)
    return ImageFont.load_default(size=n)
def fit(draw,text,width,size,lines=2,bold=False):
    text=" ".join(str(text).split())
    for n in range(size,15,-2):
        f=font(n,bold); words=text.split(); result=[]; line=""
        for w in words:
            candidate=(line+" "+w).strip()
            if line and draw.textlength(candidate,font=f)>width:result.append(line);line=w
            else:line=candidate
        if line:result.append(line)
        if len(result)<=lines and all(draw.textlength(x,font=f)<=width for x in result):return "\n".join(result),f
    f=font(16,bold);out=text
    while out and draw.textlength(out+"…",font=f)>width:out=out[:-1]
    return out+"…",f
def portrait(rec,cache,offline=False):
    ident=rec.get("id","")
    if not re.fullmatch(r"\d{1,7}",ident) or not rec.get("credit"):return None
    f=cache/"portraits"/(ident+".png")
    if not f.exists() and not offline:
        try:
            with urlopen(Request(f"https://members-api.parliament.uk/api/Members/{ident}/Thumbnail",headers={"User-Agent":"PoundLens/2.1 share cards"}),timeout=8) as r:
                u=urlsplit(r.geturl())
                if u.scheme!="https" or not (u.hostname or "").endswith(".parliament.uk"):raise ValueError("Unexpected portrait redirect")
                raw=r.read(2_000_001)
            if len(raw)>2_000_000:raise ValueError("Image too large")
            with Image.open(io.BytesIO(raw)) as source:
                image=ImageOps.fit(source.convert("RGB"),(240,240));f.parent.mkdir(parents=True,exist_ok=True);image.save(f)
        except (OSError,ValueError):return None
    if not f.exists():return None
    return f
def image_for(rec,file,p):
    im=Image.new("RGB",(1200,630),"#f4f7f3");d=ImageDraw.Draw(im)
    d.rectangle((0,0,1200,100),fill="#143b32")
    d.ellipse((38,20,98,80),outline="#a6e6c8",width=4);d.text((56,20),"£",font=font(38,True),fill="white")
    d.line((90,70,109,85),fill="#a6e6c8",width=6)
    d.text((130,25),"PoundLens",font=font(42,True),fill="white")
    d.text((920,38),"PUBLIC RECORDS",font=font(21,True),fill="#d1e7da")
    left=42;width=1116
    if p:
        try:
            with Image.open(p) as pic:im.paste(ImageOps.fit(pic.convert("RGB"),(232,232)),(916,135))
            credit,f=fit(d,rec["credit"],232,18,2);d.multiline_text((916,377),credit,font=f,fill="#344a41")
            width=840
        except OSError:pass
    elif rec.get("person"):
        d.rounded_rectangle((916,135,1148,367),radius=12,fill="#dce5df");d.ellipse((990,164,1074,248),fill="#8aa096");d.rounded_rectangle((964,253,1100,349),radius=54,fill="#8aa096");width=840
    for y,key,size,lines,colour,bold in [(121,"funding",27,2,"#14604c",True),(197,"person",38,2,"#172f28",True),(284,"amount",70,1,"#173d33",True),(390,"what",31,2,"#203c33",True),(476,"period",23,1,"#40564e",False)]:
        t,f=fit(d,rec.get(key,""),width,size,lines,bold);d.multiline_text((left,y),t,font=f,fill=colour,spacing=3)
    d.rectangle((0,523,1200,630),fill="#143b32")
    s,f=fit(d,rec.get("source",""),1116,23,1,True);d.text((42,540),s,font=f,fill="white")
    n,f=fit(d,rec.get("note",""),1116,21,2);d.multiline_text((42,577),n,font=f,fill="#d1e7da")
    # Quantised PNGs keep thousands of static social previews compact.
    im.quantize(colors=96,method=Image.Quantize.MEDIANCUT).save(file,optimize=True)
def document(rec,card_hash):
    esc=lambda s:html.escape(str(s),quote=True)
    target=BASE+rec["target"]; share=BASE+"share/"+rec["slug"]+".html"
    img=BASE+"og/"+rec["slug"]+".png?h="+card_hash[:16]
    title=" · ".join(x for x in [rec["amount"],rec["person"],rec["what"]] if x)
    desc=f'{rec["funding"]}. {rec["period"]}. Source: {rec["source"]}. {rec["note"]}'
    meta={"og:type":"article","og:title":title,"og:description":desc,"og:url":share,"og:site_name":"PoundLens","og:image":img,"og:image:width":"1200","og:image:height":"630","og:image:alt":title,"og:image:type":"image/png","og:image:secure_url":img,"twitter:card":"summary_large_image","twitter:title":title,"twitter:description":desc,"twitter:image":img}
    tags="".join(f'<meta {"name" if k.startswith("twitter:") else "property"}="{k}" content="{esc(v)}">' for k,v in meta.items())
    return f'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{esc(title)} | PoundLens</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{share}">{tags}</head><body><main style="max-width:52rem;margin:3rem auto;padding:1rem;font:1rem/1.6 system-ui"><h1>{esc(title)}</h1><p>{esc(desc)}</p><img src="{esc(img)}" width="1200" height="630" alt="{esc(title)}" style="width:100%;height:auto"><p><a href="{esc(target)}">Open this record on PoundLens</a> · <a href="{esc(rec["sourceUrl"])}">Official source</a></p></main></body></html>\n'
def build(site,cache,offline=False):
    cards=json.loads((site/"data/share-build.json").read_text())
    generic=dict(slug="home",id="",person="",amount="Follow the public pound",funding="INDEPENDENT PUBLIC DATA",what="MP expenses, public spending and political funding",period="",source="Official UK public records",sourceUrl=BASE,target="",note="Free to use. Follow the original sources.")
    cards.append(generic);index={}
    cache.mkdir(parents=True,exist_ok=True);(cache/"cards").mkdir(exist_ok=True)
    # Parallelise independent portrait downloads, but cap concurrency.
    from concurrent.futures import ThreadPoolExecutor
    unique={r.get("id"):r for r in cards if r.get("credit")}
    with ThreadPoolExecutor(max_workers=6) as pool: portraits=dict(zip(unique,pool.map(lambda r:portrait(r,cache,offline),unique.values())))
    for rec in cards:
        slug=rec["slug"]
        if not re.fullmatch(r"(?:home|(?:mp|ministerial)/[A-Za-z0-9_-]+)",slug) or slug in index:raise ValueError("Invalid or repeated share slug")
        target=rec["target"]
        if not re.fullmatch(r"(?:|(?:mps|ministerial|historical-data)\.html\?[^<>\r\n]+)",target):raise ValueError("Invalid redirect")
        p=portraits.get(rec.get("id")); fingerprint=sha(json.dumps(rec,sort_keys=True).encode()+(p.read_bytes() if p else b"")+Path(__file__).read_bytes())
        cached=cache/"cards"/(fingerprint+".png")
        if not cached.exists():image_for(rec,cached,p)
        png=site/"og"/(slug+".png");png.parent.mkdir(parents=True,exist_ok=True);png.write_bytes(cached.read_bytes())
        stub=site/"share"/(slug+".html");stub.parent.mkdir(parents=True,exist_ok=True);stub.write_text(document(rec,fingerprint))
        index[slug]={"sha256":fingerprint}
    (site/"data/share-index.json").write_text(json.dumps(index,sort_keys=True,separators=(",",":"))+"\n")
    (site/"data/share-build.json").unlink()
    print(f"Generated {len(index)} record share previews")
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--site",type=Path,default=Path("apps/web"));p.add_argument("--cache",type=Path,default=Path("data/processed/share-cache"));p.add_argument("--offline",action="store_true");args=p.parse_args();build(args.site,args.cache,args.offline)
