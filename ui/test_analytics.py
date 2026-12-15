"""Exercise the production URL with a local tracker stub. No requests leave the test."""
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

origin = 'https://bank.korsos.com'
page_url = origin + '/?private=secret#hidden'
tracker = origin + '/_vercel/insights/script.js'
headers = json.loads(Path('vercel.json').read_text())['headers'][0]['headers']
stub = """
let clean = event => event;
window.va = (type, payload) => {
  if (type === 'beforeSend') clean = payload;
  else fetch('/_vercel/insights/' + type, {
    method: 'POST', body: JSON.stringify(clean({url:location.href, ...payload}))
  });
};
for (const args of window.vaq || []) window.va(...args);
window.va('view', {});
"""


def milestone(name, players=4):
    return ('event', {'url': origin + '/', 'name': name, 'data': {'players': players}})


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page()
    page.set_default_timeout(5000)
    errors, hits, scripts = [], [], []
    block_script = False
    page.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        req = route.request
        if req.resource_type == 'document':
            route.fulfill(path='public/index.html', content_type='text/html',
                          headers={h['key']: h['value'] for h in headers})
        elif (urlsplit(req.url).hostname in ('bank.korsos.com', 'localhost')
              and urlsplit(req.url).path in ('/favicon.svg', '/favicon.ico', '/site.webmanifest')):
            route.fulfill(path='public' + urlsplit(req.url).path)
        elif req.url == tracker:
            scripts.append(req.url)
            if block_script:
                route.abort()
            else:
                route.fulfill(content_type='application/javascript', body=stub)
        elif req.url in [origin + '/_vercel/insights/' + k for k in ('view', 'event')]:
            hits.append((req.url.split('/')[-1], json.loads(req.post_data)))
            route.fulfill(status=204)
        else:
            errors.append(req.url)
            route.abort()

    def roll():
        page.keyboard.press('1')
        page.keyboard.press('6')
        page.keyboard.press('Enter')

    page.route('**/*', serve)
    page.goto(page_url, wait_until='networkidle')
    view = ('view', {'url': origin + '/'})
    assert hits == [view] and scripts == [tracker]
    page.click('#new')
    page.fill('#name1', 'Private Player')
    page.click('#body .primary')
    assert hits == [view]
    for _ in range(3):
        roll()
    page.click('#undo')
    roll()
    page.reload(wait_until='networkidle')
    assert hits == [view, milestone('Game Started'), milestone('Recommendation Shown'), view]
    page.click('#edit')
    page.fill('#er', '15')
    page.fill('#score1', '9842')
    page.click('#body .primary')
    roll()
    page.click('#undo')
    roll()
    page.click('#new')
    page.select_option('#count', '2')
    page.click('#body .primary')
    roll()
    page.wait_for_load_state('networkidle')
    assert hits[4:] == [milestone('Game Completed'), milestone('Game Started', 2)], hits
    assert len(scripts) == 2

    hits.clear()
    scripts.clear()
    block_script = True
    page.reload()
    roll()
    assert page.inner_text('#pot') == '140' and scripts == [tracker]
    scripts.clear()
    page.goto('http://localhost/')
    roll()
    assert not scripts and not hits
    for signal, value in [('globalPrivacyControl', 'true'), ('doNotTrack', '"1"')]:
        page.close()
        page = browser.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', serve)
        page.add_init_script(f"Object.defineProperty(navigator, '{signal}', {{value:{value}}})")
        page.goto(page_url)
        roll()
        assert not scripts and not hits and page.inner_text('#pot') == '70'
    assert not errors, errors
    browser.close()
    print('Analytics payloads, opt-outs, blocked script, reload and undo passed.')
