import type { Profile,ProjectItem } from "./types";

export const chinaDay = () => new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const normalize = (text:string) => text.normalize("NFKC").trim().toLowerCase();
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
export function deadlineText(deadline:string, today=chinaDay()) {
 if (!dateOnly.test(deadline)||!Number.isFinite(Date.parse(deadline))) return "未设置截止日期";
 const days=(Date.parse(deadline)-Date.parse(today))/86400000;
 return days<0 ? "已截止 · "+(-days)+" 天前" : days===0 ? "今天截止" : "距截止 "+days+" 天";
}
function sameTopic(a:ProjectItem,b:ProjectItem) {
 return (a.subject_domain&&normalize(a.subject_domain)===normalize(b.subject_domain)) ||
  (a.project_type===b.project_type && a.task_type===b.task_type);
}
export function recommendProjects(projects:ProjectItem[], profile:Profile,saved:string[],joined:string[],
 excluded:Set<string>,teammates:Map<string,number>,today=chinaDay()) {
 const interests=projects.filter(p=>saved.includes(p.content_id));
 const experience=projects.filter(p=>joined.includes(p.content_id));
 const skillSet=new Set(profile.skills.map(normalize));
 const roleSet=new Set(profile.preferredRoles.map(normalize));
 const major=normalize(profile.major);
 return projects.flatMap(project=>{
  if(excluded.has(project.content_id)||["仅链接可见","仅团队可见"].includes(project.visibility)||
   !["招募中","即将满员"].includes(project.recruitment_status)||
   (dateOnly.test(project.deadline)&&project.deadline<today))return [];
  const skills=[...new Set(project.skill_required.filter(s=>skillSet.has(normalize(s))))];
  const roles=[...new Set(project.role_required.filter(s=>roleSet.has(normalize(s))))];
  const domain=normalize(project.subject_domain);
  let score=0;
  const reasons:string[]=[];
  if(skills.length){score+=Math.min(30,skills.length*10);reasons.push("技能匹配 "+skills.join("、"));}
  if(roles.length){score+=10;reasons.push("有你的意向角色 "+roles.join("、"));}
  if(major&&domain&&(major===domain||Math.min(major.length,domain.length)>=2&&(major.includes(domain)||domain.includes(major)))){
   score+=5;reasons.push("与你的专业方向相关");
  }
  if(interests.some(p=>p.content_id===project.content_id||sameTopic(p,project))){score+=20;reasons.push(saved.includes(project.content_id)?"你已收藏这个项目":"与收藏项目的方向相近");}
  if(experience.some(p=>sameTopic(p,project))){score+=20;reasons.push("与以往参加的项目方向相近");}
  const count=teammates.get(project.content_id)||0;
  if(count){score+=15;reasons.push(count+" 位曾与你组队的成员在这个项目");}
  return score ? [{project,score,reasons}] : [];
 }).sort((a,b)=>b.score-a.score || a.project.deadline.localeCompare(b.project.deadline) || a.project.content_id.localeCompare(b.project.content_id));
}
