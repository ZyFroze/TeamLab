import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EmptyState, Tags } from "../components";
import { useApp } from "../AppContext";

export function ApplyPage() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const { allProjects, profile, submitApplication } = useApp();
  const project = allProjects.find((item) => item.content_id === projectId);
  const [role, setRole] = useState("");
  const [availability, setAvailability] = useState(profile.availability);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(true);

  if (!project) {
    return (
      <div className="container page">
        <EmptyState
          title="无法提交申请"
          description="项目不存在或已经下线。"
          action={
            <Link to="/discover" className="button button-primary">
              返回项目发现
            </Link>
          }
        />
      </div>
    );
  }

  if (project.recruitment_status === "待开放" || project.recruitment_status === "已关闭") {
    return (
      <div className="container page">
        <EmptyState
          title="当前无法申请"
          description={project.recruitment_status === "待开放" ? `本项目将于 ${project.recruitmentOpens} 开始招募。` : "招募已结束或岗位已满。"}
          action={<Link to={`/projects/${project.content_id}`} className="button button-primary">返回项目详情</Link>}
        />
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!project || !role || !availability.trim() || !message.trim() || !consent) return;
    try {await submitApplication(project.content_id, role, availability.trim(), message.trim());} catch {return;}
    navigate("/me?tab=applications");
  }

  return (
    <div className="container page apply-page">
      <Link to={`/projects/${project.content_id}`} className="back-link">
        ← 返回项目详情
      </Link>
      <div className="apply-layout">
        <aside className="apply-summary">
          <Tags items={[project.project_type, project.task_type]} variant="accent" />
          <h1>{project.title}</h1>
          <p>{project.summary}</p>
          <dl>
            <div>
              <dt>截止日期</dt>
              <dd>{project.deadline}</dd>
            </div>
            <div>
              <dt>投入强度</dt>
              <dd>{project.time_commitment}</dd>
            </div>
            <div>
              <dt>当前人数</dt>
              <dd>
                {project.team_size_current}/{project.team_size_target}
              </dd>
            </div>
          </dl>
          <div className="info-box">
            <strong>提交前提醒</strong>
            <p>只填写与项目判断相关的信息，不公开手机号、微信号或学号。</p>
          </div>
        </aside>

        <form className="panel form-panel apply-form" onSubmit={submit}>
          <section className="profile-snapshot">
            <span className="avatar avatar-large">{profile.name.slice(0, 1)}</span>
            <div>
              <strong>{profile.name}</strong>
              <p>
                {profile.major} · {profile.grade}
              </p>
              <Tags items={profile.skills} limit={5} />
            </div>
            <Link to="/profile" className="text-link">
              编辑档案
            </Link>
          </section>

          <div className="form-grid">
            <label className="field">
              <span>申请角色 *</span>
              <select value={role} onChange={(event) => setRole(event.target.value)} required>
                <option value="">请选择岗位</option>
                {project.role_required.map(item => {
                  const role = project.vacancies?.find(v => v.role === item);
                  const remaining = role ? role.count - (role.recruited ?? 0) : undefined;
                  return <option key={item} value={item} disabled={remaining === 0}>{item}{remaining !== undefined ? " · 剩余 " + remaining + " 人" : ""}</option>;
                })}
              </select>
            </label>
            <label className="field">
              <span>每周可投入时间 *</span>
              <input
                value={availability}
                onChange={(event) => setAvailability(event.target.value)}
                required
              />
            </label>
          </div>

          <label className="field">
            <span>申请说明 *</span>
            <textarea
              rows={9}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="说明相关经历、能承担的任务和你希望获得的学习机会。"
              maxLength={500}
              required
            />
            <small>{message.length} / 500</small>
          </label>

          <label className="check-row">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>我同意将技能、经历和可投入时间展示给本项目发起者。</span>
          </label>

          {!message.trim() || !consent ? (
            <p className="form-hint">请填写申请说明并确认信息展示范围。</p>
          ) : null}

          <div className="form-actions">
            <Link to={`/projects/${project.content_id}`} className="button button-secondary">
              取消
            </Link>
            <button
              className="button button-primary"
              type="submit"
              disabled={!message.trim() || !consent}
            >
              提交申请
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
