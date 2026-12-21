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
    page.goto(BASE,wait_until='domcontentloaded')
    page.locator('#analytics-banner').wait_for()
    assert not any('googletagmanager' in u for u in requests)
    page.get_by_role('button',name='Necessary only').click()
    assert not any('googletagmanager' in u for u in requests)
    page.get_by_role('button',name='Cookie settings').click()
    page.get_by_role('button',name='Accept analytics').click()
    page.wait_for_function("window.dataLayer.some(e=>e[0]==='event'&&e[1]==='page_view')")
    assert page.evaluate("window['ga-disable-G-4YW4CCHJ5E']===false")
    page.get_by_role('button',name='Cookie settings').click()
    page.get_by_role('button',name='Necessary only').click()
    page.wait_for_load_state('domcontentloaded')
    page.wait_for_function("window['ga-disable-G-4YW4CCHJ5E']===true")
    page.locator('#national-summary').wait_for()
    assert page.locator('#mp-search').is_visible()
    assert page.locator('.header-actions .preview').count()==0
    assert page.locator('footer .footer-version').inner_text()=='v2.1.0'
    page.locator('#theme-toggle').click()
    theme=page.locator('html').get_attribute('data-theme')
    page.goto(BASE+'government.html?v=2.1.0')
    assert page.locator('html').get_attribute('data-theme')==theme
    page.locator('.gov-drill summary').first.click()
    page.locator('.gov-detail-row').first.wait_for()
    page.select_option('#gov-unit','person')
    page.wait_for_function("document.getElementById('gov-denominator').textContent.includes('UK residents')")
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
    page.goto(BASE+'connections.html')
    page.locator('#world-cup-atlanta').wait_for()
    page.locator('#political-funding').wait_for()
    page.goto(BASE+'records.html?view=donors&q=Ben+Delo')
    page.locator('.donor-profile').wait_for()
    assert 'Who received the funding?' in page.locator('.donor-profile').inner_text()
    page.click('#records-clear')
    assert page.locator('#records-search').input_value()==''
    page.goto(BASE+'mps.html?v=2.1.0&year=2025-26&mp=4082')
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
    assert not page.locator('html').evaluate("(e)=>e.classList.contains('profile-open')")
    assert not errors,errors
    print('Browser smoke: consent, theme, Treasury, linked records, donors and MP profile passed.')
    browser.close()
