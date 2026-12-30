import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../components";

const faqs = [
  {
    question: "申请后多久会收到反馈？",
    answer:
      "由项目发起者审核，暂无固定时限。请在“组队记录 → 我的申请”查看结果。",
  },
  {
    question: "联系方式会公开吗？",
    answer:
      "不会。公开页面只展示项目要求、角色和申请入口。手机号、微信号、学号和住址不进入公开元数据。",
  },
  {
    question: "发布前会有人核验内容吗？",
    answer:
      "试用站检查日期和名额，暂未启用人工内容核验。草稿仅本人可见，发布后按所选范围展示。申请前请自行核实来源。",
  },
  {
    question: "可以同时申请多个项目吗？",
    answer:
      "可以。但应在申请说明中如实填写可投入时间，并在确认组队后撤回其他不再考虑的申请。",
  },
];

const guideSections = [
  { id: "publish-guide", label: "招队友" },
  { id: "apply-guide", label: "申请与反馈" },
  { id: "verify-guide", label: "信息核验" },
  { id: "privacy-guide", label: "隐私与安全" },
  { id: "faq", label: "常见问题" },
];

export function GuidePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  return (
    <div className="container page guide-page">
      <PageHeader
        eyebrow="P08 使用指南"
        title="使用指南与信息核验"
        description="把发布、申请和核验规则写成可执行步骤，减少信息缺口。"
      />
      <div className="guide-layout">
        <aside className="guide-nav panel">
          <h2>使用指南</h2>
          {guideSections.map((item) => (
            <button key={item.id} type="button" onClick={() => scrollToSection(item.id)}>
              {item.label}
            </button>
          ))}
          <div className="info-box">
            <strong>需要帮助？</strong>
            <p>发现错误或不当内容时，请记录页面编号、区块编号和问题类型。</p>
          </div>
        </aside>
        <div className="guide-content">
          <section className="panel guide-article" id="publish-guide">
            <span className="eyebrow">01 · 招队友</span>
            <h2>让项目信息足够明确</h2>
            <p>
              发布前先确认项目类型、目标和缺口角色。标题优先写课程名、竞赛名或研究主题，摘要说明当前人数和需要承担的任务。
            </p>
            <div className="check-grid">
              <span>✓ 目标是否具体</span>
              <span>✓ 角色是否互补</span>
              <span>✓ 时间是否可执行</span>
              <span>✓ 来源是否可追溯</span>
            </div>
            <p className="warning-text">
              不要使用“都可以”“人数不限”等无法帮助参与者判断的表述。
            </p>
          </section>
          <section className="panel guide-article" id="apply-guide">
            <span className="eyebrow">02 · 申请与反馈</span>
            <h2>申请后到“组队记录”查看进度</h2>
            <p>
              申请人应说明相关经历、可投入时间和希望承担的角色。发起者在“我发起的招募”审核，申请人在“我的申请”查看结果。通过后，双方可在“团队群聊”讨论进度、收发文件。
            </p>
            <div className="process-inline">
              <span>查看详情</span>
              <b>→</b>
              <span>提交申请</span>
              <b>→</b>
              <span>发起者审核</span>
              <b>→</b>
              <span>状态反馈</span>
            </div>
          </section>
          <section className="panel guide-article" id="verify-guide">
            <span className="eyebrow">03 · 信息核验</span>
            <h2>来源和日期共同决定信息是否新鲜</h2>
            <div className="verify-grid">
              <div>
                <strong>来源</strong>
                <p>课程名录、竞赛官网、学校通知或项目发起者。</p>
              </div>
              <div>
                <strong>日期</strong>
                <p>官方节点与示例节点分开显示，过期内容关闭申请。</p>
              </div>
              <div>
                <strong>状态</strong>
                <p>待开放、招募中、即将满员和已关闭表示招募进度，不能说明来源已经核实。</p>
              </div>
            </div>
          </section>
          <section className="panel guide-article" id="privacy-guide">
            <span className="eyebrow">04 · 隐私与安全</span>
            <h2>公开信息不等于公开个人联系方式</h2>
            <p>
              项目申请通过后，双方可进入平台内的受控沟通流程。公开页面不展示手机号、微信号、学号和住址；用户可以随时在
              <Link to="/settings">账户与隐私设置</Link> 中调整字段可见范围。
            </p>
          </section>
          <section className="panel faq-section" id="faq">
            <div className="section-heading">
              <h2>常见问题</h2>
            </div>
            {faqs.map((item, index) => (
              <div className="faq-item" key={item.question}>
                <button type="button" onClick={() => setOpenFaq(openFaq === index ? null : index)}>
                  <span>{item.question}</span>
                  <b>{openFaq === index ? "−" : "+"}</b>
                </button>
                {openFaq === index ? <p>{item.answer}</p> : null}
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
