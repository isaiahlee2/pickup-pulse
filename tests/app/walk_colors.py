"""Map screen colors, including the strip behind the phone clock. Build first: cd app && npm run build:web"""
import mock; from mock import *
O=shots('colors'); serve(); B='http://127.0.0.1:8099'; q="[document.querySelector('meta[name=theme-color]').content,getComputedStyle(document.body).backgroundColor]"
with sync_playwright() as p:
    for n,kw in [('phone',dict(viewport=dict(width=393,height=852))),('off',dict(permissions=[])),('desk',dict(viewport=dict(width=1280,height=800),device_scale_factor=1,is_mobile=False,has_touch=False))]:
        b,pg,errs=launch(p,geolocation=dict(latitude=47.6740,longitude=-122.1215),**{k:v for k,v in kw.items()})
        pg.goto(B+'/'); pg.wait_for_timeout(900); print(n,'sign-in',pg.evaluate(q)); pg.get_by_label('Your name').fill('Isaiah'); pg.get_by_role('checkbox').click(); pg.get_by_role('button',name='Let’s play').click(); pg.wait_for_timeout(2800); pg.screenshot(path=f'{O}/{n}.png'); print('map',pg.evaluate(q),'title left:',pg.get_by_text('pickup pulse').count())
        if n=='phone':
            pg.get_by_role('tab',name='Me',exact=True).click(); pg.wait_for_timeout(700); print('me',pg.evaluate(q)); pg.screenshot(path=O+'/me.png'); pg.get_by_role('tab',name='Games',exact=True).click(); pg.wait_for_timeout(600); print('back',pg.evaluate(q)); pg.get_by_role('button',name=re.compile('^Area:')).click(); pg.wait_for_timeout(300); pg.screenshot(path=O+'/menu.png')
        b.close()
