import { useState, type FormEvent } from "react";
import { PageHeader } from "../components";
import { useApp } from "../AppContext";
import type { PrivacySettings } from "../types";

export function SettingsPage() {
  const { profile, settings, saveSettings } = useApp();
  const [draft, setDraft] = useState<PrivacySettings>(settings);

  function setField<K extends keyof PrivacySettings>(key: K, value: PrivacySettings[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void Promise.resolve(saveSettings(draft)).catch(() => {});
  }


  return (
    <div className="container page settings-page">
      <PageHeader
        eyebrow="P09 账户与隐私"
        title="账户与隐私设置"
        description="把个人资料可见范围、通知和个人数据控制放在同一处。"
      />

      <form className="settings-grid" onSubmit={submit}>
        <section className="panel settings-card account-summary">
          <div className="section-heading">
            <h2>账户信息</h2>
            <span>校内认证 *</span>
          </div>
          <div className="profile-row">
            <span className="avatar avatar-large">{profile.name.slice(0, 1)}</span>
            <div>
              <h3>{profile.name}</h3>
              <p>
                {profile.major} · {profile.grade}
              </p>
              <span className="inline-note">校内身份：演示认证</span>
            </div>
          </div>
        </section>

        <section className="panel settings-card">
          <div className="section-heading">
            <h2>公开范围</h2>
            <span>按字段控制</span>
          </div>
          <VisibilityField
            label="基础信息与技能"
            value={draft.profileVisibility}
            onChange={(value) => setField("profileVisibility", value)}
          />
          <VisibilityField
            label="相关经历"
            value={draft.experienceVisibility}
            onChange={(value) => setField("experienceVisibility", value)}
          />
          <VisibilityField
            label="可投入时间"
            value={draft.availabilityVisibility}
            onChange={(value) => setField("availabilityVisibility", value)}
          />
        </section>

        <section className="panel settings-card">
          <div className="section-heading">
            <h2>通知偏好</h2>
          </div>
          <Toggle
            label="有新的项目申请"
            checked={draft.applicationNotifications}
            onChange={(checked) => setField("applicationNotifications", checked)}
          />
          <Toggle
            label="申请结果更新"
            checked={draft.resultNotifications}
            onChange={(checked) => setField("resultNotifications", checked)}
          />
          <Toggle
            label="每周项目推荐"
            checked={draft.weeklyRecommendations}
            onChange={(checked) => setField("weeklyRecommendations", checked)}
          />
        </section>

        <section className="panel settings-card">
          <div className="section-heading">
            <h2>最近授权</h2>
          </div>
          <div className="history-list">
            <div>
              <span>电子工程实训项目</span>
              <strong>技能、经历</strong>
              <small>11-18 18:42</small>
            </div>
            <div>
              <span>ACM-ICPC 训练队</span>
              <strong>技能、投入时间</strong>
              <small>11-16 20:10</small>
            </div>
          </div>
        </section>

        <section className="panel settings-card data-actions">
          <div>
            <h2>本地演示数据</h2>
            <p>个人档案与申请记录由账号同步。</p>
          </div>
          
        </section>

        <div className="settings-save">
          <p>修改仅在保存后生效。</p>
          <div className="form-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setDraft(settings)}
            >
              撤销修改
            </button>
            <button className="button button-primary" type="submit">
              保存设置
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function VisibilityField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: PrivacySettings["profileVisibility"];
  onChange: (value: PrivacySettings["profileVisibility"]) => void;
}) {
  return (
    <label className="settings-row">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as typeof value)}>
        <option>申请对象可见</option>
        <option>校内公开</option>
        <option>仅自己可见</option>
      </select>
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="toggle-visual" aria-hidden="true" />
    </label>
  );
}
