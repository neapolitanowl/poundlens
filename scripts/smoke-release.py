"""Regression coverage for the visible navigation, missing expenses and evidence tools."""
import os
from playwright.sync_api import sync_playwright
BASE=os.getenv('POUNDLENS_BASE','http://127.0.0.1:8010/').rstrip('/')+'/'
NAV=['Home','MP expenses','Government spending','Ministerial expenses','Council spending','Public records','Connections','Historical records','Explore historical data','Statistics','About']
with sync_playwright() as p:
    chrome=os.getenv('POUNDLENS_CHROMIUM')
    browser=p.chromium.launch(**({'executable_path':chrome} if chrome else {}))
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    for width in (320,390,768,1024,1440):
        page.set_viewport_size({'width':width,'height':1000})
        for target in ('index.html','councils.html','historical-data.html','statistics.html','ministerial.html','connections.html'):
            page.goto(BASE+target,wait_until='domcontentloaded')
            assert page.locator('.main-nav>a').all_text_contents()==NAV,(width,target)
            for theme in ('light','dark'):
                page.evaluate("(theme)=>{document.documentElement.dataset.theme=theme}",theme)
                assert page.locator('.main-nav').evaluate('''e=>{
                  const r=e.getBoundingClientRect(),a=[...e.children].map(x=>x.getBoundingClientRect());
                  return a.every((x,i)=>x.width>0&&x.height>0&&x.left>=r.left-1&&x.right<=r.right+1&&a.every((y,j)=>i===j||x.right<=y.left+1||x.left>=y.right-1||x.bottom<=y.top+1||x.top>=y.bottom-1))
                }'''),(width,target,theme,'nav overflow')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,target,theme,'horizontal overflow')
    page.set_viewport_size({'width':1440,'height':1000})
    page.route("https://members-api.parliament.uk/api/Members/**",lambda route:route.abort())
    page.goto(BASE+'mps.html?year=2026-27&q=Andy+Burnham')
    # The independent downloaded Commons roster should work even when Parliament is offline.
    page.wait_for_function("()=>document.querySelector('#members .directory-only')?.textContent.includes('Andy Burnham')",timeout=30000)
    assert 'Not published' in page.locator('#members .directory-only').inner_text()
    assert '2017–18' in page.locator('#members .directory-only').inner_text()
    assert page.locator('#other-roles-1427 summary').is_visible()
    assert 'Mayor of Greater Manchester' in page.locator('#other-roles-1427 summary').inner_text()
    assert page.locator('#members .directory-only input[type=checkbox]').count()==0
    page.goto(BASE+'councils.html?council=E09000007&year=2025-26')
    page.locator('#council-finance h2').first.wait_for(timeout=30000)
    for heading in ('Where the money comes from','What the council spends money on','Parking fines, permits and charges','What is left?'):
        assert heading in page.locator('#council-finance').inner_text()
    assert 'Parking fines' in page.locator('#council-finance').inner_text()
    assert 'Staff costs (included)' in page.locator('#council-finance').inner_text()
    assert 'Money left at year end' in page.locator('#council-finance').inner_text()
    page.goto(BASE+'ministerial.html?type=spotlight')
    assert page.locator('#spotlight-note').is_visible()
    assert page.locator('[data-quick=spotlight]').get_attribute('aria-pressed')=='true'
    page.locator('#minister-person').fill('Lisa Nandy')
    page.locator('#minister-results').get_by_text('World Cup semi-final',exact=True).first.wait_for()
    assert 'Approx.' in page.locator('#minister-results').inner_text()
    page.goto(BASE+'connections.html?q=UNISON')
    page.locator('#name-match-results article').first.wait_for(timeout=30000)
    assert 'Why these records appear together' in page.locator('#name-match-results').inner_text()
    assert 'What we do not know' in page.locator('#name-match-results').inner_text()
    assert 'Trade Union' in page.locator('#name-match-results').inner_text()
    assert 'Official donation' in page.locator('#name-match-results').text_content()
    page.goto(BASE)
    page.locator('#home-spotlight article').first.wait_for()
    assert page.locator('#home-spotlight article a').count()>=2
    assert not errors,errors
    browser.close()
    print('PASS: responsive navigation, Burnham search, council accounts, spotlight, evidence search and home.')
