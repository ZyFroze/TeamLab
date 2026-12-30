import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { PageHeader, Tags } from "../components";
import { useApp } from "../AppContext";
import type { Profile } from "../types";

export function ProfilePage() {
  const { profile, saveProfile } = useApp();
  const [draft, setDraft] = useState<Profile>(profile);

  const completion = useMemo(() => {
    const checks = [
      draft.name.trim(),
      draft.major.trim(),
      draft.bio.trim(),
      draft.skills.length,
      draft.preferredRoles.length,
      draft.availability.trim(),
      draft.experiences.trim(),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [draft]);

  function setField<K extends keyof Profile>(key: K, value: Profile[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void Promise.resolve(saveProfile(draft)).catch(() => {});
  }

  return (
    <div className="container page">
      <PageHeader
        eyebrow="P06 个人档案"
        title="个人档案"
        description="让能力信息可比较，也让展示范围始终由你控制。"
        actions={
          <Link to="/settings" className="button button-secondary">
            隐私设置
          </Link>
        }
      />

      <nav className="profile-insights" aria-label="组队记录与活动">
        <Link to="/favorites"><strong>我的收藏</strong><span>查看感兴趣项目的招募与截止时间</span><b aria-hidden="true">›</b></Link>
        <Link to="/year-review"><strong>组队年报</strong><span>回顾一年来的项目与参与时间</span><b aria-hidden="true">›</b></Link>
      </nav>
      <section className="profile-summary panel">
        <span className="avatar avatar-xl">{draft.name.slice(0, 1) || "我"}</span>
        <div className="profile-summary-main">
          <h2>{draft.name || "未命名用户"}</h2>
          <p>
            {draft.major || "未填写专业"} · {draft.grade || "未填写年级"}
          </p>
          <Tags items={draft.skills} limit={6} />
        </div>
        <div className="completion-block">
          <strong>档案完整度 {completion}%</strong>
          <div className="completion-track">
            <span style={{ width: `${completion}%` }} />
          </div>
          <p>{completion < 100 ? "补充信息和相关经历，更容易判断能力匹配。" : "档案信息已完整，可继续更新。"}</p>
        </div>
      </section>

      <form className="profile-edit-layout" onSubmit={submit}>
        <div className="profile-form-column">
          <section className="panel form-section">
            <div className="section-heading">
              <h2>基本信息</h2>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>昵称</span>
                <input value={draft.name} onChange={(event) => setField("name", event.target.value)} />
              </label>
              <label className="field">
                <span>年级</span>
                <input value={draft.grade} onChange={(event) => setField("grade", event.target.value)} />
              </label>
            </div>
            <label className="field">
              <span>专业</span>
              <input value={draft.major} onChange={(event) => setField("major", event.target.value)} />
            </label>
            <label className="field">
              <span>个人简介</span>
              <textarea
                rows={4}
                value={draft.bio}
                onChange={(event) => setField("bio", event.target.value)}
              />
            </label>
          </section>

          <section className="panel form-section">
            <div className="section-heading">
              <h2>能力与偏好</h2>
              <span>使用顿号分隔多个词</span>
            </div>
            <label className="field">
              <span>技能标记</span>
              <input
                value={draft.skills.join("、")}
                onChange={(event) => setField("skills", splitTerms(event.target.value))}
              />
            </label>
            <label className="field">
              <span>愿意承担的角色</span>
              <input
                value={draft.preferredRoles.join("、")}
                onChange={(event) => setField("preferredRoles", splitTerms(event.target.value))}
              />
            </label>
            <label className="field">
              <span>可投入时间</span>
              <input
                value={draft.availability}
                onChange={(event) => setField("availability", event.target.value)}
              />
            </label>
          </section>

          <section className="panel form-section">
            <div className="section-heading">
              <h2>相关经历</h2>
              <span>一行一条</span>
            </div>
            <label className="field">
              <span>课程、竞赛、科研或项目经历</span>
              <textarea
                rows={8}
                value={draft.experiences}
                onChange={(event) => setField("experiences", event.target.value)}
              />
            </label>
          </section>

          <div className="form-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setDraft(profile)}
            >
              撤销修改
            </button>
            <button className="button button-primary" type="submit">
              保存档案
            </button>
          </div>
        </div>

        <aside className="profile-preview panel">
          <span className="preview-label">他人视角预览</span>
          <div className="profile-preview-head">
            <span className="avatar avatar-large">{draft.name.slice(0, 1)}</span>
            <div>
              <h3>{draft.name}</h3>
              <p>
                {draft.major} · {draft.grade}
              </p>
            </div>
          </div>
          <p>{draft.bio}</p>
          <div>
            <h4>技能</h4>
            <Tags items={draft.skills} />
          </div>
          <div>
            <h4>角色偏好</h4>
            <Tags items={draft.preferredRoles} variant="accent" />
          </div>
          <div>
            <h4>相关经历</h4>
            <p className="white-space">{draft.experiences}</p>
          </div>
          <div className="privacy-hint">
            可投入时间是否展示，由“账户与隐私设置”统一控制。
          </div>
        </aside>
      </form>
    </div>
  );
}

function splitTerms(value: string) {
  return value
    .split(/[、,，;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
