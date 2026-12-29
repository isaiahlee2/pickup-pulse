"""Map, list, areas, posting, every screen, no-location, no-map, small phone and laptop. Build first: cd app && npm run build:web"""
import mock; from mock import *
O=shots('map')
serve(); B='http://127.0.0.1:8099'; RED=dict(latitude=47.6740,longitude=-122.1215); allerr=[]
def go(pg):
    pg.goto(B+'/'); pg.wait_for_timeout(900); pg.get_by_label('Your name').fill('Isaiah'); pg.get_by_role('checkbox').click(); pg.get_by_role('button',name='Let’s play').click(); pg.wait_for_timeout(2500)
rows=lambda pg:[x.get_attribute('aria-label') for x in pg.get_by_role('button',name=re.compile(r'^[^,]+\. .*')).all()]
feed=lambda:[(round(c[2]['p_lat'],2),c[2]['p_sport']) for c in state['calls'] if 'get_feed' in c[1]][-1]
with sync_playwright() as p:
    b,pg,errs=launch(p,geolocation=RED); shot=lambda n:pg.screenshot(path=f'{O}/{n}.png')
    pg.goto(B+'/'); pg.wait_for_timeout(1200); shot('00-signin'); go(pg); shot('01-redmond'); print('REDMOND feed',feed()); print(*rows(pg)[:6],sep='\n  ')
    pg.get_by_role('button',name=re.compile('^Grass Lawn Park\\.')).click(); pg.wait_for_timeout(800); shot('02-open-game'); print('pin pressed',pg.get_by_role('button',name=re.compile('^Grass Lawn Park, Basketball')).get_attribute('aria-pressed'))
    pg.get_by_role('button',name='I’m in').click(); pg.wait_for_timeout(300); shot('03-eta'); pg.get_by_role('button',name='~5 min').click(); pg.wait_for_timeout(700); shot('04-joined')
    pg.get_by_role('button',name='Close, back to the list').click(); pg.wait_for_timeout(500)
    pg.get_by_role('button',name='My location').click(); pg.wait_for_timeout(1200); pg.get_by_role('button',name=re.compile('^Marymoor Park, no games')).click(); pg.wait_for_timeout(800); shot('05-court'); pg.get_by_role('button',name='Close, back to the list').click(); pg.wait_for_timeout(400)
    pg.get_by_role('button',name='Soccer',exact=True).click(); pg.wait_for_timeout(700); shot('06-soccer'); pg.get_by_role('button',name='Other',exact=True).click(); pg.wait_for_timeout(600); shot('07-other'); pg.get_by_role('button',name='All',exact=True).click(); pg.wait_for_timeout(500)
    pg.get_by_role('button',name='Show more of the list').click(); pg.wait_for_timeout(600); shot('08-full'); pg.get_by_role('button',name='Show more of the map').click(); pg.wait_for_timeout(500)
    # drag down to mostly-map
    y=pg.get_by_role('button',name='Show more of the list').bounding_box()['y']+10; pg.mouse.move(195,y); pg.mouse.down(); [pg.mouse.move(195,y+k*30) for k in range(1,11)]; pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(600); shot('09-peek')
    pg.get_by_role('button',name='Show more of the list').click(); pg.wait_for_timeout(500)
    pg.get_by_role('button',name=re.compile('^Area: Eastside')).click(); pg.wait_for_timeout(300); shot('10-menu'); pg.get_by_role('button',name='Show Corvallis').click(); pg.wait_for_timeout(1200); shot('11-corvallis'); print('CORVALLIS feed',feed()); print(*rows(pg)[:3],sep='\n  ')
    pg.get_by_role('button',name='Start a game').click(); pg.wait_for_timeout(900); shot('12-post-corv'); print('post here:',pg.get_by_text('Courts in Corvallis').count()); pg.get_by_role('button',name='Close').click(); pg.wait_for_timeout(700); print('closed to',pg.url)
    pg.get_by_role('button',name='My location').click(); pg.wait_for_timeout(1500); shot('13-back-near-me'); print('NEAR ME feed',feed())
    pg.get_by_role('button',name='Start a game').click(); pg.wait_for_timeout(900); shot('14-post'); print('courts',[x.get_attribute('aria-label') for x in pg.get_by_role('radio').all()][:4])
    for n,u in [('20-game','/game/e-g1'),('21-court','/court/e1'),('22-inbox','/inbox'),('23-crew','/crew'),('24-me','/me'),('25-chat','/chat/u3'),('26-profile','/profile/u3'),('27-report','/report?userId=u3'),('28-invite','/invite?gameId=g1'),('29-checkin','/check-in?gameId=g1'),('30-404','/nope/nope'),('31-court-far','/court/c1')]:
        pg.goto(B+u); pg.wait_for_timeout(1300); shot(n)
        if pg.evaluate('document.documentElement.scrollWidth')>390: print('OVERFLOW',u)
    allerr+=errs; b.close()
    for n,kw in [('40-osu',dict()),('41-denied',dict(permissions=[])),('42-portland',dict(geolocation=dict(latitude=45.52,longitude=-122.68))),('43-small',dict(geolocation=RED,viewport=dict(width=320,height=568))),('44-desk',dict(geolocation=RED,viewport=dict(width=1280,height=800),device_scale_factor=1,is_mobile=False,has_touch=False))]:
        b,pg,errs=launch(p,**kw); go(pg); pg.screenshot(path=f'{O}/{n}.png'); print(n,feed(),[h.inner_text() for h in pg.get_by_role('heading').all()])
        if n=='41-denied':
            pg.get_by_role('button',name=re.compile('^Eastside:')).click(); pg.wait_for_timeout(1200); pg.screenshot(path=f'{O}/41b-denied-east.png'); pg.reload(); pg.wait_for_timeout(2500); print('remembered',pg.get_by_role('button',name=re.compile('^Area:')).get_attribute('aria-label')); pg.get_by_role('button',name='My location').click(); pg.wait_for_timeout(700); pg.screenshot(path=f'{O}/41c-off.png')
        if n=='44-desk': pg.get_by_role('button',name=re.compile('^Grass Lawn Park\\.')).click(); pg.wait_for_timeout(700); pg.screenshot(path=f'{O}/44b-desk.png')
        allerr+=errs; b.close()
    state['games']=[game('g9','Basketball','e1','check',T(minutes=-125),0,3,8,creator=ME,name='Isaiah')]; b,pg,errs=launch(p,geolocation=RED); go(pg); pg.screenshot(path=f'{O}/50-still.png'); pg.get_by_role('radio',name='Running it back').click(); pg.get_by_role('button',name='+60 min').click(); pg.wait_for_timeout(500); print('extended',[c[2] for c in state['calls'] if 'respond_still' in c[1]])
    state['games']=[]; pg.reload(); pg.wait_for_timeout(2000); pg.screenshot(path=f'{O}/51-quiet.png'); allerr+=errs; b.close()
    b2=p.chromium.launch(executable_path=CHROME,args=['--disable-gpu','--disable-3d-apis','--disable-webgl']); c=b2.new_context(viewport=dict(width=390,height=844),geolocation=RED,permissions=['geolocation'],device_scale_factor=2); c.route('**/*.supabase.co/**',handler); pg=c.new_page(); go(pg); pg.screenshot(path=O+'/52-nowebgl.png'); b2.close()
print('ERRS',[e for e in dict.fromkeys(allerr) if 'openfreemap' not in e and 'WebSocket' not in e and 'ERR_FAILED' not in e])
import glob; from PIL import Image
f=[x for x in sorted(glob.glob(O+'/*.png')) if 'desk' not in x]
for k in range(0,len(f),8):
    ims=[Image.open(x).convert('RGB').resize((390,844) if 'small' not in x else (320,568)) for x in f[k:k+8]]; s=Image.new('RGB',(400*4,854*2),'#888'); [s.paste(im,((i%4)*400,(i//4)*854)) for i,im in enumerate(ims)]; s.save(f'{O}/_sheet{k//8}.jpg',quality=86)
