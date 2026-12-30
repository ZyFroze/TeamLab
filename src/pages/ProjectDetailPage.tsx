import { Link, useParams } from "react-router-dom";
import { EmptyState, FavoriteButton, StatusPill, Tags } from "../components";
import { deadlineText } from "../projectInsights";
import { useApp } from "../AppContext";

export function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const { allProjects, ownedProjectIds } = useApp();
  const project = allProjects.find((item) => item.content_id === projectId);

  if (!project) {
    return (
      <div className="container page">
        <EmptyState
          title="项目不存在"
          description="该项目可能已下线，或链接中的编号不正确。"
          action={
            <Link to="/discover" className="button button-primary">
              返回项目发现
            </Link>
          }
        />
      </div>
    );
  }

  const isOwner = ownedProjectIds.includes(project.content_id);
  const isExample = !project.custom;
  const ownerName = project.ownerName?.trim() || "发起者未公开";
  const accepting = ["招募中", "即将满员"].includes(project.recruitment_status);
  const currentSize = project.team_size_current ?? 0;
  const targetSize = project.team_size_target;
  const progress = targetSize ? Math.min(100, Math.round(currentSize / targetSize * 100)) : null;
  const related = allProjects
    .filter(
      (item) =>
        item.visibility !== "仅链接可见" && item.content_id !== project.content_id &&
        item.content_type === "项目招募" &&
        (item.project_type === project.project_type ||
          item.subject_domain === project.subject_domain),
    )
    .slice(0, 3);

  return (
    <div className="container page project-detail-page">
      <nav className="breadcrumbs" aria-label="面包屑">
        <Link to="/discover">项目发现</Link>
        <span>/</span>
        <Link to={`/discover?type=${encodeURIComponent(project.project_type)}`}>
          {project.project_type}
        </Link>
        <span>/</span>
        <span>项目详情</span>
      </nav>

      <div className="detail-layout">
        <article className="detail-main">
          <section className="detail-hero">
            <div className="detail-hero-top">
              <span className="detail-project-id">{project.content_id}</span>
              <FavoriteButton project={project} />
            </div>
            <Tags
              items={[project.project_type, project.subject_domain, project.task_type]}
              variant="accent"
            />
            <h1>{project.title}</h1>
            <p className="detail-summary">{project.summary}</p>
            <div className="detail-status-line">
              <StatusPill status={project.recruitment_status} />
              <span>
                当前 {project.team_size_current ?? 0}/{project.team_size_target ?? "?"} 人
              </span>
              <span>{isExample ? "课程示例" : deadlineText(project.deadline)}</span>
              {!isExample && <span>更新于 {formatDate(project.updated_at)}</span>}
            </div>
          </section>

          <section className="meta-strip" aria-label="项目关键信息">
            <div>
              <small>项目类型</small>
              <strong>{project.project_type}</strong>
            </div>
            <div>
              <small>任务形式</small>
              <strong>{project.task_type}</strong>
            </div>
            <div>
              <small>学科领域</small>
              <strong>{project.subject_domain}</strong>
            </div>
            <div>
              <small>投入强度</small>
              <strong>{project.time_commitment}</strong>
            </div>
          </section>

          <section className="content-card">
            <div className="section-heading">
              <h2>团队缺口</h2>
              <span>
                当前 {project.team_size_current ?? 0} 人 / 目标{" "}
                {project.team_size_target ?? "未限定"} 人
              </span>
            </div>
            <div className="role-grid">
              {(project.vacancies ?? project.role_required.map(role=>({role,count:0,recruited:0}))).map(({role,count,recruited}) => (
                <div className="role-card" key={role}>
                  <span className="role-symbol">技</span>
                  <div>
                    <strong>{role}</strong>
                    {count>0 && <p>已招 {recruited ?? 0} / {count} 人</p>}
                    <p>{project.skill_required.join(" · ") || "以实际沟通为准"}</p>
                  </div>
                </div>
              ))}
              {!project.role_required.length ? <p>角色分工待沟通。</p> : null}
            </div>
          </section>

          <section className="content-card">
            <h2>任务说明与预期产出</h2>
            <p className="prose">{project.description}</p>
            <div className="detail-facts">
              <div>
                <strong>所需技能</strong>
                <Tags items={project.skill_required} />
              </div>
              <div>
                <strong>难度</strong>
                <span>{project.difficulty_level || "未标注"}</span>
              </div>
              <div>
                <strong>协作语言</strong>
                <span>{project.language}</span>
              </div>
              <div>
                <strong>信息格式</strong>
                <span>{project.content_format}</span>
              </div>
            </div>
          </section>

          <section className="content-card">
            <div className="section-heading">
              <h2>时间投入与节点</h2>
            </div>
            <div className="time-grid">
              {project.projectStart && project.projectEnd && (
                <div><small>项目周期</small><strong>{project.projectStart} 至 {project.projectEnd}</strong></div>
              )}
              {project.recruitmentOpens && (
                <div><small>招募开始</small><strong>{project.recruitmentOpens}</strong></div>
              )}
              <div>
                <small>投入强度</small>
                <strong>{project.time_commitment}</strong>
              </div>
              <div>
                <small>招募截止</small>
                <strong>{project.deadline || "待确认"}</strong>
              </div>
              <div>
                <small>节点说明</small>
                <strong>{project.deadline_note}</strong>
              </div>
            </div>
          </section>
        </article>

        <aside className="detail-aside">
          <section className="side-card owner-card">
            <h2>项目发起者</h2>
            {isExample ? (
              <div className="profile-row"><span className="avatar owner-avatar" aria-hidden="true">例</span>
                <div><strong>课程示例</strong><span>此条目没有真实发起者</span></div>
              </div>
            ) : (
              <div className="profile-row">
                <span className="avatar owner-avatar" aria-hidden="true">{Array.from(ownerName)[0]}</span>
                <div><strong>{ownerName}</strong><span>{isOwner ? "我发起的项目" : "负责本项目的招募和申请审核"}</span></div>
              </div>
            )}
            {project.captainBio && <p>{project.captainBio}</p>}
            {project.captainContact && <p>联系方式　{project.captainContact}</p>}
            {isOwner && <Link to="/me" className="text-link">查看组队记录</Link>}
          </section>

          <section className="side-card apply-card">
            <h2>招募进展</h2>
            <div className="detail-capacity">
              <strong>{currentSize}<span> / {targetSize ?? "未限定"} 人</span></strong>
              <StatusPill status={project.recruitment_status} />
            </div>
            {progress!==null&&<progress className="team-progress" aria-label="团队人数进度" max={100} value={progress}/>}
            <p>{isExample?"这条招募是课程展示案例。":project.recruitment_status==="待开放"?`${project.recruitmentOpens} 开始接受申请`:deadlineText(project.deadline)}</p>
            {isOwner ? <Link to="/me" className="button button-primary button-wide">查看收到的申请</Link> :
             !isExample && accepting ? <Link to={`/projects/${project.content_id}/apply`} className="button button-primary button-wide">申请加入</Link> :
             <Link to="/discover" className="button button-secondary button-wide">查看更多招募</Link>}
          </section>

          <section className="side-card source-card">
            <div className="note-inline">
              <span className="note-icon">i</span>
              <strong>来源与核验</strong>
            </div>
            <p>{project.source}</p>
            <div className="source-meta">
              <span className="tag tag-warning">{project.review_status}</span>
              <span>来源编号 {project.source_ref}</span>
            </div>
          </section>

          <section className="side-card">
            <div className="section-heading">
              <h2>相关项目</h2>
              <Link to="/discover" className="text-link">
                更多
              </Link>
            </div>
            <div className="related-list">
              {related.map((item) => (
                <Link key={item.content_id} to={`/projects/${item.content_id}`}>
                  <span>{item.project_type}</span>
                  <strong>{item.title}</strong>
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>
      <p className="record-note">
        内容编号 {project.content_id} · {project.rights_note}
      </p>
    </div>
  );
}

function formatDate(value: string) {
  if (!value) return "未标注";
  return value.slice(0, 10);
}
