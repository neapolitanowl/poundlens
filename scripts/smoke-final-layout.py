"""Browser regression for the seven final requests, against a staged publication."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('POUNDLENS_BASE','http://127.0.0.1:8011/').rstrip('/')+'/'
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for theme in ('light','dark'):
        for width in (320,390,768,1024,1280,1440):
            page.set_viewport_size({'width':width,'height':1000})
            for target in ('councils.html','historical-data.html','statistics.html','ministerial.html'):
                page.goto(base+target,wait_until='domcontentloaded')
                page.evaluate("(theme)=>{document.documentElement.dataset.theme=theme}",theme)
                assert page.locator('.main-nav').evaluate('''e=>{
                  const r=e.getBoundingClientRect(),boxes=[...e.children].map(a=>a.getBoundingClientRect());
                  return boxes.every((a,i)=>a.left>=r.left-1&&a.right<=r.right+1&&boxes.every((b,j)=>i===j||a.right<=b.left+1||a.left>=b.right-1||a.bottom<=b.top+1||a.top>=b.bottom-1))
                }'''),(theme,width,target,'nav overflow')
                assert page.locator('.main-nav > a').all_text_contents()==['Home','MP expenses','Government spending','Ministerial expenses','Council spending','Public records','Connections','Historical records','Explore historical data','Statistics','About']
                assert page.locator('.breadcrumbs').first.evaluate('''e=>{const title=e.parentElement.querySelector('h1');return !title||e.getBoundingClientRect().top>=title.getBoundingClientRect().bottom-1}'''),(width,target,'breadcrumb placement')
    page.goto(base+'historical-data.html?kind=public&year=2025')
    page.locator('#expanded-results h3').first.wait_for()
    assert 'Public spending across datasets' in page.locator('#expanded-kind').inner_text()
    page.goto(base+'ministerial.html')
    page.locator('#minister-year').select_option('2017-18')
    page.locator('#minister-person').fill('Philip Hammond')
    page.wait_for_function("()=>document.querySelector('#minister-results').textContent.includes('Philip Hammond')",timeout=120000)
    page.goto(base+'councils.html?council=E09000019&year=2025-26')
    page.locator('#council-finance h2').wait_for(timeout=30000)
    page.wait_for_function("()=>document.querySelector('#council-finance').textContent.includes('Parking fines, permits and charges')",timeout=30000)
    assert not errors,errors
    browser.close()
    print('Final layout and historical search smoke PASS')
