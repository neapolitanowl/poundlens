"""End-to-end regression for compact cards, council representation, role and links."""
import os
from playwright.sync_api import sync_playwright
BASE=os.getenv('POUNDLENS_BASE','http://127.0.0.1:8024/').rstrip('/')+'/'
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':os.environ['POUNDLENS_CHROMIUM']} if os.getenv('POUNDLENS_CHROMIUM') else {}))
    page=b.new_page(viewport={'width':1280,'height':900})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://members-api.parliament.uk/**',lambda r:r.abort())
    page.goto(BASE+'ministerial.html?name=Keir+Starmer&year=2024-25&q=Paralympics')
    trip=page.locator('[id="0384c4e612d52847511a9e85"]')
    trip.wait_for(timeout=120000)
    assert '£22,812.00' in trip.inner_text() and '£699.00' in trip.inner_text()
    assert trip.locator('details.record-extra').get_attribute('open') is None
    assert trip.locator('.record-source-brief a').is_visible()
    trip.locator('.record-extra > summary').click()
    assert 'Official account of Macron talks' in trip.inner_text()
    trip.locator('.record-extra > summary').click()
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':900})
        assert trip.evaluate('e=>e.scrollWidth<=e.clientWidth+2'),width
    page.goto(BASE+'councils.html?council=E09000007&year=2025-26')
    page.locator('#council-people .representative-card').first.wait_for(timeout=30000)
    assert 'Sadiq Khan' in page.locator('#council-people').inner_text()
    assert page.locator('#council-people a',has_text='MP expenses').count()>=2
    assert page.locator('#council-people a',has_text='Official mayoral expenses').is_visible()
    assert page.locator('#council-people a',has_text='Official councillor directory').is_visible()
    page.goto(BASE+'mps.html?year=2026-27&mp=1427')
    page.locator('#profile[open]').wait_for(timeout=30000)
    assert 'Andy Burnham' in page.locator('#profile-title').inner_text()
    assert page.locator('#profile-portrait .pm-badge').is_visible()
    assert page.locator('#profile-claims').get_by_text('Not published in this snapshot').is_visible()
    assert page.locator('#profile-ministerial a',has_text='Connections').is_visible()
    page.locator('#profile-minister-preview .minister-profile-items a').first.wait_for(timeout=120000)
    for width in (320,390,768,1280):
        page.set_viewport_size({'width':width,'height':900})
        assert page.locator('#profile-content').evaluate('e=>e.scrollWidth<=e.clientWidth+2'),width
    page.goto(BASE+'government.html')
    assert page.locator('.gov-search-actions').evaluate("e=>Math.abs(e.firstElementChild.getBoundingClientRect().left-document.querySelector('.unit-pills').firstElementChild.getBoundingClientRect().left)<2")
    page.goto(BASE+'connections.html?q=UNISON')
    card=page.locator('#name-match-results .lead-card').first;card.wait_for(timeout=30000)
    assert 'Trade Union' in card.inner_text()
    assert 'Why these records appear together' in card.inner_text()
    assert 'What we do not know' in card.inner_text()
    assert 'to Labour' in card.locator('details > summary').inner_text()
    assert not errors,errors
    print('PASS: compact records, council representatives, PM profile, alignment and connections')
    b.close()
