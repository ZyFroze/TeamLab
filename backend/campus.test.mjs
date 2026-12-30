import {spawn} from 'node:child_process';import {once} from 'node:events';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'campus-')),p=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,DATA_DIR:dir,PORT:'0',HOST:'127.0.0.1'}});try{const [buf]=await once(p.stdout,'data'),url='http://127.0.0.1:'+Number(buf)+'/api/',db=new DatabaseSync(join(dir,'campus.db'));for(const id of [1,2,3]){db.prepare('insert into users(id,name) values(?,?)').run(id,'学生'+id);db.prepare('insert into sessions values(?,?,?)').run(createHash('sha256').update(String(id).repeat(64)).digest('hex'),id,Date.now()+60000)}
const cookie=id=>'tl='+String(id).repeat(64);
async function req(k,id,b,status=200){const r=await fetch(url+k,{method:b?'POST':'GET',headers:{cookie:cookie(id),'content-type':'application/json'},body:b?JSON.stringify(b):undefined});const v=await r.json();assert.equal(r.status,status,k+JSON.stringify(v));return v}
const project={title:'地图',detail:'调研',period:'每周',hours:4,start:'2026-01-01',end:'2099-12-31',opens:'2025-01-01',closes:'2099-01-01',roles:[{skill:'调研',slots:2}]};await req('project',1,{...project,closes:'2020-01-01'},400);await req('project',1,project);await req('apply',2,{pid:1,skill:'调研',strength:'访谈'});await req('state',1);await req('review',1,{pid:1,uid:2,status:'已加入'});await req('chat',1,{pid:1,body:'开工'});const r=await fetch(url+'file?pid=1&name=notes.txt',{method:'POST',headers:{cookie:cookie(1),'content-type':'application/octet-stream'},body:'hello'});assert.equal(r.status,200);assert.equal((await req('state',2)).unread[0].n,2);const room=await req('studio',2,{pid:1});assert.equal(room.messages[1].filename,'notes.txt');assert.equal((await req('state',2)).unread.length,0);const file='file?id='+room.messages[1].id;await req(file,3,null,403);assert.equal(await (await fetch(url+file,{headers:{cookie:cookie(2)}})).text(),'hello');await req('delete',2,{pid:1},403);await req('delete',1,{pid:1});await req(file,2,null,404);assert.equal((await req('state',1)).projects.length,0);await req('framework-profile',2,{name:'学生2',skills:['Python'],preferredRoles:['前端']});assert.deepEqual((await req('framework',2)).profile.skills,['Python']);
const draft={title:'框架项目',summary:'项目摘要',description:'较长说明'.repeat(3000),subject_domain:'自定义交互设计',task_type:'自定义原型评估',vacancies:[{role:'前端',count:1},{role:'设计',count:2}],deadline:'2099-01-01',role_required:['前端'],skill_required:['Python'],team_size_current:1,team_size_target:4};
const duplicates=await Promise.all([req('framework-publish',1,draft),req('framework-publish',1,{...draft,created_at:'retry'})]);assert.equal(duplicates[0].pid,duplicates[1].pid);
const framework=await req('framework',2), pid=framework.projects[0].id;assert.equal(framework.projects[0].metadata.title,'框架项目');assert.equal(framework.projects[0].metadata.subject_domain,'自定义交互设计');assert.equal(framework.projects[0].metadata.description.length,12000);assert.deepEqual(framework.projects[0].roles.map(r=>r.slots),[1,2]);
await req('favorite',2,{ref:'USR-'+pid,saved:true});await req('favorite',2,{ref:'CUR-01',saved:true});assert.deepEqual((await req('framework',2)).favorites,['CUR-01','USR-'+pid]);assert.deepEqual((await req('framework',1)).favorites,[]);await req('favorite',2,{ref:'CUR-01',saved:false});
await req('apply',2,{pid,skill:'前端',strength:'能完成前端工作'});assert.equal((await req('framework',1)).records[0].status,'待审核');assert.equal((await req('framework',3)).records.length,0);
await req('studio',2,{pid},403);await req('review',1,{pid,uid:2,status:'已加入'});await req('apply',3,{pid,skill:'前端',strength:'申请已满岗位'},400);await req('apply',3,{pid,skill:'设计',strength:'申请另一个岗位'});await req('chat',2,{pid,body:'大家好'});assert.deepEqual((await req('framework',1)).unread,[{pid,n:1}]);assert.deepEqual((await req('framework',3)).unread,[]);
assert.equal((await req('studio',1,{pid})).messages[0].body,'大家好');assert.deepEqual((await req('framework',1)).unread,[]);
const report=(await req('framework',2)).participation.find(row=>row.pid===pid);assert.equal(report.role,'前端');assert.match(report.started,/^\d{4}-/);assert.equal((await req('framework',3)).participation.length,0);
assert.ok((await req('framework',2)).familiar.some(row=>row.pid===pid&&row.count===1));
await req('delete',2,{pid},403);await req('delete',1,{pid});assert.equal((await req('framework',1)).projects.length,0);const after=await req('framework',2);assert.deepEqual(after.favorites,[]);assert.ok(after.participation.some(row=>row.title==='框架项目'&&row.ended));const first=await req('register-id',0,{name:'Test 用户',password:'Example123'});
assert.equal(first.number,'100001');assert.match(first.recovery,/^[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/);
await req('register-id',0,{name:'ＴＥＳＴ 用户',password:'Example123'},409);
const next=await req('register-id',0,{name:'另一个昵称',password:'Example123'});
assert.equal(next.number,'100002');
const p1=await fetch(url+'login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Test 用户',email:first.number,password:'Example123'})});
assert.equal(p1.status,200);
const firstCookie=p1.headers.get('set-cookie').split(';')[0];
assert.equal((await (await fetch(url+'framework',{headers:{cookie:firstCookie}})).json()).user.accountNumber,first.number);
await req('login',0,{email:first.number,name:'另一个昵称',password:'Example123'},401);
await req('framework-profile',1,{name:'Test 用户',skills:[],preferredRoles:[]},409);
const restored=await req('recover-id',0,{number:first.number,name:'Test 用户',recovery:first.recovery,password:'Changed456'});
assert.notEqual(restored.recovery,first.recovery);
assert.equal((await (await fetch(url+'framework',{headers:{cookie:firstCookie}})).json()).user,undefined);
await req('login',0,{email:first.number,name:'Test 用户',password:'Example123'},401);
await req('login',0,{email:first.number,name:'Test 用户',password:'Changed456'});
await req('recover-id',0,{number:first.number,name:'Test 用户',recovery:first.recovery,password:'Changed789'},401);
const signedIn = await fetch(url+'login', {
  method:'POST', headers:{'content-type':'application/json'},
  body:JSON.stringify({name:'Test 用户',email:first.number,password:'Changed456'}),
});
assert.equal(signedIn.status,200);
const freshCookie = signedIn.headers.get('set-cookie').split(';')[0];
await fetch(url+'logout', {method:'POST', headers:{cookie:freshCookie,'content-type':'application/json'},body:'{}'});
assert.equal((await (await fetch(url+'framework',{headers:{cookie:freshCookie}})).json()).user,undefined);

const scheduled = {
  ...draft, title:'带时间节点的项目', contact:'teamlab@example.invalid', bio:'负责招募与协调',
  timing:{start:'2026-01-01',end:'2099-12-31',opens:'2098-01-01',period:'每天',hours:2},
};
await req('framework-publish',1,{...scheduled,deadline:'2099-02-29'},400);
await req('framework-publish',1,{...scheduled,timing:{...scheduled.timing,hours:25}},400);
const future = await req('framework-publish',1,scheduled);
assert.equal((await req('framework-publish',1,scheduled)).pid,future.pid);
await req('apply',2,{pid:future.pid,skill:'前端',strength:'能完成前端工作'},400);
const open = await req('framework-publish',1,{...scheduled,timing:{...scheduled.timing,opens:'2025-01-01'}});
assert.notEqual(future.pid,open.pid);
for (const endpoint of ['framework','state']) {
  const visible = (await req(endpoint,2)).projects.find(row=>row.id===open.pid);
  assert.equal(visible.contact,null);
  assert.equal(visible.bio,scheduled.bio);
  assert.equal(visible.start,scheduled.timing.start);
  assert.equal(visible.end,scheduled.timing.end);
  assert.ok(!JSON.stringify(visible).includes(scheduled.contact));
  assert.equal((await req(endpoint,1)).projects.find(row=>row.id===open.pid).contact,scheduled.contact);
}
await req('apply',2,{pid:open.pid,skill:'前端',strength:'能完成前端工作'});
assert.equal((await req('framework',2)).projects.find(row=>row.id===open.pid).contact,null);
await req('review',1,{pid:open.pid,uid:2,status:'已加入'});
assert.equal((await req('framework',2)).projects.find(row=>row.id===open.pid).contact,scheduled.contact);
{
const draft={action:'save',form:{title:'未完成',contact:'私密'},vacancies:[{role:'',count:'1'}]};
await req('draft',0,draft,401);
const saved=await req('draft',1,draft);
assert.equal((await req('framework',1)).drafts[0].title,'未完成');
assert.deepEqual((await req('framework',2)).drafts,[]);
await req('draft',2,{action:'read',...saved},404);
await req('draft',2,{action:'delete',...saved},409);
await req('draft',2,{...draft,...saved},409);
await req('framework-publish',2,{...scheduled,draftId:saved.id},409);
const latest=await req('draft',1,{...draft,...saved});
await req('draft',1,{...draft,...saved},409);
await req('framework-publish',1,{...scheduled,draftId:latest.id,deadline:''},400);
assert.equal((await req('draft',1,{action:'read',...latest})).form.contact,'私密');
const posted=await req('framework-publish',1,{...scheduled,title:'草稿转正',draftId:latest.id});
assert.deepEqual((await req('framework',1)).drafts,[]);
assert.ok(!('draftId' in (await req('framework',1)).projects.find(p=>p.id===posted.pid).metadata));
await req('draft',1,{action:'delete',...await req('draft',1,draft)});
}
const teamOnly=await req('framework-publish',1,{...scheduled,visibility:'仅团队可见'});
for(const endpoint of ['framework','state']){
 for(const id of [0,1,2])assert.equal((await req(endpoint,id)).projects.some(p=>p.id===teamOnly.pid),id===1);
}
await req('review',3,{pid:open.pid,uid:2,status:'已拒绝'},403);
db.close();console.log('通过')}
finally{p.kill()}
