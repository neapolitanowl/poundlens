"""Browser smoke checks against a locally served full static snapshot. No external analytics call."""
import os
from playwright.sync_api import sync_playwright
BASE=os.getenv('POUNDLENS_BASE','http://127.0.0.1:8010/').rstrip('/')+'/'
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['POUNDLENS_CHROMIUM']} if os.getenv('POUNDLENS_CHROMIUM') else {}))
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]; requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    # Simulate a tag that consumes queued events and makes a real browser
    # fetch to a mocked collection endpoint, so CSP and consent are exercised.
    mock_tag = r"""(() => {
      const consume = entry => {
        if (entry[0] !== 'event') return;
        const p = entry[2];
        const url = new URL('https://www.google-analytics.com/g/collect');
        url.search = new URLSearchParams({tid:p.send_to,en:entry[1],dl:p.page_location});
        fetch(url).then(r => {
          if(r.ok)(window.__mockCollected ||= []).push(entry[1]);
        }).catch(() => {});
      };
      const layer = window.dataLayer;
      layer.forEach(consume);
      const push = layer.push.bind(layer);
      layer.push = (...events) => {events.forEach(consume);return push(...events)};
    })();"""
    page.route('https://www.googletagmanager.com/**',lambda route:route.fulfill(status=200,content_type='application/javascript',body=mock_tag))
    page.route('https://www.google-analytics.com/**',lambda route:route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*'}))
    def analytics_requests():
        return [u for u in requests if 'googletagmanager.com/' in u or 'google-analytics.com/' in u]

    def postcode(route):
        if '/outcodes/' in route.request.url:
            route.fulfill(json={'result':{'parliamentary_constituency':['Wigan','Makerfield']}}, headers={'Access-Control-Allow-Origin':'*'})
        elif '?q=' in route.request.url:
            route.fulfill(json={'result':[{'parliamentary_constituency_2024':'Wigan'},{'parliamentary_constituency_2024':'Makerfield'},{'parliamentary_constituency_2024':'Wigan'}]}, headers={'Access-Control-Allow-Origin':'*'})
        else:
            route.fulfill(json={'result':{'parliamentary_constituency_2024':'Wigan'}}, headers={'Access-Control-Allow-Origin':'*'})
    page.route('https://api.postcodes.io/**',postcode)
    page.route('https://members-api.parliament.uk/**',lambda route:route.fulfill(json={'items':[],'totalResults':0},headers={'Access-Control-Allow-Origin':'*'}))
    page.goto(BASE+'?ignored=private-test-marker',wait_until='domcontentloaded')
    page.locator('#analytics-banner').wait_for()
    assert not analytics_requests()
    page.get_by_role('button',name='Necessary only').click()
    assert not analytics_requests()
    page.get_by_role('button',name='Cookie settings').click()
    page.get_by_role('button',name='Accept analytics').click()
    page.wait_for_function("() => window.__mockCollected?.includes('page_view')")
    assert any('tid=G-4YW4CCHJ5E' in u and 'en=page_view' in u for u in analytics_requests())
    assert not any('private-test-marker' in u for u in analytics_requests())
    page.goto(BASE+'about.html?ignored=private-test-marker#privacy')
    page.locator('#analytics-test').click()
    page.wait_for_function("() => window.__mockCollected?.includes('poundlens_diagnostic')")
    assert 'poundlens_diagnostic' in page.locator('#analytics-test-result').inner_text()
    assert not any('private-test-marker' in u for u in analytics_requests())
    assert page.evaluate("window['ga-disable-G-4YW4CCHJ5E']===false")
    page.get_by_role('button',name='Cookie settings').click()
    with page.expect_navigation(wait_until='domcontentloaded'):
        page.get_by_role('button',name='Necessary only').click()
    page.wait_for_function("() => window['ga-disable-G-4YW4CCHJ5E']===true")
    assert page.locator('#analytics-test').is_disabled()
    count_after_withdrawal=len(analytics_requests())
    page.goto(BASE,wait_until='domcontentloaded')
    page.locator('#national-summary').wait_for()
    assert len(analytics_requests())==count_after_withdrawal
    assert page.locator('#mp-search').is_visible()
    assert page.locator('.header-actions .preview').count()==0
    assert page.locator('footer .footer-version').inner_text()=='v2.2.4'
    page.locator('.header-actions .support-trigger').wait_for()
    assert page.evaluate("document.querySelector('.support-trigger').offsetHeight===document.querySelector('#theme-toggle').offsetHeight && document.querySelector('.support-trigger').offsetWidth===document.querySelector('#theme-toggle').offsetWidth")
    for width in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),width
        # Compare figures within the same visual row, not across stacked rows.
        assert page.locator('#national-summary-numbers').evaluate("""e => {
          const cards = [...e.querySelectorAll('.stat')];
          return cards.every(a => cards.every(b =>
            Math.abs(a.getBoundingClientRect().top-b.getBoundingClientRect().top)>2 ||
            Math.abs(a.querySelector('.value').getBoundingClientRect().bottom-b.querySelector('.value').getBoundingClientRect().bottom)<=2));
        }"""), f'Unaligned summary amounts at {width}px'
        if width >= 1400:
            assert page.locator('.top nav').evaluate("""e=>{const r=e.getBoundingClientRect(), a=[...e.querySelectorAll(':scope > a')].map(n=>n.getBoundingClientRect());return a.length===11&&a.every((x,i)=>x.width>0&&x.height>0&&x.left>=r.left-1&&x.right<=r.right+1&&a.every((y,j)=>i===j||x.right<=y.left+1||x.left>=y.right-1||x.bottom<=y.top+1||x.top>=y.bottom-1))}""")
            assert page.locator('.home-search-primary #mp-search').is_visible()
            assert page.locator('.featured-home .featured-evidence').count() >= 2
            assert page.locator('#mp-search').evaluate('e => e.getBoundingClientRect().top < innerHeight')
        page.get_by_role('button',name='Cookie settings').click()
        # A real click on the banner, not force=True or a synthetic JS click.
        page.get_by_role('button',name='Necessary only').click()
        assert page.locator('#analytics-banner').count()==0
        assert len(analytics_requests())==count_after_withdrawal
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
    page.goto(BASE+'government.html?v=2.2.4')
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
    ticket=page.locator('#dcmsJuly-3')
    trip=page.locator('#dcmsQ2-1')
    assert '£950.00' in ticket.locator('.minister-amount').inner_text()
    assert 'Declared value of benefit received' in ticket.inner_text()
    ticket.locator('.record-extra > summary').click()
    assert 'Provided by' in ticket.inner_text() and 'FIFA' in ticket.inner_text()
    assert ticket.locator('.funding-facts > div').count()==2
    assert 'Government paid for this item?' not in ticket.inner_text()
    assert 'Minister paid and was reimbursed?' not in ticket.inner_text()
    assert 'Not established by this declaration' not in ticket.inner_text()
    assert 'Approx. £9,919' in trip.inner_text()
    assert 'Reported public travel cost' in trip.inner_text()
    assert 'Public spending · government travel' in trip.inner_text()
    assert 'Reported by' in trip.inner_text()
    trip.locator('.record-extra > summary').click()
    assert 'Public spending reported by' in trip.inner_text()
    assert trip.locator('.funding-facts > div').count()==2
    assert 'Payment method not specified' not in trip.inner_text()
    assert 'Departure: not stated' in trip.inner_text()
    assert trip.locator('.route-assumption').count()==0
    assert 'Destination: Atlanta, USA' in trip.inner_text()
    assert 'excluded' not in ticket.locator('.minister-amount').inner_text()
    assert page.locator('#minister-results .share-messenger').count()==2
    # Type filters preserve the event, hide non-matching disclosures and keep totals separate.
    page.locator('[data-quick="travel"]').click()
    assert page.locator('[data-quick="travel"]').get_attribute('aria-pressed')=='true'
    assert page.locator('#minister-results .minister-record').count()==1
    assert trip.count()==1 and ticket.count()==0
    assert 'type=travel' in page.url and 'event=world-cup-atlanta' in page.url
    assert page.locator('#minister-stats .stat').count()==1
    assert 'Value of benefits received' not in page.locator('#minister-breakdown').inner_text()
    page.locator('[data-quick="hospitality"]').click()
    assert page.locator('[data-quick="hospitality"]').get_attribute('aria-pressed')=='true'
    assert page.locator('#minister-results .minister-record').count()==1
    assert ticket.count()==1 and trip.count()==0
    assert 'type=hospitality' in page.url and 'event=world-cup-atlanta' in page.url
    assert page.locator('#minister-stats .stat').count()==1
    assert '£950.00' in page.locator('#minister-stats').inner_text()
    assert 'Public travel costs' not in page.locator('#minister-breakdown').inner_text()
    page.reload()
    ticket.wait_for()
    assert page.locator('[data-quick="hospitality"]').get_attribute('aria-pressed')=='true'
    page.locator('[data-quick="all"]').click()
    assert page.locator('#minister-results .minister-record').count()==2
    page.select_option('#minister-sort','hospitality-first')
    assert page.locator('#minister-results .minister-record').first.get_attribute('id')=='dcmsJuly-3'
    page.select_option('#minister-sort','public-first')
    assert page.locator('#minister-results .minister-record').first.get_attribute('id')=='dcmsQ2-1'
    page.select_option('#minister-sort','recent')
    page.locator('[data-quick="linked"]').click()
    assert page.locator('[data-quick="linked"]').get_attribute('aria-pressed')=='true'
    assert page.locator('[data-quick="all"]').get_attribute('aria-pressed')=='true'
    assert page.locator('#minister-results .minister-record').count()==2
    page.locator('[data-quick="linked"]').click()
    # Source remains visible in the compact record; share controls have a separate footer.
    for width in [320,390,768,1440]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.locator('.minister-quick').evaluate('''e=>[...e.querySelectorAll('button')].every(b=>{
          const r=b.getBoundingClientRect(), p=e.getBoundingClientRect();
          return r.height>=44 && r.left>=p.left-1 && r.right<=p.right+1;
        })'''), f'Ministerial filters overflow at {width}px'
        assert ticket.locator('.record-source-brief a').count()==1
        assert ticket.locator('.record-source-brief a').is_visible()
        assert ticket.locator('.record-extra').get_attribute('open') is None
        assert ticket.locator('.minister-record-footer .share-bar-compact .share-control').count()==7
        assert ticket.evaluate('''e=>{
          const pairs=[...e.querySelectorAll('.funding-facts > div')];
          const aligned=pairs.every(p=>Math.abs(p.querySelector('dt').getBoundingClientRect().left-p.querySelector('dd').getBoundingClientRect().left)<1&&getComputedStyle(p.querySelector('dd')).textAlign==='left');
          const controls=[...e.querySelectorAll('.share-control')];
          const footer=e.querySelector('.minister-record-footer').getBoundingClientRect();
          return aligned&&controls.every(c=>{
            const r=c.getBoundingClientRect();
            return r.width>=44&&r.height>=44&&r.left>=footer.left-1&&r.right<=footer.right+1&&parseFloat(getComputedStyle(c,'::before').width)<=30&&getComputedStyle(c.querySelector('.share-label')).display==='none';
          });
        }'''), f'Disclosure alignment or compact touch layout at {width}px'
    page.set_viewport_size({'width':390,'height':844})
    # Desktop uses the smaller actual controls as well as a smaller visual face.
    desktop=browser.new_page(viewport={'width':1440,'height':900})
    desktop.goto(BASE+'ministerial.html?event=world-cup-atlanta')
    desktop.locator('#dcmsJuly-3 .minister-record-footer').wait_for()
    assert desktop.locator('#dcmsJuly-3 .minister-record-footer').evaluate('''e=>{
      const controls=[...e.querySelectorAll('.share-control')];
      const source=e.closest('article').querySelector('.record-source-brief').getBoundingClientRect();
      const share=e.querySelector('.share-bar-compact').getBoundingClientRect();
      return controls.length===7&&source.bottom<=share.top+1&&controls.every(c=>c.getBoundingClientRect().width<=32&&c.getBoundingClientRect().height<=32&&parseFloat(getComputedStyle(c,'::before').width)<=30);
    }''')
    desktop.close()
    page.goto(BASE+'connections.html')
    page.locator('#world-cup-atlanta').wait_for()
    page.locator('#political-funding').wait_for()
    trail=page.locator('#world-cup-atlanta')
    assert trail.locator('[data-funding-kind=provider-benefit]').count()==1
    assert trail.locator('[data-funding-kind=public-travel]').count()==1
    assert 'FIFA' in trail.inner_text() and '£950.00' in trail.inner_text()
    assert 'Do not add the two amounts' in trail.inner_text()
    assert trail.locator('.share-bar-compact .share-control').count()==7
    assert 'Estimated value, not cash paid to the minister' not in trail.inner_text()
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
    page.goto(BASE+'mps.html?v=2.2.4&year=2025-26&mp=4082')
    page.locator('#profile[open] .reader-summary').wait_for(timeout=30000)
    assert 'Household bills and public payments' in page.locator('.reader-summary').inner_text()
    assert 'Staffing and office costs (annual)' not in page.locator('.reader-summary').inner_text()
    assert page.locator('.profile-minister').count()==1
    assert page.locator('#profile-content').evaluate("""e=>{
      const before=(a,b)=>Boolean(e.querySelector(a).compareDocumentPosition(e.querySelector(b))&Node.DOCUMENT_POSITION_FOLLOWING);
      return before('.profile-year-control','#profile-budgets') &&
        before('.profile-shortcuts','#profile-budgets') &&
        before('#profile-budgets','.profile-minister') &&
        before('#profile-budgets','#profile-household') &&
        before('#expense-overview','#profile-household');
    }"""), 'Annual totals / salary must precede the detailed sections'
    assert page.locator('#profile-budgets .stat').count()==4
    assert 'Basic MP salary' in page.locator('#profile-budgets').inner_text()
    assert page.locator('#profile-budgets').evaluate("""e=>{
      const parent=document.getElementById('profile-content').getBoundingClientRect();
      const r=e.getBoundingClientRect();
      return r.top>=parent.top && r.top<parent.bottom;
    }"""), 'Annual totals not visible at the top of the profile'

    # Synthetic register response exercises exact parent relationships and
    # nested donor values without depending on the date of the live register.
    def interest_row(id_, number, category, fields, money=None, parent=None, donors=None, locations=None):
        return {'id':id_, 'category':category, 'published':'2026-06-18', 'registered':'2026-06-18',
                'rectified':False, 'money':money or [], 'details':{'categoryNumber':number,'parentId':parent,
                'fields':fields,'donors':donors or [],'locations':locations or []}}
    register={'schema':2,'date':'2026-12-21','members':{'4082':[
        interest_row(101,'1','Employment and earnings',{'JobTitle':'Example advisory work','PayerName':'Example company'}),
        interest_row(102,'1.1','Employment and earnings - Ad hoc payments',{'PaymentReceived':True,'PaymentType':'Monetary'},[{'label':'Declared value','pence':135000,'currency':'GBP'}],parent=101),
        interest_row(103,'4','Visits outside the UK',{'Purpose':'Example visit'},donors=[{'fields':{'Name':'Example trip sponsor','PaymentType':'In kind','PaymentDescription':'Rail fare and hotel'},'money':[{'label':'Declared value','pence':40000,'currency':'GBP'}]}],locations=[{'Country':'France','Destination':'Paris'}])
    ]}}
    page.route('**/transparency/interests.json?*',lambda route:route.fulfill(json=register))
    page.locator('#profile-records [data-record="interests"]').click()
    page.locator('.interest-card').first.wait_for()
    assert page.locator('.interest-card').count()==3
    assert page.locator('.interest-card').filter(has_text='£1,350.00').get_by_text('Example company',exact=True).count()==1
    page.locator('#interest-filter').select_option('visit')
    assert page.locator('.interest-card').count()==1
    assert '£400.00' in page.locator('.interest-card').inner_text()
    assert 'Example trip sponsor' in page.locator('.interest-card').inner_text()
    assert 'Paris, France' in page.locator('.interest-card').inner_text()
    assert 'No usable monetary' not in page.locator('.interest-card').inner_text()
    for width in [320,390,768,1440]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.locator('.interest-card').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#profile-content').evaluate('(e)=>e.scrollTop=0')

    share=page.locator('#profile-share .share-bar-compact')
    assert share.locator('.share-control').count()==7
    assert page.locator('#profile .dialog-head .share-bar').count()==1
    # Individual claim rows now intentionally have their own source-sharing controls.
    assert page.locator('#profile-content .share-bar').count()==page.locator('#claim-body .share-bar').count()
    assert '/share/mp/2025-26-4082.html' in share.locator('[data-copy-share]').get_attribute('data-copy-share') or 'year=2025-26&mp=4082' in share.locator('[data-copy-share]').get_attribute('data-copy-share')
    # At phone, tablet and desktop sizes, all six controls and the close button
    # remain inside the fixed header, without obscuring one another.
    for width in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':width,'height':844})
        assert page.locator('#profile .dialog-head').evaluate('''e=>{
          const r=e.getBoundingClientRect();
          const elements=[...e.querySelectorAll('.share-control'),e.querySelector('.close')];
          const boxes=elements.map(b=>b.getBoundingClientRect());
          const fits=boxes.every(b=>b.width>0&&b.height>=36&&b.left>=r.left&&b.right<=r.right+1&&b.top>=r.top&&b.bottom<=r.bottom+1);
          const title=e.querySelector('.profile-heading').getBoundingClientRect();
          const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
          const compact=elements.slice(0,-1).every(e=>parseFloat(getComputedStyle(e,'::before').width)<=30&&getComputedStyle(e.querySelector('.share-label')).display==='none');
          return fits&&compact&&boxes.every((a,i)=>!overlaps(a,title)&&boxes.every((b,j)=>i===j||!overlaps(a,b)));
        }'''), f'Share controls overlap or escape the header at {width}px'
    page.set_viewport_size({'width':390,'height':844})
    header_before=share.bounding_box()
    page.locator('#profile[open] #profile-claims').wait_for()
    page.locator('#profile-content .profile-shortcuts a[href="#profile-claims"]').click()
    assert page.locator('#profile-content').evaluate('(e)=>e.scrollTop')>0
    assert share.is_visible()
    assert abs(share.bounding_box()['y']-header_before['y'])<2
    share.get_by_role('button',name='Copy link').click()
    page.wait_for_function("() => document.querySelector('#profile-share .share-feedback').textContent.length > 0")
    assert page.locator('html').evaluate("(e)=>e.classList.contains('profile-open')")
    page.locator('#close-profile').click()
    page.locator('#profile[open]').wait_for(state='hidden')
    page.wait_for_function("() => !document.documentElement.classList.contains('profile-open')")
    assert not page.locator('html').evaluate("(e)=>e.classList.contains('profile-open')")
    assert not errors,errors
    print('Browser smoke: consent, responsive layout, postcode search, theme, Treasury, linked records, donors and MP profile passed.')
    browser.close()
