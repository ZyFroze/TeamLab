import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PropsWithChildren } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, useApp } from "./AppContext";

export function AccountGate({children}:PropsWithChildren){
 const {user,ready}=useApp();
 if(user)return children;
 return <div className="container page"><p>{ready?"登录后即可使用此功能。":"正在连接账号服务…"}</p><Link to="/account" className="button button-primary">登录 / 注册</Link></div>;
}
type AccountMode = "login" | "register" | "recover";
type IssuedAccount = {number:string;recovery:string;name:string;reset:boolean};

export function AccountPage() {
 const {user, refresh} = useApp();
 const navigate = useNavigate();
 const [mode,setMode] = useState<AccountMode>("login");
 const [identity,setIdentity] = useState("");
 const [nickname,setNickname] = useState("");
 const [issued,setIssued] = useState<IssuedAccount>();
 const [feedback,setFeedback] = useState("");
 const [copyStatus,setCopyStatus] = useState("");
 const [busy,setBusy] = useState(false);
 const submitLock=useRef(false);
 const numericLogin=/^[1-9]\d{5,14}$/.test(identity.trim());

 function switchMode(next:AccountMode){
  setMode(next);
  setFeedback("");
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(submitLock.current)return;
  const data=Object.fromEntries(new FormData(event.currentTarget));
  submitLock.current=true;
  setBusy(true);setFeedback("");
  try{
   if(mode==="login"){
    await api("login",data);
    await refresh();
    navigate("/",{replace:true});
   }else{
    const result=await api<Omit<IssuedAccount,"name"|"reset">>(mode==="register"?"register-id":"recover-id",data);
    setIssued({...result,name:nickname.trim(),reset:mode==="recover"});
    if(mode==="recover")await refresh();
   }
  }catch(error){setFeedback((error as Error).message);}
  finally{submitLock.current=false;setBusy(false);}
 }
 async function logout(){
  setBusy(true);setFeedback("");
  try{await api("logout",{});await refresh();}
  catch(error){setFeedback((error as Error).message);}
  finally{setBusy(false);}
 }
 async function copy(value:string,id:string,label:string){
  try{await navigator.clipboard.writeText(value);setCopyStatus(label+"已复制。");}
  catch{
   const input=document.getElementById(id) as HTMLInputElement|null;
   input?.focus();input?.select();
   setCopyStatus("已选中"+label+"，请使用浏览器的复制功能。");
  }
 }

 return <div className="container page account-page">
  <section className="account-card" aria-labelledby="account-title">
   <div className="account-heading">
    <h1 id="account-title">{issued ? issued.reset?"密码已重设":"账号已创建" : user ? "TeamLab 账号" : mode==="register"?"创建账号":mode==="recover"?"重设密码":"欢迎回到 TeamLab"}</h1>
    <p>{issued?"请保存账号编号和恢复码。":user?"已登录为 "+user.name:mode==="register"?"设置唯一昵称和密码，系统会自动分配数字编号。":mode==="recover"?"请填写注册时保存的恢复码和新密码。":"用账号编号、昵称和密码登录。"}</p>
   </div>
   {issued ? <div className="account-issued">
    <label className="field"><span>昵称</span><input readOnly value={issued.name}/></label>
    <div className="verification-fields">
     <label className="field"><span>账号编号</span><input readOnly id="issued-number" value={issued.number}/></label>
     <button type="button" className="button button-secondary" onClick={()=>void copy(issued.number,"issued-number","账号编号")}>复制编号</button>
    </div>
    <div className="verification-fields">
     <label className="field"><span>恢复码</span><input readOnly id="issued-recovery" value={issued.recovery}/></label>
     <button type="button" className="button button-secondary" onClick={()=>void copy(issued.recovery,"issued-recovery","恢复码")}>复制恢复码</button>
    </div>
    <p className="account-recovery-note">恢复码只在这里显示一次。忘记密码时可以用它重设密码，请勿分享。</p>
    {copyStatus&&<p role="status">{copyStatus}</p>}
    <button className="button button-primary account-submit" onClick={()=>{setIdentity(issued.number);setNickname(issued.name);setIssued(undefined);setCopyStatus("");switchMode("login");}}>去登录</button>
   </div> : user ? <>
    {user.accountNumber&&<p>账号编号 <strong>{user.accountNumber}</strong></p>}
    <div className="account-actions"><Link className="button button-primary" to="/profile">进入个人中心</Link><button className="button" disabled={busy} onClick={()=>void logout()}>退出登录</button></div>
   </> : <>
    <div className="account-switch" role="group" aria-label="账号操作">
     <button type="button" aria-pressed={mode==="login"} disabled={busy} onClick={()=>switchMode("login")}>登录</button>
     <button type="button" aria-pressed={mode==="register"} disabled={busy} onClick={()=>switchMode("register")}>注册</button>
    </div>
    <form className="account-form" key={mode} onSubmit={submit}>
     {mode==="login"&&<label className="field"><span>账号编号或旧邮箱</span><input required name="email" maxLength={254} autoComplete="username" placeholder="例如 100001" value={identity} onChange={e=>setIdentity(e.target.value)}/></label>}
     {mode==="recover"&&<label className="field"><span>账号编号</span><input required name="number" inputMode="numeric" pattern="[1-9][0-9]{5,14}" value={identity} onChange={e=>setIdentity(e.target.value)}/></label>}
     {(mode!=="login"||numericLogin)&&<label className="field"><span>昵称</span><input required name="name" maxLength={40} autoComplete="nickname" value={nickname} onChange={e=>setNickname(e.target.value)}/></label>}
     {mode==="recover"&&<label className="field"><span>恢复码</span><input required name="recovery" maxLength={70} autoComplete="off" spellCheck={false}/></label>}
     <label className="field"><span>{mode==="recover"?"新密码":"密码"}</span><input required name="password" type="password" minLength={8} maxLength={128} autoComplete={mode==="login"?"current-password":"new-password"}/></label>
     {mode!=="login"&&<small>密码需要 8 至 128 个字符。</small>}
     {feedback&&<p className="account-error" role="alert">{feedback}</p>}
     <button className="button button-primary account-submit" disabled={busy}>{busy?"正在提交…":mode==="register"?"创建账号":mode==="recover"?"重设密码":"登录"}</button>
    </form>
    {mode==="login"&&<button className="button button-secondary account-recover" type="button" disabled={busy} onClick={()=>{if(!numericLogin)setIdentity("");switchMode("recover");}}>忘记密码</button>}
   </>}
   {user&&!issued&&feedback&&<p className="account-error" role="alert">{feedback}</p>}
  </section>
 </div>;
}

type Room = {
 members: {id:number;name:string;role:string}[];
 messages: {id:number;uid:number;name:string;body:string;filename?:string}[];
};
const maxFileSize = 16 * 1024 * 1024;
function Avatar({name,variant=""}:{name:string;variant?:string}) {
 return <span className={"lab-avatar "+variant} aria-hidden="true">{Array.from(name.trim())[0] ?? "·"}</span>;
}

export function LabPage() {
 return <AccountGate><LabWorkspace /></AccountGate>;
}

function LabWorkspace() {
 const {userProjects,ownedProjectIds,applications,unread} = useApp();
 const [params,setParams] = useSearchParams();
 const [search,setSearch] = useState("");
 const [showRooms,setShowRooms] = useState(false);
 const rooms = userProjects.filter(p=>ownedProjectIds.includes(p.content_id) ||
  applications.some(a=>a.projectId===p.content_id&&a.status==="approved"));
 const active = rooms.find(p=>p.content_id===params.get("project")) ?? rooms[0];
 const filtered = rooms.filter(p=>p.title.toLowerCase().includes(search.trim().toLowerCase()));

 return <div className="container page lab-page">
  <div className="lab-page-title"><h1>团队群聊</h1><p>选择项目，和队友讨论进度、收发文件。</p></div>
  {!active ? <div className="lab-empty"><h2>还没有可加入的群聊</h2><p>发起招募或申请通过后，即可进入团队群聊。</p><Link className="button button-primary" to="/discover">找项目</Link></div> :
   <div className={"lab-workspace"+(showRooms?" lab-show-rooms":"")}>
    <aside className="lab-rooms" aria-label="项目会话">
     <div className="lab-rooms-heading"><h2>会话 <span>{rooms.length}</span></h2><button className="lab-mobile lab-icon-button" type="button" onClick={()=>setShowRooms(false)}>返回聊天</button></div>
     <label className="lab-search"><span className="sr-only">搜索会话</span><input placeholder="搜索项目会话" type="search" value={search} onChange={e=>setSearch(e.target.value)} /></label>
     <nav className="lab-room-list" aria-label="切换项目群聊">
      {filtered.map(p=><button key={p.content_id} type="button" className="lab-room" aria-current={active.content_id===p.content_id?"true":undefined} onClick={()=>{setParams({project:p.content_id});setShowRooms(false);}}>
       <Avatar name={p.title} variant="lab-project-avatar"/><span><strong>{p.title}</strong><small>{ownedProjectIds.includes(p.content_id)?"我发起的项目":"我加入的项目"}</small></span>{p.content_id!==active.content_id&&unread.find(room=>room.pid===Number(p.content_id.slice(4)))?.n ? <i className="nav-notice" aria-label="有未读消息" /> : null}
      </button>)}
      {!filtered.length&&<p className="lab-muted">没有匹配的会话。</p>}
     </nav>
    </aside>
    <LabChat key={active.content_id} pid={Number(active.content_id.slice(4))} title={active.title} openRooms={()=>setShowRooms(true)} />
   </div>}
 </div>;
}

function LabChat({pid,title,openRooms}:{pid:number;title:string;openRooms:()=>void}) {
 const {user} = useApp();
 const [room,setRoom] = useState<Room>();
 const [message,setMessage] = useState("");
 const [files,setFiles] = useState<File[]>([]);
 const [feedback,setFeedback] = useState("");
 const [connection,setConnection] = useState("");
 const [busy,setBusy] = useState(false);
 const [showMembers,setShowMembers] = useState(false);
 const [newBelow,setNewBelow] = useState(false);
 const thread = useRef<HTMLDivElement>(null);
 const picker = useRef<HTMLInputElement>(null);
 const pinned = useRef(true);
 const sending = useRef(false);
 const refresh = useRef<()=>Promise<void>>(async()=>{});

 useEffect(()=>{
  let active=true, pending=false;
  async function load() {
   if (pending || !active) return;
   pending=true;
   try {
    const next=await api<Room>("studio",{pid});
    if(active){setRoom(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setConnection("");}
   } catch {
    if(active)setConnection("连接暂时中断，正在重试");
   } finally {pending=false;}
  }
  refresh.current=load;
  void load();
  const timer=window.setInterval(()=>{if(!document.hidden)void load();},3000);
  return ()=>{active=false;window.clearInterval(timer);};
 },[pid]);

 const lastMessage = room?.messages.at(-1)?.id;
 useLayoutEffect(()=>{
  if(lastMessage===undefined)return;
  const list=thread.current;
  if(!list)return;
  if(pinned.current){list.scrollTop=list.scrollHeight;setNewBelow(false);}
  else setNewBelow(true);
 },[lastMessage]);
 function scrollToLatest() {
  const list=thread.current;
  if(list)list.scrollTop=list.scrollHeight;
  pinned.current=true;
  setNewBelow(false);
 }

 function stage(incoming:FileList|null) {
  if(!incoming||sending.current)return;
  const valid=Array.from(incoming).filter(f=>f.size>0&&f.size<=maxFileSize);
  setFiles(current=>[...current,...valid]);
  setFeedback(valid.length===incoming.length?"":"空文件或超过 16 MB 的文件未添加。");
 }

 async function send() {
  const body=message.trim();
  if(sending.current||(!body&&!files.length))return;
  sending.current=true;setBusy(true);setFeedback("");
  try {
   if(body){await api("chat",{pid,body});setMessage("");}
   for(const file of files){
    // 离线预览禁止发送附件的判断由 OpenAI Codex（GPT-6 系列）辅助生成。
    if(location.protocol==="file:")throw Error("离线预览不发送文件");
    const result=await fetch("/api/file?"+new URLSearchParams({pid:String(pid),name:file.name}),{
     method:"POST",headers:{"Content-Type":"application/octet-stream"},body:file,
    });
    if(!result.ok)throw Error((await result.json().catch(()=>null))?.error||"文件上传失败");
    setFiles(remaining=>remaining.filter(item=>item!==file));
   }
  } catch(error){setFeedback((error as Error).message+"。未发送的内容已保留。");}
  finally {
   pinned.current=true;void refresh.current();
   sending.current=false;setBusy(false);
  }
 }

 return <>
  <section className="lab-chat" aria-label="团队聊天">
   <header className="lab-chat-heading">
    <button className="lab-mobile lab-icon-button" type="button" onClick={openRooms}>‹ 会话</button>
    <Avatar name={title} variant="lab-project-avatar"/>
    <div className="lab-chat-title"><h2>{title}</h2><p>{connection|| (room ? room.members.length+" 位成员" : "正在连接群聊…")}</p></div>
    <button className="lab-icon-button lab-mobile" type="button" aria-expanded={showMembers} onClick={()=>setShowMembers(!showMembers)}>成员</button>
   </header>
   <div className="lab-conversation">
    <div ref={thread} className="lab-thread" role="log" aria-label="聊天记录" onScroll={e=>{
     const list=e.currentTarget;
     pinned.current=list.scrollHeight-list.clientHeight-list.scrollTop<48;
     if(pinned.current)setNewBelow(false);
    }}>
     {room&&!room.messages.length&&<div className="lab-chat-empty">会话已就绪。和队友打个招呼吧。</div>}
     {room?.messages.map(m=>{
      const own=m.uid===user?.id;
      return <div key={m.id} className={"lab-message"+(own?" lab-message-own":"")}>
       <Avatar name={m.name} variant={own?"lab-self-avatar":""}/>
       <div className="lab-message-content"><small>{m.name}</small>
        {m.filename ? <a className="lab-file-card" download href={"/api/file?id="+m.id}><span className="lab-file-icon" aria-hidden="true">↓</span><span><b>{m.filename}</b><small>下载附件</small></span></a> : <p>{m.body}</p>}
       </div>
      </div>;
     })}
    </div>
    {newBelow&&<button type="button" className="lab-jump" onClick={scrollToLatest}>查看最新消息 ↓</button>}
   </div>
   <form className="lab-composer" onSubmit={e=>{e.preventDefault();void send();}}
    onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();stage(e.clipboardData.files);}}}
    onDragOver={e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();}}
    onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();stage(e.dataTransfer.files);}}}>
    {files.length>0&&<ul className="lab-file-queue" aria-label="待发送附件">{files.map((file,i)=><li key={i}><span>{file.name}</span><button type="button" disabled={busy} aria-label={"移除 "+file.name} onClick={()=>setFiles(items=>items.filter((_,index)=>index!==i))}>×</button></li>)}</ul>}
    <textarea aria-label="输入消息" placeholder="输入消息，或粘贴和拖入附件" value={message} maxLength={1200} rows={2} disabled={busy} onChange={e=>setMessage(e.target.value)}
     onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&!e.repeat){e.preventDefault();void send();}}}/>
    <div className="lab-composer-actions">
     <input ref={picker} hidden type="file" multiple onChange={e=>{stage(e.target.files);e.target.value="";}} />
     <button className="lab-icon-button" type="button" disabled={busy} onClick={()=>picker.current?.click()}>＋ 附件</button>
     <span className="lab-compose-hint">附件 ≤ 16 MB · Enter 发送 · Shift + Enter 换行</span>
     <button className="button button-primary button-small" disabled={busy||(!message.trim()&&!files.length)}>{busy?"发送中…":files.length&&!message.trim()?"发送文件":"发送"}</button>
    </div>
    {feedback&&<p className="lab-feedback" role="alert">{feedback}</p>}
   </form>
  </section>
  <aside className={"lab-members"+(showMembers?" lab-members-open":"")} aria-label="团队成员">
   <div className="lab-rooms-heading"><h2>群成员 <span>{room?.members.length ?? 0}</span></h2><button type="button" className="lab-mobile lab-icon-button" onClick={()=>setShowMembers(false)}>关闭</button></div>
   <ul>{room?.members.map(member=><li key={member.id}><Avatar name={member.name} /><div><strong>{member.name}</strong><small>{member.role}</small></div></li>)}</ul>
  </aside>
 </>;
}
