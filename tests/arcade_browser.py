"""Play the arcade through its public controls against a built guest site."""
import json
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

url = os.getenv('QUEST_URL')
if not url:
    host = ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory='dist'))
    Thread(target=host.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{host.server_port}'

levels = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
import {grid,race,rotate,stages} from './src/arcade/rules.ts'
console.log(JSON.stringify(Array.from({length:stages},(_,i)=>{
 const {cells,solution}=grid(i+1), moves=[]
 cells.forEach((x,j)=>{while(x!==solution[j]){moves.push(j);x=rotate(x)}})
 return {moves,lanes:race(i+1).rows.map(r=>r.lane)}
})))
"""]))

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors = []
    page = browser.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text[:200]) if msg.type=='error' else None)
    if not os.getenv('QUEST_URL'):
        page.route('**/api/state',lambda r:r.fulfill(json={'deviceOnly':True}))
    page.set_default_timeout(10000)
    page.goto(url,wait_until='domcontentloaded')
    def click(text):
        page.get_by_text(text,exact=True).first.click()
    def fit():
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('rq:solo:1'))")
    def hub():
        page.locator('.ac-stage .between button').first.click()
    def win():
        page.locator('.ac-result strong').wait_for()
        assert page.locator('.ac-result strong').text_content()=='1000 pts'
        assert not errors,errors
        fit()
    click('Play arcade')
    fit()
    click('Play Grid Rescue')
    page.get_by_role('button',name='Choose level').click()
    assert page.locator('.ac-levels button:disabled').count()==11
    page.locator('.ac-levels button').first.tap()
    click('Hint (−100 pts)')
    click('Reset grid')
    for index,level in enumerate(levels):
        if index:
            click('Next level')
        for tile in level['moves']:
            page.locator('.ac-grid button').nth(tile).evaluate('el=>el.click()')
        win()
    assert 'Grid engineer' in saved()['badges']
    assert saved()['p']['xp']==720
    click('Replay')
    for tile in levels[-1]['moves']:
        page.locator('.ac-grid button').nth(tile).evaluate('el=>el.click()')
    win()
    assert saved()['p']['xp']==720
    print('12 grids, badge, replay and XP passed',flush=True)
    page.reload(wait_until='domcontentloaded')
    assert page.url.endswith('#arcade')
    assert '12,000' in page.locator('.ac-total').inner_text()
    click('Play Solar Sprint')
    click('Start race')
    page.keyboard.press('Escape')
    click('Resume')
    lane=1
    for i,target in enumerate(levels[0]['lanes']):
        if target!=lane:
            page.keyboard.press('ArrowLeft' if target<lane else 'ArrowRight')
        lane=target
        if i<9:
            page.wait_for_function('(i)=>document.querySelector(".ac-hud span:last-child")?.textContent===i+"/10"',arg=i+1)
    win()
    hub()
    page.set_viewport_size({'width':1366,'height':820})
    fit()
    click('Play Beat Vault')
    page.get_by_role('button',name='Mute').click()
    for r in range(3):
        page.evaluate("""() => {
          window.pattern = [];
          const status = document.querySelector('.ac-call');
          const watcher = new MutationObserver(() => {
            if(status.textContent.startsWith('Pad ')) window.pattern.push(status.textContent.slice(-1));
            if(status.textContent.startsWith('Your turn')) watcher.disconnect();
          });
          watcher.observe(status,{childList:true,subtree:true,characterData:true});
        }""")
        click('Next lock' if r else 'Play pattern')
        page.get_by_text('Your turn',exact=False).first.wait_for()
        pattern=page.evaluate('window.pattern')
        assert len(pattern)==3+r,pattern
        for k in pattern:
            page.keyboard.press(k)
    win()
    assert saved()['p']['xp']==840
    assert len(saved()['arcade'])==14
    print('Race, pause, three memory locks, persistence and responsive layout passed')
    browser.close()
