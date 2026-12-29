"""A pretend Supabase (data, logins, email codes, photos, live updates) plus a tiny web server for app/dist.
Everything here is made up. Nothing touches the real site or database."""
import json,time,datetime as dt,http.server,threading,os,functools,re
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); DIST=os.path.join(HERE,'..','..','app','dist'); SHOTS=os.path.join(HERE,'shots')
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
def shots(name):
    d=os.path.join(SHOTS,name); os.makedirs(d,exist_ok=True); [os.remove(os.path.join(d,f)) for f in os.listdir(d)]; return d
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=DIST,**k)
    def log_message(s,*a): pass
    def do_GET(s):
        p=s.path.split('?')[0]
        if not os.path.isfile(DIST+p): s.path='/index.html'
        super().do_GET()
def serve():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',8099),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); return srv
ME='00000000-0000-4000-8000-000000000001'
now=dt.datetime.now(dt.timezone.utc)
iso=lambda d:(now+d).isoformat()
T=dt.timedelta
_ID={'Dixon Rec Center':'c1','McAlexander Fieldhouse':'c2','OSU Intramural Fields':'c3','Chintimini Park':'c4','Willamette Park':'c5','Grass Lawn Park':'e1','Sixty Acres North':'e6','Redmond Senior & Community Center':'e8','Marymoor Park':'e4'}
COURTS=[(_ID.get(c[0],'x%d'%i),*c) for i,c in enumerate(json.load(open(os.path.join(HERE,'courts.json'))))]
def game(id,sport,court,status,start,need,joined,there,creator='u2',name='Marcus',note='Running 5s on court 2. Winners stay.',my=None,**k):
    c=next(c for c in COURTS if c[0]==court)
    g=dict(id=id,creator_id=creator,creator_name=name,sport=sport,location_id=c[0],location_name=c[1],location_lat=c[2],location_lng=c[3],skill_level='Any',note=note,total_players=there,spots_needed=need+joined,spots_open=need,current_rsvps=joined,game_start_time=iso(start),window_minutes=120,extended_minutes=0,extend_reason=None,status=status,is_verified=True,checkin_count=4,created_at=iso(start-T(hours=3)),distance_km=0.64,friend_involved=False,my_rsvp=my,score=1); g.update(k); return g
EAST=[]
GAMES=[game('g1','Basketball','c1','live',T(minutes=-30),2,3,8,friend_involved=True),
 game('g2','Volleyball','c1','upcoming',T(hours=3),4,0,2,name='Priya',note='Indoor nets, all levels',is_verified=False,checkin_count=0),
 game('g3','Soccer','c3','upcoming',T(hours=20),6,1,4,name='Jae',distance_km=0.9,skill_level='Casual',is_verified=False,checkin_count=0),
 game('g4','Tennis','c4','upcoming',T(hours=44),1,0,1,creator=ME,name='Isaiah',distance_km=1.4,note='Need a hitting partner',is_verified=False,checkin_count=0)]
EAST=[game('e-g1','Basketball','e1','live',T(minutes=-20),3,2,7,name='Dre'),game('e-g2','Soccer','e6','upcoming',T(hours=20),4,1,3,name='Nina',is_verified=False,checkin_count=0),game('e-g3','Volleyball','e8','upcoming',T(hours=2),2,0,4,name='Kai',note='Drop-in night',checkin_count=0)]
PLAYERS=[dict(user_id='u2',display_name='Marcus',username='marcus',role='host',eta_at=None,arrived=True,joined_at=iso(T())),dict(user_id='u3',display_name='Jae Kim',username='jae',role='confirmed',eta_at=iso(T(minutes=5)),arrived=False,joined_at=iso(T())),
 dict(user_id='u4',display_name='Priya',username='priya',role='confirmed',eta_at=iso(T(minutes=15)),arrived=False,joined_at=iso(T())),dict(user_id='u5',display_name='Tyler',username='ty',role='confirmed',eta_at=iso(T(minutes=-20)),arrived=False,joined_at=iso(T()))]
state={'games':GAMES+EAST,'calls':[],'trends':True}
def rpc(name,b):
    if name=='get_push_key': return state.get('key','BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM')
    if name=='get_feed': return [g for g in state['games'] if (not b.get('p_sport') or g['sport']==b['p_sport']) and abs(g['location_lat']-b['p_lat'])<.23]
    if name=='get_game': return [g for g in state['games'] if g['id']==b['p_game_id']]
    if name=='get_game_players': return PLAYERS+[dict(user_id=ME,display_name='Isaiah',username='i',role='confirmed',eta_at=None,arrived=False,joined_at=iso(T()),avatar_url=state.get('av'))]
    if name=='get_crew':
        f=dict(preferred_sports=[],avatar_url=None,last_active_at=None)
        return [dict(friendship_id='f1',user_id='u2',username='marcus',display_name='Marcus',status='accepted',incoming=False,active_game_id='g1',active_game_label='Playing at Dixon',**f),dict(friendship_id='f2',user_id='u3',username='jae',display_name='Jae Kim',status='accepted',incoming=False,active_game_id=None,active_game_label=None,**f),dict(friendship_id='f3',user_id='u6',username='sam',display_name='Sam Ortiz',status='pending',incoming=True,active_game_id=None,active_game_label=None,**f)]
    if name=='get_conversations': return [dict(friend_id='u3',last_body='pull up to dixon?',last_at=iso(T()),last_from_me=False,unread=2)]
    if name=='get_messages': return [dict(id='m3',sender_id='u3',body='pull up to dixon?',created_at=iso(T(minutes=-3)),read_at=None,from_me=False),dict(id='m2',sender_id=ME,body='yeah gimme 10, need to grab shoes',created_at=iso(T(minutes=-30)),read_at=iso(T()),from_me=True),dict(id='m1',sender_id='u3',body='you hooping today',created_at=iso(T(minutes=-31)),read_at=iso(T()),from_me=False)]
    if name=='get_profile': return [dict(user_id=b['p_user_id'],username='jae',display_name='Jae Kim',preferred_sports=['Basketball','Soccer','Tennis'],member_since=iso(T(days=-40)),games_posted=6,verified_checkins=11,games_joined=14,relation='friends')]
    if name=='get_inbox': return [dict(id='n1',type='friend_invite',title='Marcus invited you',body='Basketball at Dixon Rec Center',game_id='g1',game_status='live',sender_id='u2',sender_name='Marcus',is_read=False,created_at=iso(T(minutes=-4))),dict(id='n2',type='rsvp_update',title='Jae is in',body='Tennis at Chintimini Park',game_id='g4',game_status='upcoming',sender_id='u3',sender_name='Jae',is_read=False,created_at=iso(T(hours=-2))),dict(id='n3',type='game_ended',title='Game over',body='Basketball at Dixon',game_id='x',game_status='ended',sender_id=None,sender_name=None,is_read=True,created_at=iso(T(days=-1)))]
    if name=='get_trends': return [dict(location_id='c2',location_name='McAlexander Fieldhouse',sport='Basketball',day_of_week=2,hour_of_day=19,avg_players=9.2,confidence=80)] if state['trends'] else []
    if name=='unread_message_count': return 2
    if name=='rsvp_join':
        for g in state['games']:
            if g['id']==b['p_game_id']: g['my_rsvp']='confirmed'; g['current_rsvps']+=1; g['spots_open']-=1
        return {'status':'confirmed'}
    if name=='rsvp_cancel':
        for g in state['games']:
            if g['id']==b['p_game_id']: g['my_rsvp']=None; g['current_rsvps']-=1; g['spots_open']+=1
        return {}
    if name=='end_game': state['games']=[g for g in state['games'] if g['id']!=b['p_game_id']]; return {}
    if name=='check_in': return dict(verified=False,distance_m=420,radius_m=150,message='far')
    if name=='invite_friends': return len(b['p_friend_ids'])
    return {}
def handler(route):
    r=route.request; u=r.url; h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'content-range'}
    if r.method=='OPTIONS': return route.fulfill(status=200,headers=h)
    def j(x,extra={}): route.fulfill(status=200,headers={**h,**extra},content_type='application/json',body=json.dumps(x))
    if '/storage/v1/' in u:
        state['calls'].append((r.method,u.split('.co')[1][:140],None))
        if '/object/public/avatars/' in u: return route.fulfill(status=200,headers=h,content_type='image/jpeg',body=state['photo']) if state.get('photo') and ME in u else route.fulfill(status=400,headers=h,body='{}')
        if r.method=='DELETE': state['photo']=None; return j([])
        if state.get('storage_down'): return route.fulfill(status=500,headers=h,content_type='application/json',body='{"message":"Upload failed","error":"x","statusCode":"500"}')
        raw=r.post_data_buffer; a=raw.find(b'\xff\xd8'); state['photo']=raw[a:raw.rfind(b'\xff\xd9')+2]; state['upload_headers']={k:v for k,v in r.headers.items() if k.startswith('x-') or k=='cache-control'}; return j(dict(Key='avatars/x',Id='1'))
    body=json.loads(r.post_data) if r.post_data else {}
    state['calls'].append((r.method,u.split('.co')[1][:110],body))
    user=dict(id=ME,aud='authenticated',role='authenticated',is_anonymous=True,app_metadata={},user_metadata={},created_at=iso(T()))
    A=state.setdefault('auth',{'email':None,'taken':'taken@osu.edu','known':'isaiah@osu.edu'})
    if A['email']: user.update(email=A['email'],is_anonymous=False)
    sess=lambda:dict(access_token='a.eyJzdWIiOiIxIn0.c',token_type='bearer',expires_in=3600,expires_at=int(time.time())+3600,refresh_token='r',user=user)
    bad=lambda c,code,msg:route.fulfill(status=c,headers={**h,'x-supabase-api-version':'2024-01-01'},content_type='application/json',body=json.dumps(dict(code=code,message=msg,error_code=code,msg=msg)))
    if '/auth/v1/user' in u and r.method=='PUT': return bad(422,'email_exists','A user with this email address has already been registered') if body.get('email')==A['taken'] else j({**user,'new_email':body.get('email')})
    if '/auth/v1/otp' in u: return j({}) if body.get('email')==A['known'] or body.get('email')==A['taken'] else bad(422,'otp_disabled','Signups not allowed for otp')
    if '/auth/v1/verify' in u:
        if body.get('token')!='123456': return bad(403,'otp_expired','Token has expired or is invalid')
        A['email']=body['email']; user.update(email=A['email'],is_anonymous=False); return j(sess())
    if '/auth/v1/logout' in u: A['email']=None; return j({})
    if '/auth/v1/signup' in u: return j(dict(access_token='a.eyJzdWIiOiIxIn0.c',token_type='bearer',expires_in=3600,expires_at=int(time.time())+3600,refresh_token='r',user=user))
    if '/auth/' in u: return j(user)
    m=re.search(r'/rpc/(\w+)',u)
    if m: return j(rpc(m[1],body))
    if '/locations' in u:
        L=[dict(id=c[0],name=c[1],lat=c[2],lng=c[3],sport_types=c[4],is_indoor=c[5]) for c in COURTS]
        mm=re.search(r'id=eq\.(\w+)',u)
        if mm:
            x=[l for l in L if l['id']==mm[1]]; return j(x if 'object' not in (r.headers.get('accept') or '') else x[0])
        return j(L)
    if '/notifications' in u: return route.fulfill(status=200,headers={**h,'content-range':'0-1/2'},body='[]',content_type='application/json') if r.method in('HEAD','GET') else j([])
    if '/user_settings' in u:
        U=state.setdefault('settings',dict(alerts_off=[],dnd_start='22:00',dnd_end='08:00',home_lat=None,home_lng=None,notify_radius_km=8))
        if r.method=='PATCH': U.update(body); return j([])
        return j(U)
    if 'never' in u: return j(dict(home_lat=None,home_lng=None,notify_nearby_games=True,notify_friends=True,notify_still_going=False,notify_radius_km=5,push_token=None))
    if '/users' in u:
        if r.method=='PATCH':
            if 'avatar_url' in body: state['av']=body['avatar_url']
            return j([])
    if '/users' in u: return j(dict(avatar_url=state.get('av'),username='isaiah_482',display_name='Isaiah',preferred_sports=['Basketball','Volleyball'],total_checkins=7,total_games_posted=3)) if r.method=='GET' else j([])
    if '/app_settings' in u: return j(dict(extend_reasons=['Game is still running strong','New players just showed up','Running it back'],extend_minutes=60))
    if '/games' in u and r.method=='POST': return j(dict(id='g1'))
    return j([])
def live(ws):
    # Just enough of Supabase's live-updates server: say yes to every join and heartbeat
    def on(m):
        try: d=json.loads(m)
        except Exception: return
        arr=isinstance(d,list)
        jr,ref,topic,ev,pl=d if arr else (d.get('join_ref'),d.get('ref'),d['topic'],d['event'],d.get('payload',{}))
        state.setdefault('live',[]).append((topic,ev)); resp={}
        if ev=='phx_join': resp={'postgres_changes':[{**x,'id':i+1} for i,x in enumerate(pl.get('config',{}).get('postgres_changes',[]))]}
        p2={'status':'ok','response':resp}
        ws.send(json.dumps([jr,ref,topic,'phx_reply',p2] if arr else dict(topic=topic,event='phx_reply',ref=ref,payload=p2)))
    ws.on_message(on)
def launch(p,**ctx):
    b=p.chromium.launch(executable_path=CHROME,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    o=dict(viewport=dict(width=390,height=844),device_scale_factor=2,is_mobile=True,has_touch=True,geolocation=dict(latitude=44.5650,longitude=-123.2770),permissions=['geolocation'],timezone_id='America/Los_Angeles'); o.update(ctx)
    c=b.new_context(**o); c.route_web_socket(re.compile('realtime'),live); c.route('**/*supabase.co/**',handler); c.route('**/*.supabase.co/**',handler); c.route('**/tiles.openfreemap.org/**',lambda r:r.abort())
    pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m:errs.append('CONSOLE '+m.text[:300]) if m.type=='error' else None)
    return b,pg,errs
