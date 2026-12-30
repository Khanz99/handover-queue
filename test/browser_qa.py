"""Optional end-to-end UI check with deterministic synthetic fixtures.
pip install playwright; python -m playwright install chromium
Start node test/ui-server.js in one terminal; run this script in another."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
samples=json.loads((Path(__file__).parent.parent/'samples/notes.json').read_text())
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1250,'height':940})
    page.goto('http://127.0.0.1:3011')
    for i,s in enumerate(samples):
        page.locator('#project').fill(['Web','Home lab','Studies'][i])
        page.locator('#note').fill(s['note'])
        page.locator('#extract').click()
        page.locator('#review').wait_for(state='visible')
        assert page.locator('.draft').count()==len(s['expected'])
        if i==0:
            page.locator('.draft').first.locator('.priority').select_option('1')
            page.screenshot(path='/tmp/handover-review.png',full_page=True)
        page.locator('#save').click()
        page.locator('#review').wait_for(state='hidden')
    assert page.locator('#openCount').inner_text()=='4'
    page.locator('.task').first.get_by_text('Mark done').click()
    assert page.locator('#doneCount').inner_text()=='1'
    page.reload()
    assert page.locator('#openCount').inner_text()=='3'
    assert page.locator('#doneCount').inner_text()=='1'
    page.get_by_role('button',name='Unscheduled',exact=True).click()
    assert page.locator('.task').count()==2
    page.get_by_role('button',name='Done',exact=True).click()
    assert page.locator('.task').count()==1
    page.get_by_role('button',name='Open',exact=True).click()
    page.locator('.task').first.get_by_role('button',name='Edit').click()
    page.locator('.task .title').fill('Reviewed: follow-up task')
    page.get_by_role('button',name='Save changes').click()
    assert page.get_by_text('Reviewed: follow-up task',exact=True).count()==1
    page.screenshot(path='/tmp/handover-queue.png',full_page=True)
    page.set_viewport_size({'width':390,'height':844})
    page.reload()
    assert page.evaluate('document.documentElement.scrollWidth === window.innerWidth')
    page.screenshot(path='/tmp/handover-mobile.png',full_page=True)
    browser.close()
print('PASS: 3 note sessions, 4 tasks persisted, completion, reload, filters, edit, no narrow-screen horizontal overflow.')
