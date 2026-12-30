import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader, StatusPill, Tags } from "../components";
import { chinaDay } from "../projectInsights";
import { api, useApp } from "../AppContext";
import { projectTypes } from "../data/projects";

const domains = [
  "电子信息",
  "计算机与数据",
  "数学与统计",
  "生命科学",
  "化学与材料",
  "地球与环境",
  "经济与管理",
  "社会学与公共管理",
  "心理与认知",
  "新闻传播",
  "艺术设计",
  "人文学科",
  "机器人工程",
  "创新创业综合",
];

const taskTypes = [
  "实验协作",
  "调研分析",
  "报告写作",
  "展示汇报",
  "竞赛备赛",
  "文献综述",
  "计算分析",
  "社会调查",
  "技术产品",
  "平台服务",
  "商业策划",
  "市场运营",
];

export function PublishPage() {
  const [params] = useSearchParams();
  const id = params.get("draft") || undefined;
  const { user } = useApp();
  return <PublishForm key={user?.id+":"+(id??"new")} draftId={id} />;
}

function PublishForm({draftId}:{draftId?:string}) {
  const navigate = useNavigate();
  const { publishProject, refresh, showToast } = useApp();
  const [attempted, setAttempted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [vacancies, setVacancies] = useState([{id: 0, role: "", count: "1"}]);
  const [nextVacancyId, setNextVacancyId] = useState(1);
  const [form, setForm] = useState({
    title: "",
    projectType: "课程小组作业",
    subjectDomain: "计算机与数据",
    taskType: "调研分析",
    summary: "",
    description: "",
    customDomain: "",
    customTask: "",
    skills: "Python、问卷设计、数据分析",
    teamSizeCurrent: "1",
    period: "每周",
    hours: "",
    start: "",
    end: "",
    opens: chinaDay(),
    deadline: "",
    contact: "",
    bio: "",
    source: "",
    visibility: "校内公开",
  });

  const [loading,setLoading] = useState(!!draftId);
  const [loadError,setLoadError] = useState("");
  useEffect(()=>{
    if (!draftId) return;
    let active = true;
    api<{form:typeof form;vacancies:typeof vacancies}>("draft",{action:"read",id:draftId})
      .then(data=>{
        if (!active) return;
        setForm(current=>({...current,...data.form}));
        setVacancies(data.vacancies.map(({role,count},id)=>({role,count,id})));
        setNextVacancyId(data.vacancies.length);
        setLoading(false);
      }).catch(error=>{if(active)setLoadError(error.message);});
    return ()=>{active=false;};
  },[draftId]);
  async function saveDraft(){
    if (submitting) return;
    setSubmitting(true);
    try {
      await api("draft",{action:"save",id:draftId,form,vacancies});
      showToast("草稿已保存，可在组队记录中继续编辑","success");
      await refresh().catch(()=>{});
      navigate("/me",{replace:true});
    } catch(error){showToast((error as Error).message,"warning");}
    finally {setSubmitting(false);}
  }
  if (loading) return <div className="container page">{loadError || "正在加载草稿…"} <Link to="/me">返回组队记录</Link></div>;

  function setField(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const subjectDomain = (form.subjectDomain === "custom" ? form.customDomain : form.subjectDomain).trim();
  const taskType = (form.taskType === "custom" ? form.customTask : form.taskType).trim();
  const roles = vacancies.map(item => ({role:item.role.trim(),count:Number(item.count)}));
  const skills = splitTerms(form.skills);
  const current = Number(form.teamSizeCurrent);
  const total = roles.reduce((sum, role) => sum + role.count, 0);
  const hours = Number(form.hours);
  const maxHours = form.period === "每天" ? 24 : 168;
  const today = chinaDay();
  const previewStatus = form.deadline && form.deadline < today ? "已关闭" : form.opens > today ? "待开放" : "招募中";
  const errors: Record<string,string> = {};
  if (!form.title.trim()) errors.title = "请填写项目名称。";
  if (!subjectDomain) errors.customDomain = "请填写自定义学科领域。";
  if (!taskType) errors.customTask = "请填写自定义任务类型。";
  if (!form.summary.trim()) errors.summary = "请填写项目摘要。";
  if (!form.description.trim()) errors.description = "请填写任务说明与预期产出。";
  if (!skills.length) errors.skills = "请填写至少一项所需技能。";
  if (!Number.isSafeInteger(current) || current < 1) errors.current = "请输入大于 0 的整数。";
  if (!form.deadline) errors.deadline = "请选择招募截止日期。";
  if (!form.start) errors.start = "请选择项目开始日期。";
  if (!form.end) errors.end = "请选择项目结束日期。";
  else if (form.end < form.start) errors.end = "项目结束不能早于开始日期。";
  if (!form.opens) errors.opens = "请选择招募开始日期。";
  if (form.deadline && (form.deadline < form.opens || (form.end && form.deadline > form.end))) {
    errors.deadline = "招募截止须在招募开始当天或之后，且不能晚于项目结束。";
  }
  if (!Number.isFinite(hours) || hours <= 0 || hours > maxHours) {
    errors.hours = `请输入大于 0 且不超过 ${maxHours} 的小时数。`;
  }
  if (!confirmed) errors.consent = "请勾选确认后发布。";
  const usedRoles = new Set<string>();
  for (const item of vacancies) {
    const role = item.role.trim().toLowerCase();
    if (!role) errors["role-"+item.id] = "请填写角色名称。";
    else if (usedRoles.has(role)) errors["role-"+item.id] = "角色重复，请合并名额。";
    else usedRoles.add(role);
    const count = Number(item.count);
    if (!Number.isInteger(count) || count < 1 || count > 99) errors["count-"+item.id] = "请输入 1–99 的整数。";
  }
  if (total > 99) errors["count-"+vacancies[vacancies.length-1].id] ??= "所有角色合计最多招募 99 人。";
  const invalid = Object.keys(errors).length > 0;
  function fieldState(key:string) {
    const marked = attempted && !!errors[key];
    return {"aria-invalid":marked || undefined,"aria-describedby":marked ? "publish-error-"+key : undefined};
  }
  function errorHint(key:string) {
    return attempted && errors[key] ? <small className="publish-field-error" id={"publish-error-"+key}>{errors[key]}</small> : null;
  }
  function updateVacancy(id:number, key:"role"|"count", value:string) {
    setVacancies(items => items.map(item => item.id === id ? {...item,[key]:value} : item));
  }
  function addVacancy() {
    setVacancies(items => [...items,{id:nextVacancyId,role:"",count:"1"}]);
    setNextVacancyId(nextVacancyId+1);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (invalid) {
      const target=event.currentTarget;
      setAttempted(true);
      requestAnimationFrame(()=>target.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSubmitting(true);
    try {
      await publishProject({
        draftId,
        title:form.title.trim(), projectType:form.projectType, subjectDomain, taskType,
        summary:form.summary.trim(), description:form.description.trim(),
        vacancies:roles, skills, teamSizeCurrent:current, teamSizeTarget:current+total,
        timing:{start:form.start,end:form.end,opens:form.opens,hours,period:form.period},
        contact:form.contact, bio:form.bio, deadline:form.deadline, source:form.source, visibility:form.visibility,
      });
      navigate("/me");
    } catch { /* 发布错误已显示 */ }
    finally {setSubmitting(false);}
  }

  return (
    <div className="container page publish-page">
      <PageHeader
        eyebrow="P04 招队友"
        title={draftId ? "编辑草稿" : "招队友"}
        description="用结构化字段写清目标、角色、投入和时间，让参与者能判断是否匹配。"
      />

      <div className="publish-layout">
        <form className="publish-form" noValidate onSubmit={submit}>
          <section className="panel form-section">
            <div className="section-heading">
              <h2>基本信息</h2>
              <span>必填项标有 *</span>
            </div>
            <label className="field">
              <span>项目类型 *</span>
              <select
                value={form.projectType}
                onChange={(event) => setField("projectType", event.target.value)}
              >
                {projectTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>项目名称 *</span>
              <input
                {...fieldState("title")} value={form.title}
                onChange={(event) => setField("title", event.target.value)}
                placeholder="例：数学建模竞赛｜交通流量预测备赛组"
                required
              />
                {errorHint("title")}
            </label>
            <div className="form-grid">
              <label className="field">
                <span>学科领域 *</span>
                <select
                  value={form.subjectDomain}
                  onChange={(event) => setField("subjectDomain", event.target.value)}
                >
                  {domains.map((domain) => (
                    <option key={domain}>{domain}</option>
                  ))}
                  <option value="custom">自定义</option>
                </select>
                {form.subjectDomain === "custom" && <input aria-label="自定义学科领域" required {...fieldState("customDomain")} value={form.customDomain} onChange={event => setField("customDomain", event.target.value)} placeholder="输入学科领域" />}
                {errorHint("customDomain")}
              </label>
              <label className="field">
                <span>任务类型 *</span>
                <select
                  value={form.taskType}
                  onChange={(event) => setField("taskType", event.target.value)}
                >
                  {taskTypes.map((task) => (
                    <option key={task}>{task}</option>
                  ))}
                  <option value="custom">自定义</option>
                </select>
                {form.taskType === "custom" && <input aria-label="自定义任务类型" required {...fieldState("customTask")} value={form.customTask} onChange={event => setField("customTask", event.target.value)} placeholder="输入任务类型" />}
                {errorHint("customTask")}
              </label>
            </div>
            <label className="field">
              <span>一句话摘要 *</span>
              <textarea
                rows={3}
                {...fieldState("summary")} value={form.summary}
                onChange={(event) => setField("summary", event.target.value)}
                placeholder="说明目标、已有基础和当前缺口。"
                required
              />
                {errorHint("summary")}
            </label>
          </section>

          <section className="panel form-section">
            <div className="section-heading">
              <h2>任务与角色</h2>
            </div>
            <label className="field">
              <span>任务说明与预期产出 *</span>
              <textarea
                rows={7}
                {...fieldState("description")} value={form.description}
                onChange={(event) => setField("description", event.target.value)}
                placeholder="描述任务、交付形式、已有基础和工作边界。"
                required
              />
                {errorHint("description")}
            </label>
            <fieldset className="vacancy-fields">
              <legend>缺口角色与招募人数 *</legend>
              {vacancies.map((item,index) => (
                <div className="vacancy-row" key={item.id}>
                  <label className="field"><span>角色 {index+1}</span><input required {...fieldState("role-"+item.id)} value={item.role} onChange={event=>updateVacancy(item.id,"role",event.target.value)} placeholder="例如：数据分析员" />{errorHint("role-"+item.id)}</label>
                  <label className="field"><span>所需人数</span><input required type="number" min={1} max={99} {...fieldState("count-"+item.id)} value={item.count} onChange={event=>updateVacancy(item.id,"count",event.target.value)} />{errorHint("count-"+item.id)}</label>
                  {vacancies.length>1 && <button type="button" className="button button-secondary" aria-label={"移除角色 "+(index+1)} onClick={()=>setVacancies(items=>items.filter(row=>row.id!==item.id))}>移除</button>}
                </div>
              ))}
              <button type="button" className="button button-secondary" disabled={vacancies.length>=40} onClick={addVacancy}>添加角色</button>
            </fieldset>
            <label className="field"><span>技能要求（用逗号或顿号分隔）*</span><input required {...fieldState("skills")} value={form.skills} onChange={event=>setField("skills",event.target.value)} />{errorHint("skills")}</label>
            <label className="field"><span>当前人数 *</span><input required type="number" min={1} {...fieldState("current")} value={form.teamSizeCurrent} onChange={event=>setField("teamSizeCurrent",event.target.value)} />{errorHint("current")}</label>
            <p>计划招募 {total} 人，招满后共 {current+total} 人。</p>
          </section>

          <section className="panel form-section">
            <div className="section-heading">
              <h2>时间、来源与可见范围</h2>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>投入频率 *</span>
                <select value={form.period} onChange={(event) => setField("period", event.target.value)}>
                  <option>每周</option>
                  <option>每天</option>
                </select>
              </label>
              <label className="field">
                <span>投入小时数 *</span>
                <input required type="number" step="any" max={maxHours} {...fieldState("hours")} value={form.hours} onChange={(event) => setField("hours", event.target.value)} />
                {errorHint("hours")}
              </label>
              {([["start", "项目开始"], ["end", "项目结束"], ["opens", "招募开始"], ["deadline", "招募截止"]] as const).map(([key, label]) => (
                <label className="field" key={key}>
                  <span>{label} *</span>
                  <input required type="date" {...fieldState(key)} value={form[key]} onChange={(event) => setField(key, event.target.value)} />
                  {errorHint(key)}
                </label>
              ))}
            </div>
            <label className="field">
              <span>来源与核验提示</span>
              <input
                value={form.source}
                onChange={(event) => setField("source", event.target.value)}
              />
            </label>
            <label className="field">
              <span>可见范围</span>
              <select
                value={form.visibility}
                onChange={(event) => setField("visibility", event.target.value)}
              >
                <option>校内公开</option>
                <option>仅链接可见</option>
              </select>
            </label>
            <label className="field">
              <span>队长自我介绍（选填，随项目展示）</span>
              <textarea rows={3} maxLength={500} value={form.bio} onChange={(event) => setField("bio", event.target.value)} />
            </label>
            <label className="field">
              <span>队长联系方式（选填，仅加入后的成员可见）</span>
              <input maxLength={120} value={form.contact} onChange={(event) => setField("contact", event.target.value)} />
            </label>
            <label className="check-row">
              <input type="checkbox" required {...fieldState("consent")} checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} />
              <span>我确认公开页面不会展示手机号、微信号或学号。{errorHint("consent")}</span>
            </label>
          </section>

          <p className="form-hint">草稿仅自己可见。发布后按所选范围展示，招募开始后可申请。试用站暂未启用人工内容核验。</p>
          <div className="form-actions">
            <button className="button button-secondary" type="button" disabled={submitting} onClick={saveDraft}>保存草稿</button>
            <Link to="/me" className="button button-secondary">
              取消
            </Link>
            <button className="button button-primary" type="submit" disabled={submitting}>
              发布招募信息
            </button>
          </div>
          {attempted && invalid ? (
            <p className="form-hint publish-field-error" role="alert">
              请检查标红字段后重新提交。
            </p>
          ) : null}
        </form>

        <aside className="publish-preview">
          <div className="preview-label">项目卡预览</div>
          <div className="preview-card">
            <div className="project-card-top">
              <span>{form.projectType}</span>
              <StatusPill status={previewStatus} />
            </div>
            <h3>{form.title || "填写项目名称后在这里预览"}</h3>
            <p>{form.summary || "项目摘要会显示在发现页的项目卡上。"}</p>
            <Tags items={skills} limit={3} />
            <div className="project-card-footer">
              <span>{roles.filter(item=>item.role).map(item=>item.role+" "+item.count+" 人").join(" · ") || "等待填写角色"}</span>
              {hours > 0 && <span>{form.period} {hours} 小时</span>}
            </div>
          </div>
          <div className="preview-checklist">
            <p>
              <span className={!!form.title.trim() ? "ok" : ""}>1</span> 名称具体
            </p>
            <p>
              <span className={!!form.summary.trim() ? "ok" : ""}>2</span> 摘要说明缺口
            </p>
            <p>
              <span className={!!form.description.trim() ? "ok" : ""}>3</span>{" "}
              任务边界清楚
            </p>
            <p>
              <span className={roles.some(item=>item.role) ? "ok" : ""}>4</span> 角色可执行
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function splitTerms(value: string) {
  return value
    .split(/[、,，;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
