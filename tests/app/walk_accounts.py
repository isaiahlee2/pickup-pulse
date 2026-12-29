"""Email accounts, notifications, sign out, delete account, iPhone. Build first: cd app && npm run build:web"""
import mock; from mock import *
O=shots('accounts')
serve(); B='http://127.0.0.1:8099'; RED=dict(latitude=47.6740,longitude=-122.1215); allerr=[]
FAKE="""(()=>{const P=window.PushManager&&PushManager.prototype;if(!P)return;let sub=null;const mk=k=>({endpoint:'https://fcm.googleapis.com/fcm/send/test',options:{applicationServerKey:k.buffer??k},toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'P'.repeat(87),auth:'A'.repeat(22)}}},unsubscribe(){sub=null;sessionStorage.removeItem('fs');return Promise.resolve(true)}});
P.subscribe=function(o){sessionStorage.setItem('fs','1');sub=mk(o.applicationServerKey);return Promise.resolve(sub)};P.getSubscription=function(){return Promise.resolve(sub)}})()"""
IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
def go(pg):
    pg.goto(B+'/'); pg.wait_for_timeout(900); pg.get_by_label('Your name').fill('Isaiah'); pg.get_by_role('checkbox').click(); pg.get_by_role('button',name='Let’s play').click(); pg.wait_for_timeout(2500)
last=lambda k:[c for c in state['calls'] if k in c[1]][-1:]
btn=lambda pg,n:pg.get_by_role('button',name=n,exact=True)
with sync_playwright() as p:
    b,pg,errs=launch(p,geolocation=RED,permissions=['geolocation','notifications']); pg.add_init_script(FAKE); shot=lambda n:pg.screenshot(path=f'{O}/{n}.png')
    pg.goto(B+'/'); pg.wait_for_timeout(1000); shot('00-signin'); pg.get_by_role('link',name='privacy').click(); pg.wait_for_timeout(900); shot('01-privacy'); print('privacy signed out:',pg.url)
    pg.goto(B+'/terms'); pg.wait_for_timeout(900); shot('02-terms')
    go(pg); pg.get_by_role('tab',name='Me',exact=True).click(); pg.wait_for_timeout(900); shot('03-me')
    pg.get_by_role('button',name=re.compile('^Save your account')).click(); pg.wait_for_timeout(900); shot('04-account')
    pg.get_by_label('Email').fill('isaiah@osu.edu'); btn(pg,'Send me a code').click(); pg.wait_for_timeout(600); shot('05-code'); print('save sent',last('/auth/v1/user')[0][2])
    pg.get_by_label('Code from the email').fill('999999'); btn(pg,'Save my account').click(); pg.wait_for_timeout(500); shot('06-wrong'); print('wrong code:',pg.get_by_role('alert').first.inner_text())
    pg.get_by_label('Code from the email').fill('123 456'); btn(pg,'Save my account').click(); pg.wait_for_timeout(700); shot('07-saved'); print('verify',last('/verify')[0][2])
    btn(pg,'Sign out').click(); pg.wait_for_timeout(400); shot('08-signout'); btn(pg,'Cancel').click(); pg.wait_for_timeout(300)
    btn(pg,'Delete my account').click(); pg.wait_for_timeout(400); shot('09-delete'); btn(pg,'Keep my account').click(); pg.wait_for_timeout(300)
    pg.goto(B+'/alerts'); pg.wait_for_timeout(1800); shot('10-alerts-off'); btn(pg,'Turn on notifications').click(); pg.wait_for_timeout(1200); pg.screenshot(path=O+'/11-alerts-on.png'); print('saved device',last('save_push')[0][2]['p_endpoint'], pg.get_by_text('Notifications are on').count())
    pg.get_by_role('switch',name='Who’s in').click(); pg.wait_for_timeout(300); print('choices',last('/user_settings')[0]); btn(pg,'Use my location').click(); pg.wait_for_timeout(1500); print('area',last('/user_settings')[0][2]); btn(pg,'Closer').click(); pg.wait_for_timeout(200); print('radius',last('/user_settings')[0][2]); pg.get_by_role('switch',name=re.compile('Quiet')).click(); pg.wait_for_timeout(200); print('quiet',last('/user_settings')[0][2])
    pg.mouse.move(195,500); pg.mouse.wheel(0,500); pg.wait_for_timeout(400); shot('12-alerts-lower')
    # deliver a real push event to the service worker
    cdp=pg.context.new_cdp_session(pg); regs=[]; cdp.on('ServiceWorker.workerRegistrationUpdated',lambda e:regs.extend(e['registrations'])); cdp.send('ServiceWorker.enable'); pg.wait_for_timeout(500); rid=regs[-1]['registrationId']
    for d in ['{"title":"Basketball in 29 min","body":"Grass Lawn Park at 6:00 PM","url":"/game/e-g1","tag":"r1"}','{"title":"evil","body":"x","url":"//evil.example","tag":"r2"}','not json']: cdp.send('ServiceWorker.deliverPushMessage',dict(origin=B,registrationId=rid,data=d)); pg.wait_for_timeout(400)
    print('shown',pg.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(n=>n.map(x=>[x.title,x.body,x.data.url]))"))
    sw=pg.context.service_workers[0]; sw.evaluate("self.registration.getNotifications().then(n=>{const e=new NotificationEvent('notificationclick',{notification:n.find(x=>x.title.startsWith('Basketball'))});self.dispatchEvent(e)})"); pg.wait_for_timeout(1500); print('tapped →',pg.url)
    pg.goto(B+'/alerts'); pg.wait_for_timeout(1500)
    allerr+=errs; b.close()
    # join → offered once; waitlist; login; taken email; delete
    state['auth']={'email':None,'taken':'taken@osu.edu','known':'isaiah@osu.edu'}; b,pg,errs=launch(p,geolocation=RED,permissions=['geolocation','notifications']); pg.add_init_script(FAKE); go(pg)
    pg.get_by_role('button',name=re.compile('^Redmond Senior & Community Center\\.')).click(); pg.wait_for_timeout(700); pg.get_by_role('button',name=re.compile('I’m (down|in)')).first.click(); pg.wait_for_timeout(700); shot('13-offer'); btn(pg,'Set it up').click(); pg.wait_for_timeout(1200); print('offer →',pg.url)
    pg.goto(B+'/account'); pg.wait_for_timeout(1000); btn(pg,'Sign out').click(); pg.wait_for_timeout(300); shot('14-guest-signout'); btn(pg,'Cancel').click(); pg.wait_for_timeout(200)
    pg.get_by_label('Email').fill('taken@osu.edu'); btn(pg,'Send me a code').click(); pg.wait_for_timeout(600); shot('15-taken'); btn(pg,'Log in to that one').click(); pg.wait_for_timeout(1500); shot('16-login'); print('taken →',pg.url)
    pg.get_by_label('Email').fill('nobody@osu.edu'); btn(pg,'Send me a code').click(); pg.wait_for_timeout(500); print('unknown:',pg.get_by_role('alert').first.inner_text()); pg.get_by_label('Email').fill('isaiah@osu.edu'); btn(pg,'Send me a code').click(); pg.wait_for_timeout(500); print('otp call',last('/otp')[0][2]); pg.get_by_label('Code from the email').fill('123456'); btn(pg,'Log in').click(); pg.wait_for_timeout(2500); shot('17-loggedin'); print('logged in →',pg.url,last('/verify')[0][2]['type'])
    pg.goto(B+'/account'); pg.wait_for_timeout(1000); btn(pg,'Delete my account').click(); pg.wait_for_timeout(300); btn(pg,'Delete it').click(); pg.wait_for_timeout(1500); print('deleted →',pg.url,bool(last('delete_my_account'))); allerr+=errs; b.close()
    # iPhone, blocked, not ready, small
    for n,kw,init in [('20-iphone',dict(user_agent=IPH),''),('25-reload',{},''),('21-small-iphone',dict(user_agent=IPH,viewport=dict(width=320,height=568)),''),('22-blocked',{},"Object.defineProperty(Notification,'permission',{get:()=>'denied'})"),('23-soon',{},"Object.defineProperty(Notification,'permission',{get:()=>'default'})"),('24-desk',dict(viewport=dict(width=1280,height=800),device_scale_factor=1,is_mobile=False,has_touch=False),'')]:
        state['auth']={'email':None,'taken':'x','known':'y'}; state['key']=None if 'soon' in n else 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'
        b,pg,errs=launch(p,geolocation=RED,**kw); pg.add_init_script(FAKE+';'+init); go(pg)
        if n=='20-iphone': pg.get_by_role('button',name='Show more of the list').click(); pg.wait_for_timeout(500); pg.mouse.move(195,600); pg.mouse.wheel(0,3000); pg.wait_for_timeout(500); shot('19-iphone-hint'); print('iphone nudge on map:',pg.get_by_text('Put it on your home screen').count())
        if n=='25-reload':
            pg.goto(B+'/account'); pg.wait_for_timeout(900); pg.get_by_label('Email').fill('z@osu.edu'); btn(pg,'Send me a code').click(); pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(1500); print('after reload, still asking for the code:',pg.get_by_label('Code from the email').count(),pg.get_by_text('z@osu.edu').count()); allerr+=errs; b.close(); continue
        pg.goto(B+'/alerts'); pg.wait_for_timeout(1300); shot(n); print(n,pg.get_by_role('heading').first.inner_text(),'wide' if pg.evaluate('document.documentElement.scrollWidth>innerWidth') else ''); allerr+=errs; b.close()
print('ERRS',[e for e in dict.fromkeys(allerr) if 'openfreemap' not in e and 'WebSocket' not in e and 'ERR_FAILED' not in e])
import glob; from PIL import Image
f=[x for x in sorted(glob.glob(O+'/*.png')) if 'desk' not in x]
for k in range(0,len(f),8):
    ims=[Image.open(x).convert('RGB').resize((390,844) if 'small' not in x else (320,568)) for x in f[k:k+8]]; s=Image.new('RGB',(400*4,854*2),'#888'); [s.paste(im,((i%4)*400,(i//4)*854)) for i,im in enumerate(ims)]; s.save(f'{O}/_sheet{k//8}.jpg',quality=86)
