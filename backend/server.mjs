import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomInt,randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {resolve,extname,sep} from 'node:path';
const dir=process.env.DATA_DIR||'data';mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(dir+'/campus.db');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,hash TEXT);
CREATE TABLE IF NOT EXISTS codes(email TEXT PRIMARY KEY,salt TEXT,proof TEXT,expires INTEGER,tries INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,owner INTEGER,title TEXT,detail TEXT);
CREATE TABLE IF NOT EXISTS applications(pid INTEGER,uid INTEGER,status TEXT,PRIMARY KEY(pid,uid));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,pid INTEGER,uid INTEGER,body TEXT);
CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,data TEXT NOT NULL,updated TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS draft_owner ON drafts(uid,updated);
CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER);`);
const one=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
db.exec(`CREATE TABLE IF NOT EXISTS recruitment(pid INTEGER,skill TEXT,slots INTEGER NOT NULL,PRIMARY KEY(pid,skill));
CREATE TABLE IF NOT EXISTS captain_info(pid INTEGER PRIMARY KEY,contact TEXT,bio TEXT);
CREATE TABLE IF NOT EXISTS choices(pid INTEGER,uid INTEGER,skill TEXT,PRIMARY KEY(pid,uid));`);
db.exec(`CREATE TABLE IF NOT EXISTS profiles(uid INTEGER PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS submissions(pid INTEGER,uid INTEGER,data TEXT NOT NULL,PRIMARY KEY(pid,uid));
CREATE TABLE IF NOT EXISTS categories(pid INTEGER PRIMARY KEY,label TEXT NOT NULL);`);
const categoryNames=['课程小组作业','学科竞赛','科研训练','创新创业项目'];
function dossier(body){return Object.fromEntries(['major','skills','experience','availability'].map(k=>{
 const v=body[k]??'';if(typeof v!=='string'||v.length>400)fail('档案字段最多 400 字');return [k,v.trim()]}))}
db.exec(`CREATE TABLE IF NOT EXISTS schedules(pid INTEGER PRIMARY KEY,start TEXT,end TEXT,opens TEXT,closes TEXT,hours REAL,period TEXT);
CREATE TABLE IF NOT EXISTS files(mid INTEGER PRIMARY KEY,pid INTEGER,name TEXT,bytes BLOB);
CREATE TABLE IF NOT EXISTS room_reads(pid INTEGER,uid INTEGER,mid INTEGER,PRIMARY KEY(pid,uid));`);
function requireMember(pid,uid){if(!one("SELECT id FROM projects WHERE id=? AND (owner=? OR EXISTS(SELECT 1 FROM applications WHERE pid=? AND uid=? AND status='已加入'))",pid,uid,pid,uid))fail('仅团队成员可访问',403)}
function recruitmentOpen(pid){const s=one('SELECT opens,closes FROM schedules WHERE pid=?',pid),day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);if(s&&(day<s.opens||day>s.closes))fail('当前不在招募期内')}
function validDate(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
function schedule(body){if(!body||typeof body!=='object')fail('请填写项目时间');const dates=['start','end','opens','closes'].map(key=>{const d=body[key];if(!validDate(d))fail('请填写有效日期');return d});
 const [a,b,c,d]=dates,h=Number(body.hours);if(a>b||c>d||d>b)fail('请检查起止日期，招募不能晚于项目结束');if(!['每天','每周'].includes(body.period)||!Number.isFinite(h)||h<=0||h>(body.period==='每天'?24:168))fail('请检查投入时长');return [...dates,h,body.period]}
function projectList(uid){
 const projects=all(`SELECT t.start,t.end,t.opens,t.closes,t.hours,t.period,p.*,g.label AS category,u.name,
 CASE WHEN f.pid IS NULL OR p.owner=? OR EXISTS(SELECT 1 FROM applications WHERE pid=p.id AND uid=? AND status='已加入') THEN i.contact END AS contact,
 i.bio,count(a.uid) AS applicants,
 count(CASE WHEN a.status='已加入' THEN 1 END) AS recruited
 FROM projects p LEFT JOIN schedules t ON t.pid=p.id LEFT JOIN categories g ON g.pid=p.id JOIN users u ON u.id=p.owner LEFT JOIN captain_info i ON i.pid=p.id
 LEFT JOIN framework_projects f ON f.pid=p.id LEFT JOIN applications a ON a.pid=p.id
 WHERE COALESCE(json_extract(f.data,'$.visibility'),'')<>'仅团队可见'
    OR p.owner=? OR EXISTS(SELECT 1 FROM applications WHERE pid=p.id AND uid=? AND status='已加入')
 GROUP BY p.id ORDER BY p.id DESC`,uid,uid,uid,uid);
 const roles=all(`SELECT r.*,count(a.uid) AS applicants,count(CASE WHEN a.status='已加入' THEN 1 END) AS recruited
 FROM recruitment r LEFT JOIN choices c ON c.pid=r.pid AND c.skill=r.skill
 LEFT JOIN applications a ON a.pid=c.pid AND a.uid=c.uid GROUP BY r.pid,r.skill ORDER BY r.rowid`);
 const byId=new Map(projects.map(p=>[p.id,Object.assign(p,{roles:[]})]));
 for(const role of roles)byId.get(role.pid)?.roles.push(role);
 return projects;
}
function strings(values){if(!Array.isArray(values)||values.length>40||values.some(x=>typeof x!=='string'||x.length>60))fail('技能或岗位格式无效');return values.map(x=>x.trim()).filter(Boolean)}
function checkFrameworkRecruitment(pid,uid){
 const row=one('SELECT data FROM framework_projects WHERE pid=?',pid);if(!row)return;
 const p=JSON.parse(row.data),today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 if(p.visibility==='仅团队可见'&&!one("SELECT uid FROM applications WHERE pid=? AND uid=? AND status='已加入'",pid,uid))fail('该项目仅团队成员可见',403);
 const count=one("SELECT count(*) AS n FROM applications WHERE pid=? AND status='已加入'",pid).n;
 if(today>p.deadline||count>=Number(p.team_size_target)-Number(p.team_size_current))fail('项目已截止或满员');
}
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
function full(pid,skill){return one(`SELECT r.slots <= (SELECT count(*) FROM choices c JOIN applications a ON a.pid=c.pid AND a.uid=c.uid WHERE c.pid=r.pid AND c.skill=r.skill AND a.status='已加入') AS full FROM recruitment r WHERE r.pid=? AND r.skill=?`,pid,skill)?.full}
db.exec(`CREATE TABLE IF NOT EXISTS numeric_accounts(
 sequence INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL UNIQUE, recovery_hash TEXT NOT NULL
);`);
const accountOffset=100000;
const nameKey=value=>(value||'').normalize('NFKC').trim().toLowerCase();
db.function('teamlab_name_key',{deterministic:true},nameKey);
function requireUniqueName(name,uid=0){
 if(!nameKey(name))fail('请输入昵称');
 if(one('SELECT id FROM users WHERE teamlab_name_key(name)=? AND id<>?',nameKey(name),uid))fail('这个昵称已被使用，请换一个',409);
}
function newPasswordHash(password){
 if(typeof password!=='string'||password.length<8||password.length>128)fail('密码长度须为 8–128 个字符');
 const salt=randomBytes(16).toString('hex');
 return {salt,hash:scryptSync(password,salt,64).toString('hex')};
}
function recoveryCode(){return randomBytes(16).toString('hex').toUpperCase().match(/.{8}/g).join('-')}
function numericAccount(number){
 if(!/^[1-9]\d{5,14}$/.test(number)||!Number.isSafeInteger(Number(number)))return;
 return one('SELECT u.*, n.sequence,n.recovery_hash FROM numeric_accounts n JOIN users u ON u.id=n.uid WHERE n.sequence=?',Number(number)-accountOffset);
}
const demoAccounts=process.env.TEAMLAB_DEMO_ACCOUNTS==='1';
if(demoAccounts){
 for(const id of ['001','002','003','004','005']){
  const salt=randomBytes(16).toString('hex');
  run('INSERT OR IGNORE INTO users(email,name,salt,hash) VALUES(?,?,?,?)',id+'@teamlab.test','测试同学 '+id,salt,scryptSync('12345678',salt,64).toString('hex'));
 }
}
const digest=s=>createHash('sha256').update(s).digest('hex');
function fail(msg,status=400){throw Object.assign(new Error(msg),{status})}
function limit(key,max){const k=Math.floor(Date.now()/3600000)+':'+key;if(one('INSERT INTO limits VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n',k).n>max)fail('尝试过于频繁，请稍后再试',429)}
db.exec(`CREATE TABLE IF NOT EXISTS framework_projects(pid INTEGER PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS framework_profiles(uid INTEGER PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS framework_settings(uid INTEGER PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS favorites(uid INTEGER NOT NULL,ref TEXT NOT NULL,PRIMARY KEY(uid,ref));
CREATE TABLE IF NOT EXISTS joined_dates(pid INTEGER NOT NULL,uid INTEGER NOT NULL,at TEXT NOT NULL,PRIMARY KEY(pid,uid));
CREATE TABLE IF NOT EXISTS participation_archive(id INTEGER PRIMARY KEY,uid INTEGER NOT NULL,title TEXT NOT NULL,role TEXT NOT NULL,started TEXT,ended TEXT NOT NULL,estimated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS teammate_archive(uid INTEGER NOT NULL,mate INTEGER NOT NULL,PRIMARY KEY(uid,mate));`);
const membership = `SELECT id AS pid,owner AS uid,'发起人' AS role FROM projects
 UNION ALL SELECT a.pid,a.uid,COALESCE(c.skill,'成员') FROM applications a
 LEFT JOIN choices c ON c.pid=a.pid AND c.uid=a.uid WHERE a.status='已加入'`;
function participation(where,...values){
 return all(`WITH members AS (${membership})
 SELECT m.uid,m.pid,p.title,m.role,
 CASE WHEN m.uid=p.owner THEN COALESCE(t.start,json_extract(f.data,'$.created_at'))
 ELSE COALESCE(j.at,json_extract(s.data,'$.createdAt')) END AS started,
 t.end AS ended,CASE WHEN m.uid<>p.owner AND j.at IS NULL THEN 1 ELSE 0 END AS estimated
 FROM members m JOIN projects p ON p.id=m.pid
 LEFT JOIN framework_projects f ON f.pid=m.pid LEFT JOIN schedules t ON t.pid=m.pid
 LEFT JOIN joined_dates j ON j.pid=m.pid AND j.uid=m.uid
 LEFT JOIN submissions s ON s.pid=m.pid AND s.uid=m.uid WHERE ${where}`,...values);
}
function familiarProjects(uid){
 return all(`WITH members AS (${membership}), former AS (
 SELECT peer.uid FROM members mine JOIN members peer ON peer.pid=mine.pid WHERE mine.uid=? AND peer.uid<>?
 UNION SELECT mate FROM teammate_archive WHERE uid=?
 )
 SELECT m.pid,COUNT(DISTINCT m.uid) AS count FROM members m JOIN former ON former.uid=m.uid GROUP BY m.pid`,uid,uid,uid);
}
function unreadRooms(uid){
 return all(`SELECT m.pid,count(*) AS n FROM messages m JOIN projects p ON p.id=m.pid
 LEFT JOIN room_reads r ON r.pid=m.pid AND r.uid=?
 WHERE m.uid<>? AND m.id>COALESCE(r.mid,0) AND (p.owner=? OR EXISTS(
 SELECT 1 FROM applications a WHERE a.pid=m.pid AND a.uid=? AND a.status='已加入')) GROUP BY m.pid`,uid,uid,uid,uid);
}
const frontend=process.env.FRONTEND_DIR?resolve(process.env.FRONTEND_DIR):null;
const staticCache=new Map();
const assetTypes={'.js':'text/javascript','.css':'text/css','.html':'text/html;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'};
const pageFile=new URL('./index.html',import.meta.url);
http.createServer(async(req,res)=>{
 try{
 const path=req.url.split('?')[0];if(!frontend&&path==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(readFileSync(pageFile))}
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json;charset=utf-8');
 if(frontend&&req.method==='GET'&&!path.startsWith('/api/')){
 const target=resolve(frontend,'.'+decodeURIComponent(path));
 if(target!==frontend&&!target.startsWith(frontend+sep))fail('页面不存在',404);
 const ext=extname(target),file=ext?target:resolve(frontend,'index.html');
 res.setHeader('Content-Type',assetTypes[ext||'.html']||'application/octet-stream');
 try{
   const cacheable=target.startsWith(resolve(frontend,'assets')+sep);
   if(cacheable)res.setHeader('Cache-Control','public, max-age=31536000, immutable');
   else res.setHeader('Cache-Control','no-cache');
   let bytes=cacheable?staticCache.get(file):null;
   if(!bytes){const raw=readFileSync(file);bytes={raw,gzip:['.js','.css','.svg','.html'].includes(ext||'.html')?gzipSync(raw):null};if(cacheable)staticCache.set(file,bytes);}
   if(bytes.gzip){res.setHeader('Vary','Accept-Encoding');if(/(?:^|,\s*)gzip(?:,|$)/i.test(req.headers['accept-encoding']||'')){res.setHeader('Content-Encoding','gzip');return res.end(bytes.gzip);}}
   return res.end(bytes.raw);
 }catch{fail('页面不存在',404)}}
 if(!path.startsWith('/api/'))fail('页面不存在',404);
 const send=v=>res.end(JSON.stringify(v)),token=(req.headers.cookie||'').match(/(?:^|; )tl=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
 const user=one('SELECT u.id,u.name,CASE WHEN n.sequence IS NOT NULL THEN CAST(n.sequence+100000 AS TEXT) END AS accountNumber FROM users u JOIN sessions ON u.id=sessions.uid LEFT JOIN numeric_accounts n ON n.uid=u.id WHERE token=? AND expires>?',digest(token),Date.now());
 if(path==='/api/file' && ['GET','POST'].includes(req.method)){
 if(!user)fail('请先登录',401);
 const params=new URL(req.url,'http://localhost').searchParams;
 if(req.method==='GET'){const id=Number(params.get('id')),meta=one('SELECT pid,name FROM files WHERE mid=?',id);if(!meta)fail('文件不存在',404);requireMember(meta.pid,user.id);
 res.setHeader('Content-Type','application/octet-stream');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(meta.name));return res.end(Buffer.from(one('SELECT bytes FROM files WHERE mid=?',id).bytes))}
 const pid=Number(params.get('pid')),name=params.get('name')?.trim();requireMember(pid,user.id);if(req.headers['content-type']!=='application/octet-stream'||!name||name.length>160)fail('文件信息无效');
 const maxBytes=16*1024*1024;if(Number(req.headers['content-length'])>maxBytes){req.resume();fail('每个文件最多 16 MB',413)} let size=0;const parts=[];for await(const part of req.iterator({destroyOnReturn:false})){size+=part.length;if(size>maxBytes){req.resume();fail('每个文件最多 16 MB',413)}parts.push(part)}if(!size)fail('文件为空');
 transaction(()=>{requireMember(pid,user.id);if(one('SELECT COALESCE(SUM(length(bytes)),0) AS n FROM files WHERE pid=?',pid).n+size>128*1024*1024)fail('工作室文件空间已满');
 const id=run("INSERT INTO messages(pid,uid,body) VALUES(?,?,'')",pid,user.id).lastInsertRowid;run('INSERT INTO files VALUES(?,?,?,?)',id,pid,name,Buffer.concat(parts))});return send({ok:true})}
 if(path==='/api/framework'&&req.method==='GET'){
 const state=projectList(user?.id??null);
 const metadata=new Map(all('SELECT * FROM framework_projects').map(r=>[r.pid,JSON.parse(r.data)]));
 const projects=state.map(p=>({...p,metadata:metadata.get(p.id)}));
 const records=user?all(`SELECT a.*,u.name,p.owner,c.skill,s.data FROM applications a JOIN users u ON u.id=a.uid JOIN projects p ON p.id=a.pid LEFT JOIN choices c ON c.pid=a.pid AND c.uid=a.uid LEFT JOIN submissions s ON s.pid=a.pid AND s.uid=a.uid WHERE a.uid=? OR p.owner=?`,user.id,user.id):[];
 const saved=table=>user?JSON.parse(one('SELECT data FROM '+table+' WHERE uid=?',user.id)?.data||'{}'):{};
 return send({user,projects,records,
 drafts:user?all("SELECT id,json_extract(data,'$.form.title') AS title,updated FROM drafts WHERE uid=? ORDER BY updated DESC",user.id):[],profile:saved('framework_profiles'),settings:saved('framework_settings'),
 favorites:user?all('SELECT ref FROM favorites WHERE uid=? ORDER BY rowid DESC',user.id).map(r=>r.ref):[],
 unread:user?unreadRooms(user.id):[],
 familiar:user?familiarProjects(user.id):[],
 participation:user?[...participation('m.uid=?',user.id),...all('SELECT id,title,role,started,ended,estimated FROM participation_archive WHERE uid=?',user.id)]:[]})}
 if(path==='/api/state'&&req.method==='GET')return send({user,unread:user?all(`SELECT m.pid,count(*) AS n FROM messages m JOIN projects p ON p.id=m.pid LEFT JOIN room_reads r ON r.pid=m.pid AND r.uid=? WHERE m.uid<>? AND m.id>COALESCE(r.mid,0) AND (p.owner=? OR EXISTS(SELECT 1 FROM applications a WHERE a.pid=m.pid AND a.uid=? AND a.status='已加入')) GROUP BY m.pid`,user.id,user.id,user.id,user.id):[],profile:user?JSON.parse(one('SELECT data FROM profiles WHERE uid=?',user.id)?.data||'{}'):null,projects:projectList(user?.id??null),applications:user?all('SELECT a.*,c.skill,u.name,s.data AS snapshot FROM applications a LEFT JOIN submissions s ON s.pid=a.pid AND s.uid=a.uid LEFT JOIN choices c ON c.pid=a.pid AND c.uid=a.uid JOIN users u ON a.uid=u.id JOIN projects p ON p.id=a.pid WHERE a.uid=? OR p.owner=?',user.id,user.id):[]});
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))fail('请求无效',405);
 req.setEncoding('utf8');let body='';const bodyLimit=['/api/framework-publish','/api/draft'].includes(path)?1024*1024:8192;for await(const chunk of req){body+=chunk;if(body.length>bodyLimit)fail('内容太长',413)}const b=JSON.parse(body);
 const field=(key,max)=>{const v=b[key];if(typeof v!=='string'||!v.trim()||v.length>max)fail('请检查填写内容');return v.trim()};
 function issueSession(uid){
 const t=randomBytes(32).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',digest(t),uid,Date.now()+604800000);res.setHeader('Set-Cookie','tl='+t+'; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800'+(process.env.NODE_ENV==='production'&&!demoAccounts?'; Secure':''));return send({ok:true});
 }
 if(path==='/api/register-id'){
 limit('register-id:'+req.socket.remoteAddress,45);
 const name=field('name',40),password=newPasswordHash(b.password),recovery=recoveryCode();
 let number;
 transaction(()=>{
  requireUniqueName(name);
  const uid=Number(run('INSERT INTO users(name,salt,hash) VALUES(?,?,?)',name,password.salt,password.hash).lastInsertRowid);
  number=String(accountOffset+Number(run('INSERT INTO numeric_accounts(uid,recovery_hash) VALUES(?,?)',uid,digest(recovery)).lastInsertRowid));
 });
 return send({number,recovery});
 }
 if(path==='/api/recover-id'){
 const number=field('number',24),name=field('name',40),code=field('recovery',70).toUpperCase().replace(/[\s-]/g,'');
 limit('recover-ip:'+req.socket.remoteAddress,35);limit('recover-id:'+number,8);
 const account=numericAccount(number);
 const submitted=code.match(/^[A-F0-9]{32}$/)?digest(code.match(/.{8}/g).join('-')):'0'.repeat(64);
 if(!account||nameKey(account.name)!==nameKey(name)||!timingSafeEqual(Buffer.from(submitted,'hex'),Buffer.from(account.recovery_hash,'hex')))fail('昵称、编号或恢复码不正确',401);
 const password=newPasswordHash(b.password),recovery=recoveryCode();
 transaction(()=>{
  run('UPDATE users SET hash=?,salt=? WHERE id=?',password.hash,password.salt,account.id);
  run('UPDATE numeric_accounts SET recovery_hash=? WHERE uid=?',digest(recovery),account.id);
  run('DELETE FROM sessions WHERE uid=?',account.id);
 });
 return send({number,recovery});
 }
 if(['/api/code','/api/register','/api/login'].includes(path)){
 const identity=typeof b.email==='string'?b.email.trim():'';
 if(path==='/api/login'&&/^[1-9]\d{5,14}$/.test(identity)){
  const name=field('name',40),password=b.password;
  if(typeof password!=='string'||password.length<8||password.length>128)fail('密码长度须为 8–128 个字符');
  limit('number-login-ip:'+req.socket.remoteAddress,100);limit('number-login:'+identity,20);
  const account=numericAccount(identity),hash=scryptSync(password,account?.salt||'invalid',64);
  if(!account||nameKey(account.name)!==nameKey(name)||!timingSafeEqual(hash,Buffer.from(account.hash,'hex')))fail('昵称、编号或密码不正确',401);
  return issueSession(account.id);
 }
 let email=field('email',254).toLowerCase();
 if(demoAccounts){
  if(path!=='/api/login')fail('此预览仅开放测试账号 001–005',503);
  if(!/^00[1-5]$/.test(email))fail('请输入测试编号 001–005',401);
  email+='@teamlab.test';
 }if(!/^[^\s@<>:,;]+@[^\s@<>:,;]+\.[a-z]+$/i.test(email))fail('邮箱格式错误');
 limit(path+':'+req.socket.remoteAddress,200);limit(path+':'+email,path==='/api/code'?5:20);
 if(path==='/api/code'){
 if(!process.env.SMTP_AUTH_CODE)fail('发信服务尚未配置',503);
 const previous=one('SELECT expires FROM codes WHERE email=?',email);if(previous?.expires>Date.now()+540000)fail('请稍等一分钟再发送',429);
 const code=String(randomInt(1000000)).padStart(6,'0'),salt=randomBytes(24).toString('hex');
 run('INSERT OR REPLACE INTO codes VALUES(?,?,?,?,0)',email,salt,digest(salt+code),Date.now()+600000);
 try{const {default:mailer}=await import('nodemailer');const from=process.env.SMTP_USER;await mailer.createTransport({host:'smtp.163.com',port:465,secure:true,auth:{user:from,pass:process.env.SMTP_AUTH_CODE}}).sendMail({from,to:email,subject:'TeamLab 注册验证码',text:'你的验证码是 '+code+'，10 分钟内有效。'})}catch{run('DELETE FROM codes WHERE email=? AND salt=?',email,salt);fail('邮件发送失败，请检查发信服务',503)}return send({ok:true})}
 const password=b.password;if(typeof password!=='string'||password.length<8||password.length>128)fail('密码长度须为 8–128 个字符');
 if(path==='/api/register'){const name=field('name',40),c=one('SELECT * FROM codes WHERE email=?',email);if(!c||c.expires<Date.now()||c.tries>=5)fail('请重新获取验证码');run('UPDATE codes SET tries=tries+1 WHERE email=?',email);if(c.proof!==digest(c.salt+b.code))fail('验证码错误');if(one('SELECT id FROM users WHERE email=?',email))fail('该邮箱已注册');requireUniqueName(name);const salt=randomBytes(16).toString('hex');run('INSERT INTO users(email,name,salt,hash) VALUES(?,?,?,?)',email,name,salt,scryptSync(password,salt,64).toString('hex'));run('DELETE FROM codes WHERE email=?',email)}
 const u=one('SELECT * FROM users WHERE email=?',email);const hash=scryptSync(password,u?.salt||'invalid',64);if(!u||!timingSafeEqual(hash,Buffer.from(u.hash,'hex')))fail('邮箱或密码错误',401);
 return issueSession(u.id)}
 if(!user)fail('请先登录',401);
 function removeDraft(id){
  if(typeof id!=='string'||!run('DELETE FROM drafts WHERE uid=? AND id=?',user.id,id).changes)
   fail('草稿已更新或删除，请返回我的项目查看最新版本',409);
 }
 if(path==='/api/draft'){
  if(b.action==='read'){
   const row=one('SELECT data FROM drafts WHERE uid=? AND id=?',user.id,field('id',32));
   if(!row)fail('草稿已更新或删除',404);
   return send(JSON.parse(row.data));
  }
  if(b.action==='delete'){removeDraft(b.id);return send({ok:true})}
  const {form,vacancies}=b;
  if(b.action!=='save'||!form||typeof form.title!=='string'||Object.values(form).some(v=>typeof v!=='string')
    ||!Array.isArray(vacancies)||!vacancies.length||vacancies.length>40
    ||vacancies.some(v=>typeof v?.role!=='string'||typeof v.count!=='string'))fail('请检查草稿格式和岗位数量');
  const id=randomBytes(16).toString('hex');
  transaction(()=>{
   if(b.id!==undefined)removeDraft(b.id);
   if(one('SELECT count(*) AS n FROM drafts WHERE uid=?',user.id).n>=30)fail('最多保存 30 份草稿');
   run('INSERT INTO drafts VALUES(?,?,?,?)',id,user.id,JSON.stringify({form,vacancies}),new Date().toISOString());
  });
  return send({id});
 }
 if(path==='/api/logout'){run('DELETE FROM sessions WHERE token=?',digest(token));return send({ok:true})}
 if(path==='/api/profile'){
 const data={...dossier(b),reuse:b.reuse===true},name=field('name',40);
 transaction(()=>{if(user.name!==name)requireUniqueName(name,user.id);run('UPDATE users SET name=? WHERE id=?',name,user.id);run('INSERT OR REPLACE INTO profiles VALUES(?,?)',user.id,JSON.stringify(data))});return send({ok:true})}
 if(path==='/api/favorite'){
 const ref=field('ref',40);if(typeof b.saved!=='boolean')fail('操作无效');
 if(b.saved){
 if(/^USR-\d+$/.test(ref)){
 const project=one('SELECT p.owner,f.data FROM projects p JOIN framework_projects f ON f.pid=p.id WHERE p.id=?',Number(ref.slice(4)));
 if(!project||(JSON.parse(project.data).visibility==='仅团队可见'&&project.owner!==user.id&&!one("SELECT uid FROM applications WHERE pid=? AND uid=? AND status='已加入'",Number(ref.slice(4)),user.id)))fail('项目不存在',404);
 }else if(!/^(CUR|COM|RES|INV)-(0[1-9]|1[0-5])$/.test(ref))fail('项目不存在',404);
 run('INSERT OR IGNORE INTO favorites VALUES(?,?)',user.id,ref);
 }else run('DELETE FROM favorites WHERE uid=? AND ref=?',user.id,ref);
 return send({ok:true})}
 if(path==='/api/framework-profile'){
 const name=field('name',40);const data={...dossier({...b,skills:''}),name,grade:String(b.grade||'').slice(0,60),bio:String(b.bio||'').slice(0,500),experiences:String(b.experiences||'').slice(0,800),skills:strings(b.skills),preferredRoles:strings(b.preferredRoles)};
 transaction(()=>{if(user.name!==name)requireUniqueName(name,user.id);run('UPDATE users SET name=? WHERE id=?',name,user.id);run('INSERT OR REPLACE INTO framework_profiles VALUES(?,?)',user.id,JSON.stringify(data))});return send({ok:true})}
 if(path==='/api/framework-settings'){run('INSERT OR REPLACE INTO framework_settings VALUES(?,?)',user.id,JSON.stringify(b));return send({ok:true})}
 if(path==='/api/framework-publish'){
 const title=field('title',bodyLimit),summary=field('summary',bodyLimit),description=field('description',bodyLimit);
 const current=Number(b.team_size_current),target=Number(b.team_size_target),capacity=target-current;
 if(!Number.isSafeInteger(current)||current<1||!Number.isSafeInteger(target)||capacity<1||capacity>99)fail('请检查团队人数与招募名额');
 let vacancies;
 if(b.vacancies===undefined){
  const legacy=[...new Set(strings(b.role_required))];
  if(!legacy.length||legacy.length>capacity)fail('请填写有效角色');
  vacancies=legacy.map(role=>({role,count:capacity}));
 }else{
  if(!Array.isArray(b.vacancies)||!b.vacancies.length||b.vacancies.length>40)fail('请填写招募角色');
  const names=new Set();
  vacancies=b.vacancies.map(item=>{
   const role=typeof item?.role==='string'?item.role.trim():'',count=item?.count;
   if(!role||!Number.isInteger(count)||count<1||count>99||names.has(role.toLowerCase()))fail('请检查角色名称、重复角色和人数');
   names.add(role.toLowerCase());return {role,count};
  });
  if(vacancies.reduce((n,item)=>n+item.count,0)!==capacity)fail('角色名额合计与总人数不一致');
 }
 if(!validDate(b.deadline))fail('请填写有效截止日期');
 const {draftId,timing:inputs,contact='',bio='',...metadata}=b;
 const timing=inputs===undefined?null:schedule({...inputs,closes:b.deadline});
 if(typeof contact!=='string'||contact.length>120||typeof bio!=='string'||bio.length>500)fail('请检查队长资料长度');
 const data={...metadata,team_size_current:current,team_size_target:target,title,summary,description,role_required:vacancies.map(r=>r.role),skill_required:strings(b.skill_required)};
 if(timing)data.time_commitment=timing[5]+' '+timing[4]+' 小时';
 function signature(value){
  return JSON.stringify([value.title,value.summary,value.description,value.project_type,value.subject_domain,value.task_type,value.role_required,value.vacancies??null,value.skill_required,value.team_size_current,value.team_size_target,value.time_commitment,value.deadline,value.source,value.visibility]);
 }
 let pid;
 transaction(()=>{
 if(draftId!==undefined)removeDraft(draftId);
 const repeated=all(`SELECT p.id,f.data,t.start,t.end,t.opens,t.closes,t.hours,t.period,i.contact,i.bio FROM projects p
   JOIN framework_projects f ON f.pid=p.id LEFT JOIN schedules t ON t.pid=p.id LEFT JOIN captain_info i ON i.pid=p.id
   WHERE p.owner=? AND p.title=? AND json_extract(f.data,'$.created_at')>=?`,user.id,title,new Date(Date.now()-120000).toISOString())
   .find(row=>signature(JSON.parse(row.data))===signature(data)
     && JSON.stringify(row.start?[row.start,row.end,row.opens,row.closes,row.hours,row.period]:null)===JSON.stringify(timing)
     && (row.contact??'')===contact.trim()&&(row.bio??'')===bio.trim());
 if(repeated){pid=repeated.id;return;}
 const stamp=new Date().toISOString();data.created_at=stamp;data.updated_at=stamp;
 pid=Number(run('INSERT INTO projects(owner,title,detail) VALUES(?,?,?)',user.id,title,description).lastInsertRowid);
 run('INSERT INTO framework_projects VALUES(?,?)',pid,JSON.stringify(data));
 if(timing)run('INSERT INTO schedules VALUES(?,?,?,?,?,?,?)',pid,...timing);
 if(contact.trim()||bio.trim())run('INSERT INTO captain_info VALUES(?,?,?)',pid,contact.trim(),bio.trim());
 for(const {role,count} of vacancies)run('INSERT INTO recruitment VALUES(?,?,?)',pid,role,count);
 });return send({ok:true,pid})}
 if(path==='/api/project'){
 const timing=schedule(b);const title=field('title',80),detail=field('detail',2000);
 const roles=b.roles;if(!Array.isArray(roles)||!roles.length||roles.length>20)fail('请填写 1 至 20 项技能需求');
 const names=new Set();
 for(const r of roles){
 if(!r||typeof r.skill!=='string'||!r.skill.trim()||r.skill.length>60||!Number.isInteger(r.slots)||r.slots<1||r.slots>99)fail('请填写技能和 1 至 99 人的名额');
 r.skill=r.skill.trim();if(names.has(r.skill.toLowerCase()))fail('请合并重复技能');names.add(r.skill.toLowerCase());
 }
 const contact=b.contact??'',bio=b.bio??'';
 if(typeof contact!=='string'||contact.length>120||typeof bio!=='string'||bio.length>500)fail('请检查队长资料长度');
 transaction(()=>{const pid=Number(run('INSERT INTO projects(owner,title,detail) VALUES(?,?,?)',user.id,title,detail).lastInsertRowid);
 run("INSERT INTO schedules VALUES(?,?,?,?,?,?,?)",pid,...timing);if(b.category){if(!categoryNames.includes(b.category))fail('请选择项目类别');run('INSERT INTO categories VALUES(?,?)',pid,b.category)}
 for(const role of roles)run('INSERT INTO recruitment VALUES(?,?,?)',pid,role.skill,role.slots);
 run('INSERT INTO captain_info VALUES(?,?,?)',pid,contact.trim(),bio.trim())});return send({ok:true})}
 const p=one('SELECT * FROM projects WHERE id=?',Number(b.pid));if(!p)fail('项目不存在',404);
 if(path==='/api/delete'){if(user.id!==p.owner)fail('仅发布者可删除项目',403);transaction(()=>{
 const members=participation('m.pid=?',p.id),now=new Date().toISOString();
 for(const member of members){
   const end=member.ended&&member.ended<now.slice(0,10)?member.ended:now;
   run('INSERT INTO participation_archive(uid,title,role,started,ended,estimated) VALUES(?,?,?,?,?,?)',member.uid,p.title,member.role,member.started,end,member.estimated);
   for(const other of members)if(member.uid!==other.uid)run('INSERT OR IGNORE INTO teammate_archive VALUES(?,?)',member.uid,other.uid);
 }
 run('DELETE FROM favorites WHERE ref=?','USR-'+p.id);
 for(const table of ['joined_dates','framework_projects','files','room_reads','messages','schedules','choices','submissions','applications','categories','captain_info','recruitment'])run('DELETE FROM '+table+' WHERE pid=?',p.id);run('DELETE FROM projects WHERE id=?',p.id)});return send({ok:true})}
 if(path==='/api/apply'){recruitmentOpen(p.id);checkFrameworkRecruitment(p.id,user.id);if(p.owner===user.id)fail('你是项目发起人');transaction(()=>{
 if(one('SELECT uid FROM applications WHERE pid=? AND uid=?',p.id,user.id))fail('你已申请过该项目');
 if(one('SELECT pid FROM recruitment WHERE pid=?',p.id)){
 const skill=field('skill',body.length);if(!one('SELECT pid FROM recruitment WHERE pid=? AND skill=?',p.id,skill))fail('请选择有效岗位');
 if(full(p.id,skill))fail('该岗位名额已满');run('INSERT INTO choices VALUES(?,?,?)',p.id,user.id,skill)}
 const snapshot={...dossier(b),strength:field('strength',400),createdAt:new Date().toISOString()};
 run('INSERT INTO submissions VALUES(?,?,?)',p.id,user.id,JSON.stringify(snapshot));
 run("INSERT INTO applications VALUES(?,?,'待审核')",p.id,user.id)})}
 else if(path==='/api/withdraw'){if(!run("UPDATE applications SET status='已撤回' WHERE pid=? AND uid=? AND status='待审核'",p.id,user.id).changes)fail('只有自己的待审核申请可以撤回')}
 else if(path==='/api/review'){
 if(p.owner!==user.id)fail('仅发起人可审核',403);if(!['已加入','已拒绝'].includes(b.status))fail('状态无效');
 transaction(()=>{const uid=Number(b.uid),choice=one('SELECT skill FROM choices WHERE pid=? AND uid=?',p.id,uid);
 if(b.status==='已加入'){recruitmentOpen(p.id);checkFrameworkRecruitment(p.id,uid);}if(b.status==='已加入'&&choice&&full(p.id,choice.skill))fail('该岗位名额已满');
 if(!run("UPDATE applications SET status=? WHERE pid=? AND uid=? AND status='待审核'",b.status,p.id,uid).changes)fail('该申请已处理或不存在');if(b.status==='已加入')run('INSERT OR IGNORE INTO joined_dates VALUES(?,?,?)',p.id,uid,new Date().toISOString())})}
 else if(['/api/chat','/api/messages','/api/studio'].includes(path)){if(p.owner!==user.id&&!one("SELECT uid FROM applications WHERE pid=? AND uid=? AND status='已加入'",p.id,user.id))fail('仅成员可访问',403);if(path==='/api/studio'){run('INSERT OR REPLACE INTO room_reads VALUES(?,?,(SELECT COALESCE(MAX(id),0) FROM messages WHERE pid=?))',p.id,user.id,p.id);return send({members:all(`SELECT u.id,u.name,'队长' AS role FROM users u WHERE id=? UNION ALL SELECT u.id,u.name,COALESCE(c.skill,'成员') FROM applications a JOIN users u ON u.id=a.uid LEFT JOIN choices c ON c.pid=a.pid AND c.uid=a.uid WHERE a.pid=? AND a.status='已加入'`,p.owner,p.id),messages:all('SELECT m.id,m.uid,u.name,m.body,f.name AS filename FROM messages m LEFT JOIN files f ON f.mid=m.id JOIN users u ON u.id=m.uid WHERE m.pid=? ORDER BY m.id',p.id)})}
 if(path==='/api/chat')run('INSERT INTO messages(pid,uid,body) VALUES(?,?,?)',p.id,user.id,field('body',1200));return send(all('SELECT u.name,m.body FROM messages m JOIN users u ON u.id=m.uid WHERE m.pid=? ORDER BY m.id',p.id))}
 else fail('接口不存在',404);send({ok:true})
 }catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.status?e.message:'服务暂时不可用'}))}
}).listen(Number(process.env.PORT||8080),process.env.HOST||'0.0.0.0',function(){console.log(this.address().port)});
