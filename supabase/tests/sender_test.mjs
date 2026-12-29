// Runs the real send-push function in Deno against a test database and pretend phones. See README.md in this folder.
import http from 'node:http'; import {execFileSync,spawn} from 'node:child_process'; import crypto from 'node:crypto'; import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), ece=require('http_ece');
const sql=q=>execFileSync('psql',['-h','/tmp','-p','5433','-U','postgres','-d','e2e','-Atq','-c',q]).toString().trim();
const lit=v=>v==null?'NULL':Array.isArray(v)?`ARRAY[${v.map(x=>`'${String(x).replace(/'/g,"''")}'`)}]::text[]`:typeof v==='number'?v:`'${String(v).replace(/'/g,"''")}'`;
const dev={}; for(const n of ['phone','laptop','gone','broken']){const k=crypto.createECDH('prime256v1');k.generateKeys();dev[n]={k,auth:crypto.randomBytes(16)}}
const got=[]; const calls=[];
http.createServer((q,s)=>{const b=[];q.on('data',d=>b.push(d)).on('end',()=>{const body=Buffer.concat(b);
 if(q.url.startsWith('/rest/v1/rpc/')){const f=q.url.split('/').pop(), a=JSON.parse(body.toString()||'{}'); calls.push(f);
  const args=Object.entries(a).map(([k,v])=>`${k} => ${lit(v)}${k==='p_failed'?'::uuid[]':''}`).join(',');
  const r=f==='finish_alerts'?(sql(`select public.${f}(${args})`),'null'):sql(`select coalesce(json_agg(x),'[]') from public.${f}(${args}) x`); s.setHeader('content-type','application/json'); return s.end(r)}
 const n=q.url.slice(6), d=dev[n]; if(n==='gone'){s.statusCode=410;return s.end()} if(n==='broken'){s.statusCode=500;return s.end()}
 const text=ece.decrypt(body,{version:'aes128gcm',privateKey:d.k,authSecret:d.auth.toString('base64url')}).toString();
 const m=/^vapid t=(.+?), ?k=(.+)$/.exec(q.headers.authorization); const [h,p,sig]=m[1].split('.'); const pub=Buffer.from(m[2],'base64url');
 const key=crypto.createPublicKey({key:{kty:'EC',crv:'P-256',x:pub.subarray(1,33).toString('base64url'),y:pub.subarray(33).toString('base64url')},format:'jwk'});
 got.push({n,...JSON.parse(text),signed:crypto.verify('sha256',Buffer.from(h+'.'+p),{key,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')),aud:JSON.parse(Buffer.from(p,'base64url')).aud,ttl:q.headers.ttl}); s.statusCode=201; s.end()})}).listen(8123);
const u=i=>`dddddddd-0000-0000-0000-00000000000${i}`;
sql(`insert into auth.users(id,raw_user_meta_data) values('${u(1)}','{"adult_confirmed":true,"full_name":"Ana"}'),('${u(2)}','{"adult_confirmed":true,"full_name":"Ben"}'); update public.user_settings set dnd_start=null`);
const add=(n,i)=>sql(`insert into public.push_subscriptions values('http://127.0.0.1:8123/push/${n}','${u(i)}','${dev[n].k.getPublicKey('base64url')}','${dev[n].auth.toString('base64url')}')`);
add('phone',1);add('laptop',1);add('gone',1);add('broken',2);
sql(`insert into public.notifications(recipient_id,type,title,body) values('${u(1)}','friend_request','New crew request','José wants to add you. 🏀'),('${u(2)}','friend_request','x','y')`);
const d=spawn('npx',['deno','run','-A',new URL('../functions/send-push/index.ts',import.meta.url).pathname],{env:{...process.env,SUPABASE_URL:'http://127.0.0.1:8123',SUPABASE_SERVICE_ROLE_KEY:'test',DENO_CERT:process.env.SSL_CERT_FILE||process.env.NODE_EXTRA_CA_CERTS||'',NO_PROXY:'127.0.0.1,localhost'}});
d.stderr.on('data',x=>process.stderr.write(x)); d.stdout.on('data',x=>process.stdout.write(x));
const call=async h=>{for(let i=0;i<90;i++){try{const r=await fetch('http://127.0.0.1:8000/',{method:'POST',headers:h});return [r.status,await r.text()]}catch{await new Promise(r=>setTimeout(r,1000))}}return 'never started'};
console.log('no password   ',await call({})); console.log('wrong password',await call({'x-cron-secret':'nope'})); console.log('keys made yet?',sql('select vapid_public is not null from public.push_config'));
const pw=sql('select cron_secret from public.push_config'); console.log('real call     ',await call({'x-cron-secret':pw})); const k1=sql('select vapid_public from public.push_config'); console.log('second call   ',await call({'x-cron-secret':pw}),'same keys:',k1===sql('select vapid_public from public.push_config'),'key length',k1.length);
console.log(got); console.log('devices left',sql('select endpoint from public.push_subscriptions').replace(/\n/g,' '),'| states',sql('select push_state from public.notifications order by recipient_id').replace(/\n/g,' '));
d.kill(); process.exit()
