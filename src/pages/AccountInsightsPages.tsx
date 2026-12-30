import { useState } from "react";
import { Link } from "react-router-dom";
import { FavoriteButton, PageHeader, StatusPill } from "../components";
import { useApp } from "../AppContext";
import { chinaDay, deadlineText } from "../projectInsights";

export function FavoritesPage() {
 const {favorites,allProjects} = useApp();
 const projects=favorites.flatMap(ref=>allProjects.filter(p=>p.content_id===ref));
 const today=chinaDay();
 return <div className="container page">
  <PageHeader title="我的收藏" description="集中查看感兴趣的招募、剩余名额和截止日期。"/>
  {!projects.length?<section className="insight-empty panel"><h2>还没有收藏</h2><p>在项目卡片或详情页点「收藏」即可添加。</p><Link to="/discover" className="button button-primary">找项目</Link></section>:
   <div className="favorite-list">{projects.map(p=>{
    const closed=!!p.deadline&&p.deadline<today;
    return <article className="panel favorite-item" key={p.content_id}>
     <header><span>{p.project_type}</span><StatusPill status={closed?"已关闭":p.recruitment_status}/></header>
     <h2><Link to={"/projects/"+p.content_id}>{p.title}</Link></h2>
     <div className="favorite-meta"><strong>{deadlineText(p.deadline,today)}</strong>{p.team_size_target!==null&&<span>团队 {p.team_size_current??0}/{p.team_size_target} 人</span>}</div>
     {p.vacancies?.length?<ul>{p.vacancies.map(v=><li key={v.role}>{v.role} · {closed?"已截止":v.count-(v.recruited??0)+" 个空位"}</li>)}</ul>:null}
     <FavoriteButton project={p}/>
    </article>;
   })}</div>}
 </div>;
}

const monthLabels=Array.from({length:12},(_,i)=>i+1+"月");
const asDay=(value:string|null)=>value?.slice(0,10)||"";
export function YearReviewPage() {
 const {participation,profile}=useApp();
 const today=chinaDay(),current=Number(today.slice(0,4));
 const [year,setYear]=useState(current);
 const first=year+"-01-01",last=year+"-12-31";
 const stop=last>today?today:last;
 const startDate=Date.parse(first),yearLength=Date.parse(last)-startDate+86400000;
 const monthWidths=monthLabels.map((_,index)=>(Date.UTC(year,index+1,1)-Date.UTC(year,index,1))/86400000+"fr").join(" ");
 const dated=participation.filter(item=>asDay(item.started)&&asDay(item.started)<=stop&&(!item.ended||asDay(item.ended)>=first));
 const unknown=participation.filter(item=>!asDay(item.started)&&(!item.ended||asDay(item.ended)>=first));
 const years=[...new Set([current,current-1,...participation.flatMap(p=>p.started?[Number(p.started.slice(0,4))]:[])])].filter(y=>Number.isInteger(y)&&y<=current).sort((a,b)=>b-a);
 return <div className="container page">
  <PageHeader title="组队年报" description="回看一年里你发起或加入的项目。"/>
  <section className="year-summary">
   <div><span>{profile.name}的组队年报</span><h2>{year}</h2></div>
   <div><strong>{dated.length}</strong><span>项有日期的项目</span></div>
   <label>查看年份<select value={year} onChange={event=>setYear(Number(event.target.value))}>{years.map(y=><option key={y} value={y}>{y} 年</option>)}</select></label>
  </section>
  <section className="panel year-timeline" aria-label={year+" 年的项目参与时间图"}>
   <h2>项目参与时间轴</h2>
   <p>按日历年展示。没有结束记录的项目画到本年最后一个已过去的日期。</p>
   {dated.length>0&&<div className="year-chart-scroll"><div className="year-chart">
    <div className="year-months" aria-hidden="true"><span>项目 / 角色</span><div style={{gridTemplateColumns:monthWidths}}>{monthLabels.map(m=><span key={m}>{m}</span>)}</div></div>
    {dated.sort((a,b)=>asDay(a.started).localeCompare(asDay(b.started))).map(item=>{
     const started=asDay(item.started),end=asDay(item.ended);
     const from=started<first?first:started,to=!end||end>stop?stop:end;
     const left=(Date.parse(from)-startDate)/yearLength*100;
     const width=Math.max(.4,(Date.parse(to)-Date.parse(from)+86400000)/yearLength*100);
     return <div className="year-row" key={item.pid?"live-"+item.pid:"archive-"+item.id}>
      <div><strong>{item.title}</strong><small>{item.role} · {started}{item.estimated?"（申请日期）":""} 至 {end||"暂无结束记录"}</small></div>
      <div className="year-track" aria-hidden="true"><div className="year-track-grid" style={{gridTemplateColumns:monthWidths}}>{monthLabels.map(m=><i key={m}/>)}</div><span style={{left:left+"%",width:width+"%"}}/></div>
     </div>;
    })}
   </div></div>}
   {!dated.length&&<div className="insight-empty"><h3>{year} 年还没有可绘制的参与记录</h3><Link to="/discover" className="button button-secondary">找项目</Link></div>}
   {unknown.length>0&&<details><summary>缺少开始日期的早期项目（{unknown.length} 项）</summary><ul>{unknown.map(p=><li key={p.pid?"live-"+p.pid:"archive-"+p.id}>{p.title} · {p.role}</li>)}</ul></details>}
  </section>
 </div>;
}
