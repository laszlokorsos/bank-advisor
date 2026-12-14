from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page.set_default_timeout(7000)
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.route('http://127.0.0.1:8069/',lambda route:route.fulfill(path='public/index.html',content_type='text/html'))
    page.goto('http://127.0.0.1:8069/')
    el=page.locator
    text=lambda key:el('#'+key).inner_text()
    click=lambda selector:el(selector).click()
    def log(x,y):
        click(f'#die1 button:nth-child({x})')
        click(f'#die2 button:nth-child({y})')
        click('#log')
    def bank(name):click('[aria-label="Bank for '+name+'"]')
    assert text('round')=='1' and text('pot')=='0'
    click('#edit')
    assert el('#adapt').is_checked()
    el('#adapt').uncheck()
    click('#body .primary')
    page.reload()
    assert not page.evaluate('current().adapt')
    click('#undo')
    log(3,4);log(2,2);log(1,3)
    bank('Player 2');bank('Player 3')
    click('#info')
    assert 'Early banking detected' in text('body')
    click('#close')
    log(4,3)
    click('#advance')
    assert page.evaluate('current().history')==[[0],[78],[78],[0]]
    page.reload()
    assert page.evaluate('current().traces')==[[[78,1,0]],[[0,0,78]],[[0,0,78]],[[78,1,0]]]
    click('#undo')
    assert page.evaluate('current().history??null') is None
    click('#new')
    el('#name1').fill('Lucy')
    click('#body .primary')
    assert text('round')=='1' and text('pot')=='0' and 'Lucy' in text('seats')
    assert el('#seats button').first.is_disabled()
    log(1,6);assert text('pot')=='70'
    log(4,4);assert text('pot')=='78'
    log(2,2);assert text('pot')=='82' and el('#seats button').first.is_enabled()
    page.keyboard.press('1');page.keyboard.press('3');page.keyboard.press('Enter')
    assert text('pot')=='86',text('pot')
    for name in ['Lucy','Player 4','Player 3','You']:bank(name)
    assert text('advice')=='All banked' and text('seats').count('86')==4
    click('#full');assert 'Opening seven' in text('body');click('#close')
    click('#advance')
    assert page.evaluate('current().history')==[[86]]*4
    page.reload()
    assert page.evaluate('current().history')==[[86]]*4
    log(1,2);log(2,3);log(2,5)
    click('#info')
    assert '1 of 1' in text('body') and '86' in text('body')
    click('#close')
    click('#edit')
    el('#score2').fill('90')
    el('#name1').fill('Lea')
    click('#body .primary')
    assert page.evaluate('current().history')==[[86],[],[86],[86]]
    click('#undo')
    assert page.evaluate('current().history')==[[86]]*4
    click('#edit')
    el('#er').fill('15');el('#ep').fill('165');el('#en').fill('7')
    for i,s in enumerate([500,671,300,450]):
        el('#score'+str(i)).fill(str(s))
        if i:el('#out'+str(i)).check()
    click('#body .primary')
    assert text('advice')=='Roll'
    click('#edit')
    el('#ep').fill('171')
    click('#body .primary')
    assert text('advice')=='Roll' and 'Five out of six' in text('reason')
    click('#undo')
    log(5,6)
    assert text('advice')=='Bank'
    bank('You')
    assert text('advice')=='Game over' and '676' in text('reason')
    page.screenshot(path='/tmp/finish.png',full_page=True)
    click('#undo');assert text('advice')=='Bank'
    click('#new');click('#body .primary')
    page.set_viewport_size({'width':1280,'height':900})
    for r in range(1,16):
        assert int(text('round'))==r
        for keys in ['11','34','24','61']:
            page.keyboard.press(keys[0]);page.keyboard.press(keys[1]);page.keyboard.press('Enter')
        assert text('pot')=='0'
        if r<15:click('#advance')
    assert text('advice')=='Game over' and 'tie' in text('reason')
    print('Completed all 15 rounds, scoring, details, banking, undo, reset, editing, keyboard, final win and tie checks.')
    assert not errors,errors
    browser.close()
