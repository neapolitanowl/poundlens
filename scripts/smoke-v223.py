import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(**({'executable_path':os.environ['POUNDLENS_CHROMIUM']} if os.getenv('POUNDLENS_CHROMIUM') else {}))
 q=b.new_page(viewport={'width':1280,'height':900});errors=[];q.on('pageerror',lambda e: errors.append(str(e)))
 base=os.getenv('POUNDLENS_BASE','http://127.0.0.1:8010/').rstrip('/')+'/'
 q.goto(base+'ministerial.html?name=Nigel+Adams&year=2022-23')
 q.wait_for_function("()=>document.querySelector('#historical-minister-status').textContent.includes('All matching loaded')",timeout=120000)
 print('Nigel',q.locator('#minister-count').inner_text(),q.locator('#minister-results h3').all_text_contents()[:5],flush=True)
 q.locator('#minister-query').fill('high ambition')
 q.wait_for_function("()=>document.querySelector('#minister-count').textContent.startsWith('1 matching record')",timeout=120000)
 assert q.locator('#minister-results article').count()==1
 q.locator('#minister-results .record-extra > summary').first.click()
 assert 'identical source edition' in q.locator('#minister-results').inner_text()
 assert '22 August 2022' in q.locator('#minister-results').inner_text()
 q.goto(base+'ministerial.html?name=Keir+Starmer&year=2024-25&q=Paralympics')
 q.wait_for_function("()=>document.querySelector('#minister-results').textContent.includes('£699.00')",timeout=120000)
 print('Starmer',q.locator('#minister-count').inner_text(),flush=True)
 trip=q.locator('#minister-results article').filter(has_text='£699.00')
 trip.locator('.record-extra > summary').click()
 assert 'Official account of Macron talks' in trip.inner_text()
 q.goto(base+'ministerial.html?name=Andy+Burnham&year=2026-27')
 q.wait_for_function("()=>document.querySelector('#historical-minister-status').textContent.includes('All matching loaded')",timeout=120000)
 assert 'United Nations General Assembly' in q.locator('#minister-results').inner_text() or 'United Nations General Assembly' in q.locator('#minister-results').text_content() or int(q.locator('#minister-count').inner_text().split()[0])>15
 print('Burnham',q.locator('#minister-count').inner_text(),flush=True)
 q.goto(base+'councils.html?council=E09000007&year=2025-26')
 q.locator('.finance-original table').wait_for(state='attached',timeout=30000)
 assert '-£0' not in q.locator('#council-finance').text_content()
 q.locator('summary').filter(has_text='Original financing lines').click()
 q.goto(base+'connections.html?q=The+Spectator')
 q.locator('.lead-card').first.wait_for(timeout=30000)
 assert 'What we do not know' in q.locator('.lead-card').first.inner_text()
 q.goto(base+'mps.html?year=2025-26&mp=4082')
 q.locator('#profile[open]').wait_for(timeout=30000)
 assert q.locator('#profile-content .profile-shortcuts').is_visible()
 print('profile loaded',flush=True)
 for w in [390,768,1280]:
  q.set_viewport_size({'width':w,'height':900})
  assert q.locator('#profile-content').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
 q.goto(base+'index.html');assert q.locator('meta[property="og:image"]').count()==1
 assert q.request.get(base+'og/home.png').ok
 print('page errors',errors,flush=True);assert not errors
 b.close()
