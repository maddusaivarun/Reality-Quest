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

levels = json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {rota,plan,bestPlan,market,trade,optimum,dossier} from './src/arcade/sim.ts'
const answers=[]
for(let s=1;s<=12;s++){
 const {crew,goal}=rota(s)
 let team=[],basket=[],days=[]
 for(let code=0;code<3**crew.length;code++){
 const picks=crew.map((_,i)=>Math.floor(code/3**i)%3),h=[0,0,0]
 picks.forEach((x,i)=>h[x]+=crew[i].hours)
 if(goal.every((x,i)=>h[i]>=x)){team=picks;break}
 }
 const best=bestPlan(s)
 for(let j=0;j<27;j++){
 const picks=[j%3,Math.floor(j/3)%3,Math.floor(j/9)]
 if(plan(s,picks,0,true).value===best)basket=picks
 }
 for(let d=0;d<3;d++){
 const m=market(s,d),top=optimum(s,d)
 for(let p=m.cost;p<=m.cost+35;p+=5)for(let n=1;n<=30;n++){
 if(trade(s,d,n,p).profit===top)days[d]=[n,p]
 }
 }
 answers.push({team,basket,days,flags:[...dossier(s).changed]})
}
console.log(JSON.stringify(answers))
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
    def tap(selector,i):
        page.locator(selector).nth(i).evaluate('el=>el.click()')
    def crew(solution):
        for i,job in enumerate(solution):
            tap('.f-team button',i)
            tap('.f-stations button',job)
        click('Open the gates')
    click('Start your journey')
    page.locator('[name=handle]').fill('TestPilot')
    click('Start solo journey')
    click('Mission 01 · The festival favor')
    page.locator('.choice').first.click()
    click('Play Festival Crew')
    crew(levels[0]['team'])
    win()
    click('Continue mission')
    page.locator('.choice').last.click()
    assert saved()['run']['log'][1]['label'].startswith('Use your crew')
    click('Save reflection')
    xp=saved()['p']['xp']
    page.locator('.burger').click()
    page.locator('nav').get_by_text('Arcade').click()
    for game,name in enumerate(['Festival Crew','72-Hour Wallet','Evidence Desk','Market Rush']):
        page.set_viewport_size({'width':[390,360,768,1366][game],'height':844})
        click(('Continue ' if game==0 else 'Play ')+name)
        for i,solution in enumerate(levels):
            if game==0 and i==0:
                continue
            if i>(1 if game==0 else 0):
                click('Next level')
            page.locator('.field').wait_for()
            fit()
            if game==0:
                crew(solution['team'])
            elif game==1:
                assert len(solution['basket'])==3
                for row,j in enumerate(solution['basket']):
                    tap('.f-shop button',row*3+j)
                click('Book travel')
                click('Deliver project')
            elif game==2:
                click('Inspect original record')
                for j in solution['flags']:
                    tap('.f-evidence button',j)
                page.locator('.field .primary').click()
            else:
                assert len(solution['days'])==3
                for n,p in solution['days']:
                    for j,value in enumerate([n,p]):
                        page.locator('.market input').nth(j).evaluate("""(el,v)=>{
                        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
                        el.dispatchEvent(new Event('input',{bubbles:true}))}""",value)
                    page.locator('.field .primary').click()
            win()
        print(name,'all 12 passed',flush=True)
        hub()
    page.reload(wait_until='domcontentloaded')
    page.locator('.ac-total').wait_for()
    assert saved()['p']['xp']==xp+47*60
    assert len(saved()['arcade'])==48
    assert not errors,errors
    print('Scores, mission return, earned option and refresh passed')
    browser.close()
