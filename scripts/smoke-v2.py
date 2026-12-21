"""Browser smoke checks against a locally served full static snapshot. No external analytics call."""
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:8010/'
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]; requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.route('https://www.googletagmanager.com/**',lambda route:route.fulfill(status=200,body=''))
    def postcode(route):
        if '/outcodes/' in route.request.url:
            route.fulfill(json={'result':{'parliamentary_constituency':['Wigan','Makerfield']}}, headers={'Access-Control-Allow-Origin':'*'})
        elif '?q=' in route.request.url:
            route.fulfill(json={'result':[{'parliamentary_constituency_2024':'Wigan'},{'parliamentary_constituency_2024':'Makerfield'},{'parliamentary_constituency_2024':'Wigan'}]}, headers={'Access-Control-Allow-Origin':'*'})
        else:
            route.fulfill(json={'result':{'parliamentary_constituency_2024':'Wigan'}}, headers={'Access-Control-Allow-Origin':'*'})
    page.route('https://api.postcodes.io/**',postcode)
    page.route('https://members-api.parliament.uk/**',lambda route:route.fulfill(json={'items':[],'totalResults':0},headers={'Access-Control-Allow-Origin':'*'}))
    page.goto(BASE,wait_until='domcontentloaded')
    page.locator('#analytics-banner').wait_for()
    assert not any('googletagmanager' in u for u in requests)
    page.get_by_role('button',name='Necessary only').click()
    assert not any('googletagmanager' in u for u in requests)
    page.get_by_role('button',name='Cookie settings').click()
    page.get_by_role('button',name='Accept analytics').click()
    page.wait_for_function("() => window.dataLayer.some(e=>e[0]==='event'&&e[1]==='page_view')")
    assert page.evaluate("window['ga-disable-G-4YW4CCHJ5E']===false")
    page.get_by_role('button',name='Cookie settings').click()
    page.get_by_role('button',name='Necessary only').click()
    page.wait_for_load_state('domcontentloaded')
    page.wait_for_function("() => window['ga-disable-G-4YW4CCHJ5E']===true")
    page.locator('#national-summary').wait_for()
    assert page.locator('#mp-search').is_visible()
    assert page.locator('.header-actions .preview').count()==0
    assert page.locator('footer .footer-version').inner_text()=='v2.1.1'
    page.locator('.header-actions .support-trigger').wait_for()
    assert page.evaluate("document.querySelector('.support-trigger').offsetHeight===document.querySelector('#theme-toggle').offsetHeight && document.querySelector('.support-trigger').offsetWidth===document.querySelector('#theme-toggle').offsetWidth")
    for width in [320,390,768,1024]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),width
    page.set_viewport_size({'width':390,'height':844})
    page.fill('#mp-search','wN1')
    page.locator('#home-postcode-results button').first.wait_for()
    assert page.locator('#home-postcode-results button').count()==2
    page.fill('#mp-search','wN1  1Aa')
    page.wait_for_function("() => document.querySelectorAll('#home-postcode-results button').length===1")
    page.locator('#mp-search').press('Enter')
    page.wait_for_url('**/mps.html?**')
    page.wait_for_function("() => document.getElementById('search').value==='Wigan' && !document.getElementById('year').disabled && document.getElementById('year-label').textContent.length>0")
    assert 'WN1' not in page.url.upper()
    page.wait_for_function("() => document.querySelector('#year').options.length>0")
    page.select_option('#year','2025-26')
    page.wait_for_function("() => document.getElementById('year-label').textContent==='2025–26' && !document.getElementById('year').disabled")
    page.fill('#search','WN')
    assert page.locator('#mp-postcode-area').is_visible()
    page.click('#mp-postcode-area')
    page.wait_for_function("() => document.querySelectorAll('#mp-postcode-results button').length===2")
    page.fill('#search','wN1')
    page.wait_for_function("() => document.querySelectorAll('#mp-postcode-results button').length===2")
    page.fill('#search','wn11aa')
    page.wait_for_function("() => document.querySelectorAll('#mp-postcode-results button').length===1")
    page.wait_for_function("() => document.getElementById('members').textContent.includes('Lisa Nandy')")
    page.click('#postcode-clear')
    assert not page.locator('#mp-postcode-results').is_visible()
    page.fill('#search','Labour')
    page.wait_for_function("() => document.querySelector('#members tr td:nth-child(2)')?.textContent.includes('Labour')")
    page.locator('#theme-toggle').click()
    theme=page.locator('html').get_attribute('data-theme')
    page.goto(BASE+'government.html?v=2.1.1')
    assert page.locator('html').get_attribute('data-theme')==theme
    page.locator('.gov-drill summary').first.click()
    page.locator('.gov-detail-row').first.wait_for()
    page.select_option('#gov-unit','person')
    page.wait_for_function("() => document.getElementById('gov-denominator').textContent.includes('UK residents')")
    assert '69,483,900' in page.locator('#gov-denominator').inner_text()
    page.fill('#gov-query','unlikely-to-match-abc123')
    page.click('#gov-submit')
    assert page.locator('#gov-search-status').is_visible()
    page.click('#gov-reset')
    assert page.locator('#gov-search-status').is_hidden()
    page.goto(BASE+'ministerial.html?event=world-cup-atlanta')
    page.locator('#minister-results .minister-record').first.wait_for()
    assert page.locator('#minister-results .minister-record').count()==2
    assert 'Hospitality provider' in page.locator('#minister-results').inner_text()
    assert 'Government-funded travel' in page.locator('#minister-results').inner_text()
    assert 'Gift / hospitality supplied by provider' in page.locator('#minister-results').inner_text()
    assert page.locator('#minister-results .share-messenger').count()==2
    page.goto(BASE+'connections.html')
    page.locator('#world-cup-atlanta').wait_for()
    page.locator('#political-funding').wait_for()
    page.goto(BASE+'records.html?view=donors&q=Ben+Delo')
    page.locator('.donor-profile').wait_for()
    assert 'Who received the funding?' in page.locator('.donor-profile').inner_text()
    import json
    from pathlib import Path
    snapshot = Path(__file__).resolve().parents[1] / 'apps/web/transparency/donors.json'
    rows = json.loads(snapshot.read_text())['rows']
    total = sum(r['amount'] for r in rows if r['donor'] == 'Ben Delo')
    pounds, pence = divmod(total, 100)
    expected = f'£{pounds:,}.{pence:02d}'
    assert page.locator('.donor-total > strong').inner_text() == expected
    assert page.locator('.donor-party-grid').get_by_text('Reform UK').count()==1
    page.click('#records-clear')
    assert page.locator('#records-search').input_value()==''
    page.goto(BASE+'mps.html?v=2.1.1&year=2025-26&mp=4082')
    page.locator('#profile[open] .reader-summary').wait_for(timeout=30000)
    assert 'MP expenses and everyday household bills' in page.locator('.reader-summary').inner_text()
    assert 'Staffing and office costs (annual)' not in page.locator('.reader-summary').inner_text()
    assert page.locator('.profile-minister').count()==1
    page.locator('#profile[open] #profile-claims').wait_for()
    page.locator('#profile-content .profile-shortcuts a[href="#profile-claims"]').click()
    assert page.locator('#profile-content').evaluate('(e)=>e.scrollTop')>0
    assert page.locator('html').evaluate("(e)=>e.classList.contains('profile-open')")
    page.locator('#close-profile').click()
    page.locator('#profile[open]').wait_for(state='hidden')
    page.wait_for_function("() => !document.documentElement.classList.contains('profile-open')")
    assert not page.locator('html').evaluate("(e)=>e.classList.contains('profile-open')")
    assert not errors,errors
    print('Browser smoke: consent, responsive layout, postcode search, theme, Treasury, linked records, donors and MP profile passed.')
    browser.close()
