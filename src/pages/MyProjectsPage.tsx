import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, PageHeader, StatusPill } from "../components";
import { api, useApp } from "../AppContext";
import type { ApplicationStatus } from "../types";

type Tab = "published" | "applications";

export function MyProjectsPage() {
  const { drafts, refresh, showToast, allProjects, applications, ownedProjectIds, updateApplicationStatus, deleteProject } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "applications" ? "applications" : "published";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [statusFilter, setStatusFilter] = useState("全部");
  const [deleting, setDeleting] = useState<string | null>(null);
  async function removeProject(id:string,title:string) {
    if (deleting || !window.confirm(`确定删除「${title}」？该项目的申请、群聊消息和附件也会一并删除。`)) return;
    setDeleting(id);
    try {
      await deleteProject(id);
      setReviewProjectId(current => current===id ? null : current);
    } catch { /* 操作错误已显示 */ }
    finally {setDeleting(null);}
  }
  const [reviewProjectId, setReviewProjectId] = useState<string | null>(null);

  const ownedProjects = useMemo(
    () =>
      ownedProjectIds
        .map((id) => allProjects.find((project) => project.content_id === id))
        .filter((project): project is NonNullable<typeof project> => Boolean(project)),
    [allProjects, ownedProjectIds],
  );
  const ownApplications = applications.filter((item) =>
    ownedProjectIds.includes(item.projectId),
  );
  const submittedApplications = applications.filter(
    (item) => !ownedProjectIds.includes(item.projectId),
  );

  function changeTab(next: Tab) {
    setTab(next);
    setSearchParams(next === "applications" ? { tab: "applications" } : {});
  }

  const reviewApplications = useMemo(
    () =>
      applications.filter(
        (item) =>
          item.projectId === reviewProjectId &&
          (statusFilter === "全部" || applicationStatusLabel(item.status) === statusFilter),
      ),
    [applications, reviewProjectId, statusFilter],
  );

  return (
    <div className="container page">
      <PageHeader
        eyebrow="P07 组队记录"
        title="组队记录"
        description="把发布、申请和反馈集中到一个状态清晰的工作台。"
        actions={
          <Link to="/publish" className="button button-primary">
            ＋ 招队友
          </Link>
        }
      />

       {tab === "published" && drafts.length > 0 && (
        <section className="panel form-section draft-list">
          <h2>我的草稿 · 仅自己可见</h2>
          {drafts.map(draft => (
            <div key={draft.id} className="draft-row">
              <Link to={"/publish?draft="+draft.id}>{draft.title.trim() || "未命名招募"} · 继续编辑</Link>
              <small>{new Date(draft.updated).toLocaleString("zh-CN")}</small>
              <button className="text-link" type="button" onClick={async()=>{
                if (!window.confirm("确定删除这份草稿？")) return;
                try {
                  await api("draft",{action:"delete",id:draft.id});
                  await refresh();
                } catch(error){showToast((error as Error).message,"warning");}
              }}>删除草稿</button>
            </div>
          ))}
        </section>
      )}

      <div className="dashboard-tabs" role="tablist" aria-label="组队记录分类">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "published"}
          className={tab === "published" ? "active" : ""}
          onClick={() => changeTab("published")}
        >
          我发起的招募 <span>{ownedProjects.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "applications"}
          className={tab === "applications" ? "active" : ""}
          onClick={() => changeTab("applications")}
        >
          我的申请 <span>{submittedApplications.length}</span>
        </button>
      </div>

      {tab === "published" ? (
        <section className="dashboard-section">
          <div className="section-heading">
            <h2>我发起的招募</h2>
            <span>{ownApplications.filter((item) => item.status === "pending").length} 个待处理申请</span>
          </div>
          {ownedProjects.length ? (
            <div className="manage-list">
              {ownedProjects.map((project) => {
                const projectApplications = ownApplications.filter(
                  (item) => item.projectId === project.content_id,
                );
                const pending = projectApplications.filter((item) => item.status === "pending");
                return (
                  <article className="manage-card" key={project.content_id}>
                    <div className="manage-card-main">
                      <div className="manage-card-top">
                        <StatusPill status={project.recruitment_status} />
                        <span>更新于 {project.updated_at.slice(0, 10)}</span>
                      </div>
                      <h3>
                        <Link to={`/projects/${project.content_id}`}>{project.title}</Link>
                      </h3>
                      <p>
                        {project.team_size_current}/{project.team_size_target} 人 ·{" "}
                        {pending.length} 个待处理 · 共 {projectApplications.length} 个申请
                      </p>
                    </div>
                    <div className="manage-card-actions">
                      <Link
                        to={`/projects/${project.content_id}`}
                        className="button button-secondary button-small"
                      >
                        查看项目
                      </Link>
                      <button
                        type="button"
                        className="button button-primary button-small"
                        onClick={() =>
                          setReviewProjectId((current) =>
                            current === project.content_id ? null : project.content_id,
                          )
                        }
                      >
                        {reviewProjectId === project.content_id ? "收起申请" : "审核申请"}
                      </button>
                      <button type="button" className="button button-secondary button-small delete-project"
                        disabled={deleting !== null} onClick={() => void removeProject(project.content_id,project.title)}>
                        {deleting === project.content_id ? "正在删除…" : "删除项目"}
                      </button>
                    </div>
                    {reviewProjectId === project.content_id ? (
                      <div className="review-panel">
                        <div className="section-heading compact-heading">
                          <h4>申请人</h4>
                          <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                          >
                            <option>全部</option>
                            <option>待处理</option>
                            <option>已通过</option>
                            <option>未通过</option>
                          </select>
                        </div>
                        {reviewApplications.length ? (
                          reviewApplications.map((application) => (
                            <div className="applicant-card" key={application.id}>
                              <div>
                                <strong>{application.applicantName}</strong>
                                <span>
                                  {application.applicantMajor} · 申请 {application.role}
                                </span>
                                <p>{application.message}</p>
                                <small>
                                  可投入时间：{application.availability} ·{" "}
                                  {applicationStatusLabel(application.status)}
                                </small>
                              </div>
                              <div className="applicant-actions">
                                <button
                                  type="button"
                                  className="button button-primary button-small"
                                  onClick={() =>
                                    updateApplicationStatus(application.id, "approved")
                                  }
                                >
                                  通过
                                </button>
                                <button
                                  type="button"
                                  className="button button-secondary button-small"
                                  onClick={() =>
                                    updateApplicationStatus(application.id, "rejected")
                                  }
                                >
                                  暂不考虑
                                </button>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="inline-empty">当前筛选下没有申请。</p>
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="还没有发起招募"
              description="发布一个结构清楚的招募项目，接收申请并在这里审核。"
              action={
                <Link to="/publish" className="button button-primary">
                  招队友
                </Link>
              }
            />
          )}
        </section>
      ) : (
        <section className="dashboard-section">
          <div className="section-heading">
            <h2>我提交的申请</h2>
            <span>查看进度或撤回待处理申请</span>
          </div>
          {submittedApplications.length ? (
            <div className="manage-list">
              {submittedApplications.map((application) => {
                const project = allProjects.find(
                  (item) => item.content_id === application.projectId,
                );
                return (
                  <article className="manage-card" key={application.id}>
                    <div className="manage-card-main">
                      <div className="manage-card-top">
                        <StatusPill status={applicationStatusLabel(application.status)} />
                        <span>提交于 {application.createdAt.slice(0, 10)}</span>
                      </div>
                      <h3>
                        {project ? (
                          <Link to={`/projects/${project.content_id}`}>{project.title}</Link>
                        ) : (
                          "项目已下线"
                        )}
                      </h3>
                      <p>
                        申请角色：{application.role} · 可投入时间：{application.availability}
                      </p>
                    </div>
                    <div className="manage-card-actions">
                      {project ? (
                        <Link
                          to={`/projects/${project.content_id}`}
                          className="button button-secondary button-small"
                        >
                          查看项目
                        </Link>
                      ) : null}
                      {application.status === "pending" ? (
                        <button
                          type="button"
                          className="button button-danger button-small"
                          onClick={() =>
                            updateApplicationStatus(application.id, "withdrawn")
                          }
                        >
                          撤回申请
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="还没有提交申请"
              description="从发现页选择项目，查看角色与时间要求后提交申请。"
              action={
                <Link to="/discover" className="button button-primary">
                  找项目
                </Link>
              }
            />
          )}
        </section>
      )}
    </div>
  );
}

function applicationStatusLabel(status: ApplicationStatus) {
  const labels: Record<ApplicationStatus, string> = {
    pending: "待处理",
    approved: "已通过",
    rejected: "未通过",
    withdrawn: "已撤回",
  };
  return labels[status];
}
