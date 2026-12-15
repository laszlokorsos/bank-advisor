from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(7000)
    page.route('http://127.0.0.1:8069/',lambda route:route.fulfill(path='public/index.html',content_type='text/html'))
    page.goto('http://127.0.0.1:8069/')
    assert page.content().find('Players at the table')>=0
    def click(name):page.locator('#'+name).click()
    def count(n):
        assert page.locator('.seat').count()==n
        assert page.locator('#people').inner_text()==str(n)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    for n in range(2,13):
        click('edit')
        page.locator('#count').select_option(str(n))
        assert page.locator('.roster:visible').count()==n
        assert page.locator('#adaptive').is_visible()==(n==4)
        if n==12:
            page.set_viewport_size({'width':320,'height':568})
            # The editor can scroll, but Save and validation should stay in view.
            def visible_in_editor(selector):
                return page.locator(selector).evaluate('''element=>{
                    const r=element.getBoundingClientRect();
                    const atPoint=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                    return r.top>=0 && r.bottom<=innerHeight && element.contains(atPoint);
                }''')
            assert visible_in_editor('#body .primary')
            page.locator('#name1').fill('You')
            page.locator('#body .primary').click()
            assert visible_in_editor('#err') and 'different name' in page.inner_text('#err')
            page.locator('#name1').fill('AlexandriaMorgan')
            page.locator('#name11').fill('Chris')
            assert visible_in_editor('#body .primary')
            page.screenshot(path='/tmp/edit12.png')
        page.locator('#body .primary').click()
        count(n)
        assert page.locator('#advice').inner_text() in ('Roll','Bank')
        if n==12:
            page.reload()
            count(n)
            page.screenshot(path='/tmp/bank12.png',full_page=True)
            page.set_viewport_size({'width':1250,'height':940})
            page.screenshot(path='/tmp/bank12wide.png',full_page=True)
            page.set_viewport_size({'width':390,'height':844})
        click('undo')
        count(4)
    click('new')
    page.locator('#count').select_option('12')
    click('less');click('more')
    page.locator('#body .primary').click()
    count(12)
    for v in ['34','22','64']:
        for k in v:page.keyboard.press(k)
        page.keyboard.press('Enter')
    assert page.locator('#pot').inner_text()=='84'
    for i in range(12):page.locator('#seats button').first.click()
    assert page.locator('#advice').inner_text()=='All banked'
    click('advance')
    assert page.locator('#seats .score').all_inner_texts()==['84']*12
    click('new')
    page.locator('#count').select_option('2')
    page.locator('#body .primary').click()
    count(2)
    page.reload()
    count(2)
    assert page.locator('#seats .score').all_inner_texts()==['0','0']
    assert not errors,errors
    print('2–12 setup, scorekeeping, changing size, reload, undo and banking checks passed')
    browser.close()
