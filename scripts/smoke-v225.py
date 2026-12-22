import os
from playwright.sync_api import sync_playwright
BASE=os.getenv("POUNDLENS_BASE","http://127.0.0.1:8010/").rstrip("/")+"/"
with sync_playwright() as p:
 b=p.chromium.launch(**({'executable_path':os.environ['POUNDLENS_CHROMIUM']} if os.getenv('POUNDLENS_CHROMIUM') else {}))
 page=b.new_page(viewport={'width':1280,'height':950});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def go(path):page.goto(BASE+path,wait_until='domcontentloaded')
 for id in ['4082','1427','1423']:
  go('mps.html?year=2025-26&mp='+id)
  page.locator('#profile[open]').wait_for(timeout=30000)
  assert not page.locator('#profile-household').count()
  assert page.locator('#profile-content .profile-shortcuts a').count()>=4
  for width in [390,768,1280]:
   page.set_viewport_size({'width':width,'height':950})
   assert page.locator('#profile-content').evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(id,width)
   assert page.locator('#profile-content .profile-shortcuts').evaluate('e=>{const a=[...e.children].map(x=>x.getBoundingClientRect());return a.every((x,i)=>a.every((y,j)=>i===j||x.right<=y.left+1||x.left>=y.right-1||x.bottom<=y.top+1||x.top>=y.bottom-1))}')
  if id in ['1427','1423']:
   assert page.locator('#profile-content a[href^="role-records.html?role="]').count()
   page.locator('#profile-records button[data-record="interests"]').click()
   page.locator('#interest-edition').wait_for(timeout=30000)
   assert 'includes expired' in page.locator('#interest-edition').inner_text()
  if id=='1427' and os.getenv('POUNDLENS_SCREENSHOTS'):page.screenshot(path='/tmp/pl225-burnham.png')
 go('councils.html?q=Camden')
 page.locator('#council-people .representative-card').first.wait_for(timeout=30000)
 assert page.locator('#council-people a[href="role-records.html?role=London"]').is_visible()
 assert 'Council mayor or leader' not in page.locator('#council-people').inner_text()
 page.locator('.service-reader-card').first.wait_for(timeout=30000)
 page.locator('.service-reader-card').first.scroll_into_view_if_needed()
 if os.getenv('POUNDLENS_SCREENSHOTS'):page.screenshot(path='/tmp/pl225-council.png')
 page.locator('#council-people a[href="role-records.html?role=London"]').click()
 page.locator('.role-card').first.wait_for(timeout=30000)
 assert page.locator('#role-title').inner_text()=='Sadiq Khan'
 assert '269 dated' in page.locator('#role-content').inner_text()
 page.locator('#role-kind').select_option(label='Approved GLA expense')
 assert page.locator('.role-card').count()==7
 page.locator('#role-choice').select_option('boris')
 assert page.locator('.role-card').count()==24
 go('ministerial.html?name=Lisa+Nandy&year=2026-27')
 page.locator('.group-cost-report').wait_for(timeout=30000)
 assert page.locator('.group-cost-report').evaluate('e=>!e.closest("details")')
 assert '£25,500' in page.locator('.group-cost-report').inner_text()
 assert page.locator('.minister-record .record-why').count()>0
 page.locator('.group-cost-report').scroll_into_view_if_needed()
 if os.getenv('POUNDLENS_SCREENSHOTS'):page.screenshot(path='/tmp/pl225-ministerial.png')
 go('connections.html?q=LNT+Solutions')
 page.locator('#supplier-links .supplier-card').wait_for(timeout=30000)
 assert 'Lawrence Neil Tomlinson' in page.locator('#supplier-links').inner_text()
 assert 'no connection to a later award decision is established' in page.locator('#supplier-links').inner_text()
 page.locator('#connection-query').fill('unmatchedzzzzz')
 assert page.locator('#supplier-links').is_hidden()
 assert not errors,errors
 print('PASS: v2.2.5 profile layouts, missing years, historic register, council, role records, visible group cost and supplier connections')
 b.close()
