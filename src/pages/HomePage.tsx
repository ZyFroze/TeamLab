import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useApp } from "../AppContext";
import { assetUrl } from "../assets";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const categoryDetails: Record<
  string,
  { number: string; examples: string; tone: string }
> = {
  课程小组作业: { number: "01", examples: "实验 · 调研 · 报告 · 展示", tone: "paper" },
  学科竞赛: { number: "02", examples: "算法 · 工程 · 设计 · 策划", tone: "cobalt" },
  科研训练: { number: "03", examples: "文献 · 实验 · 分析 · 调查", tone: "graphite" },
  创新创业项目: { number: "04", examples: "产品 · 服务 · 运营 · 转化", tone: "photo" },
};

const workflow = [
  { step: "01", title: "说明要做什么", detail: "写清任务、已有基础和预期产出。" },
  { step: "02", title: "列出互补角色", detail: "用技能、角色和投入时间描述缺口。" },
  { step: "03", title: "提交申请", detail: "复用个人档案，再补充项目专属说明。" },
  { step: "04", title: "查看并确认结果", detail: "发起者审核后，在个人中心同步状态。" },
];

function CategoryGlyph({ type }: { type: string }) {
  if (type === "学科竞赛") {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <circle cx="9" cy="9" r="3.2" />
        <circle cx="23" cy="9" r="3.2" />
        <circle cx="16" cy="23" r="3.2" />
        <path d="M11.7 10.7 14.3 20M20.3 10.7 17.7 20M12.2 9h7.6" />
      </svg>
    );
  }
  if (type === "科研训练") {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path d="M12 5h8M13.5 5v8.2L7.8 24a2.2 2.2 0 0 0 2 3.2h12.4a2.2 2.2 0 0 0 2-3.2l-5.7-10.8V5" />
        <path d="M10.8 21.5h10.4M14 17h4" />
      </svg>
    );
  }
  if (type === "创新创业项目") {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path d="M16 4.5c5.4 2.1 7.2 6.8 6 12.4-2.2-.4-4.1-1.5-6-3.8-1.9 2.3-3.8 3.4-6 3.8-1.2-5.6.6-10.3 6-12.4Z" />
        <path d="M12.5 18.2 11 23l4.8-2 5 2-1.5-4.8M16 10.5v7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="8" y="6" width="16" height="21" rx="2.5" />
      <path d="M12 12h8M12 17h8M12 22h5M13 6V4.5h6V6" />
    </svg>
  );
}

export function HomePage() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const rootRef = useRef<HTMLElement>(null);
  const { allProjects } = useApp();

  useGSAP(
    () => {
      const scope = rootRef.current?.parentElement ?? rootRef.current;
      if (!scope) return;
      const q = gsap.utils.selector(scope);
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
        timeline
          .fromTo(
            q(".hero-title-line > span"),
            { yPercent: 110 },
            { yPercent: 0, duration: 0.82, stagger: 0.09 },
          )
          .fromTo(
            q(".hero-kicker, .hero-lead, .home-search-label, .hero-search, .hero-proof, .hero-actions"),
            { y: 16, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.5, stagger: 0.07 },
            "-=0.42",
          )
          .fromTo(
            q(".hero-photo img"),
            { scale: 1.045 },
            { scale: 1, duration: 1.15, ease: "power2.out" },
            0,
          );

        const irisImage = scope.querySelector(".iris-photo img");
        const irisSection = scope.querySelector(".iris-section");
        if (irisImage && irisSection) {
          gsap.fromTo(
            irisImage,
            { clipPath: "circle(13% at 52% 50%)", scale: 1.025 },
            {
              clipPath: "circle(112% at 52% 50%)",
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: irisSection,
                start: "top 72%",
                end: "bottom 68%",
                scrub: 0.8,
              },
            },
          );
        }
      });

      media.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(q(".hero-title-line > span, .hero-lead, .hero-search, .hero-proof"), {
          clearProps: "all",
        });
        gsap.set(q(".iris-photo img"), { clipPath: "circle(112% at 52% 50%)" });
      });
      return () => media.revert();
    },
    { scope: rootRef },
  );

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    navigate(`/discover${params.size ? `?${params}` : ""}`);
  }

  const previewProjects = ["CUR-01", "COM-04", "RES-05"]
    .map((id) => allProjects.find((item) => item.content_id === id))
    .filter(Boolean);

  return (
    <>
      <section ref={rootRef} className="landing-hero" data-enter aria-labelledby="home-title">
        <div className="container wrap landing-hero-grid">
          <div className="landing-hero-copy hero-text">
            <div className="hero-kicker">
              <span className="live-dot" aria-hidden="true" />
              覆盖课程小组作业、学科竞赛、科研训练与创新创业项目
            </div>
            <h1 id="home-title" className="landing-title">
              <span className="hero-title-line">
                <span>高校学生</span>
              </span>
              <span className="hero-title-line">
                <span>项目组队平台</span>
              </span>
            </h1>
            <p className="hero-lead">
              把课程任务、竞赛角色、科研方向和项目分工整理成可比较的公开信息。当前展示
              60 个公开项目示例，发起者与参与者共用同一套字段。
            </p>
            <label className="home-search-label" htmlFor="home-search">
              搜索公开项目
            </label>
            <form className="landing-search hero-search" onSubmit={submitSearch} role="search">
              <span aria-hidden="true">⌕</span>
              <input
                id="home-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="输入课程、竞赛、技能或角色"
              />
              <button className="button button-primary" type="submit">
                找项目
              </button>
            </form>
            <div className="hero-actions">
              <Link to="/publish" className="button button-primary">
                招队友
              </Link>
            </div>
            <div className="hero-proof">
              <div>
                <strong>60</strong>
                <span>个公开项目示例</span>
              </div>
              <div>
                <strong>4</strong>
                <span>类协作场景</span>
              </div>
              <div>
                <strong>9</strong>
                <span>个完整页面</span>
              </div>
            </div>
          </div>
          <div className="hero-photo">
            <img
              src={assetUrl("images/students-collaboration.jpg")}
              alt="三名学生在桌边使用电脑讨论项目"
              data-source="stand-in"
              data-subject="students collaborating"
              fetchPriority="high"
            />
            <div className="hero-project-chip" aria-hidden="true">
              <span>当前招募</span>
              <strong>电子工程实训</strong>
              <p>硬件协作 · 每周 4–6 小时</p>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section product-section" id="product">
        <div className="container wrap">
          <div className="landing-section-head">
            <span className="eyebrow">项目发现界面</span>
            <h2>项目发现与组合筛选</h2>
            <p>
              在同一个界面按项目类型、学科、技能和状态筛选，再比较角色、人数与投入，不用先跳到聊天群翻聊天记录。
            </p>
          </div>
          <div className="app-window" data-ui>
            <div className="app-window-bar">
              <div className="window-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span>teamlab.local/discover</span>
              <span className="mono-label">60 PROJECTS</span>
            </div>
            <div className="app-window-body">
              <aside className="app-sidebar">
                <span className="app-mini-label">筛选项目</span>
                <strong>全部项目</strong>
                <span>课程小组作业</span>
                <span>学科竞赛</span>
                <span>科研训练</span>
                <span>创新创业项目</span>
                <span className="app-mini-label">热门技能</span>
                <div className="app-chip-row">
                  <i>Python</i>
                  <i>数据分析</i>
                  <i>实验操作</i>
                </div>
              </aside>
              <div className="app-results">
                <div className="app-results-head">
                  <div>
                    <strong>找项目</strong>
                    <span>按最近更新排序 · 60 个结果</span>
                  </div>
                  <span className="app-search-mock">搜索项目、课程或竞赛</span>
                </div>
                <div className="app-project-list">
                  {previewProjects.map((project) =>
                    project ? (
                      <Link
                        key={project.content_id}
                        to={`/projects/${project.content_id}`}
                        className="app-project-row"
                      >
                        <CategoryGlyph type={project.project_type} />
                        <div>
                          <span>{project.project_type}</span>
                          <strong>{project.title}</strong>
                          <p>{project.summary}</p>
                        </div>
                        <div className="app-project-meta">
                          <b>{project.recruitment_status}</b>
                          <span>{project.time_commitment}</span>
                          <small>
                            {project.team_size_current}/{project.team_size_target} 人
                          </small>
                        </div>
                      </Link>
                    ) : null,
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section iris-section" data-gsap-moment="iris-opens">
        <div className="container wrap iris-grid">
          <div className="iris-copy">
            <span className="eyebrow">从发现到组队</span>
            <h2>申请前核验项目</h2>
            <p>
              项目详情把技能要求、任务边界、时间投入和来源放在同一条阅读路径里。申请时复用个人档案，发起者收到的材料也使用同一套字段。
            </p>
            <Link to="/guide" className="text-link">
              查看申请与核验规则 →
            </Link>
          </div>
          <div className="iris-photo">
            <img
              src={assetUrl("images/team-review.jpg")}
              alt="学生在电脑前一起查看项目资料"
              loading="lazy"
              data-source="stand-in"
              data-subject="team reviewing work together"
            />
          </div>
        </div>
      </section>

      <section className="landing-section types-section">
        <div className="container wrap">
          <div className="landing-section-head">
            <span className="eyebrow">四类协作场景</span>
            <h2>四类公开组队项目</h2>
          </div>
          <div className="landing-type-grid">
            {Object.entries(categoryDetails).map(([type, details]) => (
              <Link
                key={type}
                to={`/discover?type=${encodeURIComponent(type)}`}
                className={`landing-type-card tone-${details.tone}`}
              >
                <span className="type-card-number">{details.number}</span>
                {details.tone === "photo" ? (
                  <img
                    className="type-card-photo"
                    src={assetUrl("images/team-table.jpg")}
                    alt=""
                    loading="lazy"
                    data-source="stand-in"
                    data-subject="team working around a table"
                  />
                ) : null}
                <CategoryGlyph type={type} />
                <div>
                  <h3>{type}</h3>
                  <p>{details.examples}</p>
                </div>
                <span className="type-card-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section workflow-section">
        <div className="container wrap workflow-grid">
          <div className="workflow-photo">
            <img
              src={assetUrl("images/students-study.jpg")}
              alt="一名学生在笔记本电脑前查看资料"
              loading="lazy"
              data-source="stand-in"
              data-subject="student working on laptop"
            />
          </div>
          <div className="workflow-copy">
            <span className="eyebrow">从信息到组队</span>
            <h2>组队的四步流程</h2>
            <div className="workflow-list">
              {workflow.map((item) => (
                <div key={item.step} className="workflow-item">
                  <span>{item.step}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-close">
        <div className="container wrap landing-close-inner">
          <div className="landing-close-copy">
            <span className="eyebrow">开始一次清楚的组队</span>
            <h2>写清需求，找到队友。</h2>
            <p className="closing-lead">
              从课程作业到创新创业项目，把角色、时间、技能和来源放在同一条信息里，让双方先判断，再申请。
            </p>
            <ul className="closing-points">
              <li>任务边界写清</li>
              <li>角色与投入可比较</li>
              <li>申请结果有记录</li>
            </ul>
          </div>
          <div className="landing-close-side">
            <div className="closing-preview" data-ui aria-hidden="true">
              <div className="closing-preview-top">
                <span>招募信息预览</span>
                <b>招募中</b>
              </div>
              <strong>电子工程实训｜硬件协作</strong>
              <p>每周 4–6 小时 · 当前 2/4 人</p>
              <div className="closing-progress">
                <span />
              </div>
              <div className="closing-fields">
                <div>
                  <span>招募角色</span>
                  <strong>硬件协作 · 文档整理</strong>
                </div>
                <div>
                  <span>每周投入</span>
                  <strong>4–6 小时，周末可协作</strong>
                </div>
                <div>
                  <span>任务产出</span>
                  <strong>电路复核 · 测试记录 · 小组报告</strong>
                </div>
                <div>
                  <span>信息来源</span>
                  <strong>课程名录 · 已核验字段</strong>
                </div>
              </div>
              <div className="closing-preview-foot">
                <span>角色已写清</span>
                <span>时间可比较</span>
              </div>
            </div>
            <div className="landing-close-actions">
              <Link to="/publish" className="button button-primary">
                招队友
              </Link>
              <Link to="/discover" className="button button-secondary">
                浏览公开项目
              </Link>
            </div>
          </div>
          <div className="home-footer">
            TeamLab 组队实验室 · 课程作业演示版 2026 · Photographs via Unsplash
          </div>
        </div>
      </section>
    </>
  );
}
