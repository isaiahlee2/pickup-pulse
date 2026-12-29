"""Court pages opened from the map (with live updates on), profile photos. Build first: cd app && npm run build:web"""
import mock,io; from mock import *
from PIL import Image,ImageDraw
O=shots('courts_photos')
serve(); B='http://127.0.0.1:8099'; RED=dict(latitude=47.6740,longitude=-122.1215); allerr=[]
# portrait 900x1600: red top, green middle, blue bottom, "face" in the top band. With GPS in it.
im=Image.new('RGB',(900,1600),(220,40,40)); d=ImageDraw.Draw(im); d.rectangle((0,534,900,1066),fill=(40,180,70)); d.rectangle((0,1067,900,1600),fill=(40,70,220)); d.ellipse((300,120,600,420),fill=(250,210,170))
ex=im.getexif(); ex[0x010F]='SECRETCAM'; g=ex.get_ifd(0x8825); g[1]='N'; g[2]=(47.0,40.0,0.0); im.save('/tmp/p.jpg',exif=ex); open('/tmp/bad.jpg','wb').write(b'not a photo')
wide=im.rotate(90,expand=True); wide.save('/tmp/w.png')
def go(pg):
    pg.goto(B+'/'); pg.wait_for_timeout(900); pg.get_by_label('Your name').fill('Isaiah'); pg.get_by_role('checkbox').click(); pg.get_by_role('button',name='Let’s play').click(); pg.wait_for_timeout(2500)
btn=lambda pg,n:pg.get_by_role('button',name=n,exact=True)
def pick(pg,click,f):
    with pg.expect_file_chooser() as fc: click()
    fc.value.set_files(f); pg.wait_for_timeout(600)
def up():
    i=Image.open(io.BytesIO(state['photo'])); return i.size,len(state['photo']),'SECRETCAM' in str(dict(i.getexif())) or b'SECRETCAM' in state['photo'],i.convert('RGB').getpixel((10,10)),i.convert('RGB').getpixel((310,310))
with sync_playwright() as p:
    b,pg,errs=launch(p,geolocation=RED); go(pg); shot=lambda n:pg.screenshot(path=f'{O}/{n}.png'); bad=lambda:pg.get_by_text('Something went wrong').count()
    pg.get_by_role('button',name=re.compile('^Marymoor Park')).first.click(); pg.wait_for_timeout(700); btn(pg,'Court page').click(); pg.wait_for_timeout(1300); shot('01-court'); print('court from map:',pg.url,'crashed',bad())
    for path in ['/game/e-g1']:
        pg.go_back(); pg.wait_for_timeout(500)
    btn(pg,'Close, back to the list').click(); pg.wait_for_timeout(400); pg.get_by_role('button',name=re.compile('^Grass Lawn Park\\.')).click(); pg.wait_for_timeout(700); btn(pg,'Details').click(); pg.wait_for_timeout(1300); shot('02-game'); print('game:',pg.url,'crashed',bad())
    pg.get_by_role('link',name='court page').or_(pg.get_by_text('court page')).last.click(); pg.wait_for_timeout(1200); print('court from game:',pg.url,'crashed',bad())
    j=[t for t,e in state['live'] if e=='phx_join']; print('live names all different:',len(j)==len(set(j)),len(j))
    pg.goto(B+'/me'); pg.wait_for_timeout(1500); shot('03-me'); pick(pg,lambda:btn(pg,'Add a photo').click(),'/tmp/p.jpg'); shot('04-crop')
    pg.mouse.move(195,420); pg.mouse.down(); [pg.mouse.move(195,420+k*20) for k in range(1,16)]; pg.mouse.up(); pg.wait_for_timeout(200); shot('05-dragged'); btn(pg,'Use photo').click(); pg.wait_for_timeout(1200); shot('06-saved')
    print('uploaded (size, bytes, hidden data, top-left, bottom-right):',up(),state['upload_headers'],[c[:2] for c in state['calls'] if 'storage' in c[1]][:2],'version',state['av'])
    btn(pg,'Change your photo').click(); pg.wait_for_timeout(300); shot('07-menu'); pick(pg,lambda:btn(pg,'Choose a new one').click(),'/tmp/w.png'); [btn(pg,'Zoom in').click() for _ in range(9)]; pg.wait_for_timeout(200); shot('08-zoomed'); btn(pg,'Use photo').click(); pg.wait_for_timeout(1000); print('wide zoomed:',up())
    btn(pg,'Change your photo').click(); pg.wait_for_timeout(300); pick(pg,lambda:btn(pg,'Choose a new one').click(),'/tmp/bad.jpg'); shot('09-bad'); print('bad file:',pg.get_by_role('alert').inner_text().replace('\n',' | ')); btn(pg,'Got it').click(); pg.wait_for_timeout(300)
    state['storage_down']=1; v=state['av']; btn(pg,'Change your photo').click(); pg.wait_for_timeout(300); pick(pg,lambda:btn(pg,'Choose a new one').click(),'/tmp/p.jpg'); btn(pg,'Use photo').click(); pg.wait_for_timeout(900); shot('10-fail'); print('upload fails:',pg.get_by_role('alert').inner_text().replace('\n',' | '),'old kept',state['av']==v); state['storage_down']=0; btn(pg,'Got it').click(); pg.wait_for_timeout(200); btn(pg,'Cancel').click(); pg.wait_for_timeout(200)
    pg.goto(B+'/game/e-g1'); pg.wait_for_timeout(1500); shot('11-players')
    pg.goto(B+'/me'); pg.wait_for_timeout(1300); btn(pg,'Change your photo').click(); pg.wait_for_timeout(300); btn(pg,'Remove it').click(); pg.wait_for_timeout(700); shot('12-removed'); print('removed:',state['av'],state['photo'],btn(pg,'Add a photo').count())
    n=len(state['calls']); pg.goto(B+'/account'); pg.wait_for_timeout(1000); btn(pg,'Delete my account').click(); pg.wait_for_timeout(300); btn(pg,'Delete it').click(); pg.wait_for_timeout(1500); print('delete order:',[c[1][:60] for c in state['calls'][n:] if 'storage' in c[1] or 'delete_my' in c[1]],pg.url); allerr+=errs; b.close()
    b,pg,errs=launch(p,geolocation=RED,viewport=dict(width=1280,height=800),device_scale_factor=1,is_mobile=False,has_touch=False); go(pg); pg.goto(B+'/me'); pg.wait_for_timeout(1300); btn(pg,'Add a photo').hover(); pg.wait_for_timeout(200); pg.screenshot(path=O+'/20-hover.png'); b.close()
    b,pg,errs=launch(p,geolocation=RED,viewport=dict(width=320,height=568)); go(pg); pg.goto(B+'/me'); pg.wait_for_timeout(1300); pick(pg,lambda:btn(pg,'Add a photo').click(),'/tmp/p.jpg'); pg.screenshot(path=O+'/21-small.png'); b.close()
print('ERRS',[e for e in dict.fromkeys(allerr) if 'openfreemap' not in e and 'WebSocket' not in e and 'ERR_FAILED' not in e])
f=[f'{O}/{x}.png' for x in ('01-court','03-me','04-crop','05-dragged','06-saved','07-menu','08-zoomed','11-players')]
ims=[Image.open(x).convert('RGB').resize((390,844)) for x in f]; s=Image.new('RGB',(1600,1708),'#888'); [s.paste(i,((k%4)*400,(k//4)*854)) for k,i in enumerate(ims)]; s.save(f'{O}/_sheet.jpg',quality=88)
