import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { sampleProjects } from "./data/projects";
import { chinaDay } from "./projectInsights";
import type {
  Application,
  ApplicationStatus,
  PrivacySettings,
  Profile,
  ProjectItem,
  PublishInput,
  ToastMessage,
} from "./types";

const initialProfile: Profile={name:"",grade:"",major:"",bio:"",skills:[],preferredRoles:[],availability:"",experiences:""};
export async function api<T=unknown>(name:string,body?:object):Promise<T>{
 // 离线预览分支、示例项目和会话由 OpenAI Codex（GPT-6 系列）辅助生成。
 if(window.location.protocol==="file:"){if(name==="framework")return {user:{id:1,name:"离线预览"},projects:[{id:1,owner:1,name:"离线预览",recruited:1,metadata:{...sampleProjects[0],title:"校园自习空间地图（离线示例）",summary:"走访教学楼，整理空座记录并绘制自习地图。",description:"记录空座和插座位置，绘制工作日热力图。",skill_required:["Python","数据分析"],role_required:["数据分析员","实地调研员"],vacancies:[{role:"数据分析员",count:1},{role:"实地调研员",count:1}],team_size_current:1,team_size_target:3,deadline:"2026-12-31",time_commitment:"每周 4–6 小时",visibility:"仅团队可见"},roles:[{skill:"数据分析员",slots:1,recruited:1}]}],records:[],profile:{},settings:{}} as T;
 if(name==="studio")return {members:[{id:1,name:"离线预览",role:"队长"},{id:2,name:"小禾",role:"数据分析员"}],messages:[{id:1,uid:1,name:"离线预览",body:"周三下午两点，在二教门口集合可以吗？"},{id:2,uid:2,name:"小禾",body:"可以，我负责记录空座数和插座位置。"}]} as T;throw Error("请启动后台后使用此功能")}
 const r=await fetch("/api/"+name,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
 const data=await r.json().catch(()=>{throw Error("网站后台暂不可用");});
 if(!r.ok)throw Error(data.error);return data as T;
}
export type Participation = {id?:number;pid?:number;title:string;role:string;started:string|null;ended:string|null;estimated:number};
interface CampusState{
 drafts?:{id:string;title:string;updated:string}[];
 favorites?:string[];unread?:{pid:number;n:number}[];familiar?:{pid:number;count:number}[];participation?:Participation[];
 user?:{id:number;name:string;accountNumber?:string|null};profile:Partial<Profile>;settings:Partial<PrivacySettings>;
 projects:Array<{id:number;owner:number;name?:string;recruited:number;start?:string|null;end?:string|null;opens?:string|null;contact?:string|null;bio?:string|null;roles?:{skill:string;slots:number;recruited:number}[];metadata?:ProjectItem}>;
 records:Array<{pid:number;uid:number;name:string;skill:string;status:string;data:string|null}>;
}
const initialSettings: PrivacySettings = {
  profileVisibility: "申请对象可见",
  experienceVisibility: "申请对象可见",
  availabilityVisibility: "仅自己可见",
  applicationNotifications: true,
  resultNotifications: true,
  weeklyRecommendations: false,
};

interface AppContextValue {
  drafts: NonNullable<CampusState["drafts"]>;
  favorites:string[];
  unread:{pid:number;n:number}[];
  familiar:{pid:number;count:number}[];
  participation:Participation[];
  pendingCount:number;
  setFavorite:(ref:string,saved:boolean)=>Promise<void>;
  sampleProjects: ProjectItem[];
  userProjects: ProjectItem[];
  allProjects: ProjectItem[];
  profile: Profile;
  settings: PrivacySettings;
  applications: Application[];
  ownedProjectIds: string[];
  toast: ToastMessage | null;
  saveProfile: (profile: Profile) => void;
  saveSettings: (settings: PrivacySettings) => void;
  deleteProject: (id:string) => Promise<void>;
  publishProject: (input: PublishInput) => Promise<ProjectItem>;
  submitApplication: (
    projectId: string,
    role: string,
    availability: string,
    message: string,
  ) => Promise<void>;
  updateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    ownerNote?: string,
  ) => void;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;
  user: CampusState["user"]; ready:boolean; refresh:()=>Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: PropsWithChildren) {
  const [state,setState]=useState<CampusState>();
  const [toast,setToast]=useState<ToastMessage|null>(null);
  const refresh=useCallback(async()=>{
    const next=await api<CampusState>("framework");
    setState(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
  },[]);
  useEffect(()=>{const sync=()=>{if(!document.hidden)void refresh().catch(()=>{});};sync();const timer=setInterval(sync,state?.user?12000:30000);return()=>clearInterval(timer)},[refresh,state?.user?.id]);
  const profile={...initialProfile,name:state?.user?.name||"",...state?.profile};
  const settings={...initialSettings,...state?.settings};
  const projects=state?.projects||[];
  const userProjects=projects.flatMap(p=>{
    if(!p.metadata)return [];
    const count=(p.metadata.team_size_current??0)+p.recruited;
    const today=chinaDay();
    const closed=count>=(p.metadata.team_size_target??Infinity)||p.metadata.deadline<today;
    const upcoming=p.opens&&today<p.opens;
    return [{
      ...p.metadata, content_id:"USR-"+p.id, ownerName:p.name,
      projectStart:p.start, projectEnd:p.end, recruitmentOpens:p.opens,
      captainContact:p.contact, captainBio:p.bio,
      vacancies:p.metadata.vacancies?.map(role=>({...role,recruited:p.roles?.find(r=>r.skill===role.role)?.recruited??0})),
      team_size_current:count,
      recruitment_status:closed?"已关闭":upcoming?"待开放":p.metadata.recruitment_status,
    }];
  });
  const allProjects=[...userProjects,...sampleProjects];
  const ownedProjectIds=projects.filter(p=>state?.user?.id===p.owner).map(p=>"USR-"+p.id);
  const applications:Application[]=(state?.records||[]).map(r=>{
   const data=JSON.parse(r.data||"{}");const status:Record<string,ApplicationStatus>={"待审核":"pending","已加入":"approved","已拒绝":"rejected","已撤回":"withdrawn"};
   return {id:r.pid+":"+r.uid,projectId:"USR-"+r.pid,applicantName:r.name,applicantMajor:data.major||"",role:r.skill||"",availability:data.availability||"",message:data.strength||"",status:status[r.status]||"pending",createdAt:data.createdAt||""};
  });
  const showToast = useCallback((text: string, tone: ToastMessage["tone"] = "default") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function mutate(endpoint:string,body:object,label:string){
   try{await api(endpoint,body);await refresh();showToast(label,"success");}
   catch(error){showToast((error as Error).message,"warning");throw error;}
  }
  const saveProfile=(value:Profile)=>mutate("framework-profile",value,"个人档案已保存");
  const saveSettings=(value:PrivacySettings)=>mutate("framework-settings",value,"设置已保存");
  const publishProject = async (input: PublishInput) => {
      const now = new Date();
      const stamp = now.toISOString();
      const id = `USR-${now.getTime()}`;
      const project: ProjectItem = {
        content_id: id,
        title: input.title,
        summary: input.summary,
        description: input.description,
        content_type: "项目招募",
        project_type: input.projectType,
        subject_domain: input.subjectDomain,
        task_type: input.taskType,
        skill_required: input.skills,
        role_required: input.vacancies.map(item=>item.role),
        vacancies: input.vacancies,
        team_size_current: input.teamSizeCurrent,
        team_size_target: input.teamSizeTarget,
        time_commitment: `${input.timing.period} ${input.timing.hours} 小时`,
        difficulty_level: "中等",
        deadline: input.deadline,
        deadline_note: "招募截止日期",
        language: "中文",
        tags: [
          input.projectType,
          input.subjectDomain,
          input.taskType,
          ...input.skills,
          "招募中",
        ],
        category_path: `${input.projectType} > ${input.taskType}`,
        parent_content_id: `ROOT-${input.projectType}`,
        content_series: "用户发布",
        display_order: 0,
        component_blocks: "标题;摘要;任务;角色;时间;申请说明",
        source_ref: "USER-PUBLISHED",
        source: input.source || "用户发布",
        source_url: "",
        media_assets: "teamlab-logo.png",
        publish_status: "已发布",
        review_status: "待小组核验",
        recruitment_status: "招募中",
        visibility: input.visibility,
        content_owner_role: "项目发起者",
        content_origin: "用户发布",
        created_at: stamp,
        updated_at: stamp,
        review_due_at: input.deadline,
        valid_until: input.deadline,
        rights_note: "发布者提供",
        version: "v1.0",
        last_verified_by_role: "项目发起者",
        last_verified_at: stamp.slice(0, 10),
        content_format: "站点数据",
        update_frequency: "状态变化时",
        data_origin_label: "用户发布",
        deadline_kind: "用户填写",
        custom: true,
      };
      try {await api("framework-publish",{...project,draftId:input.draftId,timing:input.timing,contact:input.contact,bio:input.bio});}
      catch(error){showToast((error as Error).message,"warning");throw error;}
      showToast("招募已发布","success");
      await refresh().catch(()=>{});
      return project;
  };
  async function submitApplication(projectId:string,role:string,availability:string,message:string){
   if(!projectId.startsWith("USR-")){showToast("此条为课程展示案例","warning");throw Error("课程展示案例");}
   await mutate("apply",{pid:Number(projectId.slice(4)),skill:role,availability:settings.availabilityVisibility==="仅自己可见"?"":availability,major:settings.profileVisibility==="仅自己可见"?"":profile.major,strength:message},"申请已提交");
  }
  async function updateApplicationStatus(id:string,status:ApplicationStatus){
   const [pid,uid]=id.split(":").map(Number);
   try{await mutate(status==="withdrawn"?"withdraw":"review",{pid,uid,status:status==="approved"?"已加入":"已拒绝"},"申请状态已更新");}catch{/* 已提示错误 */}
  }
  const value: AppContextValue = {
    drafts:state?.drafts??[],
    favorites:state?.favorites??[],
    unread:state?.unread??[],
    familiar:state?.familiar??[],
    participation:state?.participation??[],
    pendingCount:settings.applicationNotifications?applications.filter(a=>a.status==="pending"&&ownedProjectIds.includes(a.projectId)).length:0,
    setFavorite:(ref,saved)=>mutate("favorite",{ref,saved},saved?"已收藏":"已取消收藏"),
    sampleProjects,
    userProjects,
    allProjects,
    profile,
    settings,
    applications,
    ownedProjectIds,
    toast,
    saveProfile,
    saveSettings,
    publishProject,
    deleteProject: id => mutate("delete",{pid:Number(id.slice(4))},"项目已删除"),
    submitApplication,
    updateApplicationStatus,
    showToast,
    user:state?.user,ready:!!state,refresh,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return context;
}
