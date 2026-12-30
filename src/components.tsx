import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useApp } from "./AppContext";
import { assetUrl } from "./assets";
import type { ProjectItem } from "./types";

gsap.registerPlugin(useGSAP);

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);
  return null;
}

const navItems = [
  { to: "/", label: "首页", end: true },
  { to: "/discover", label: "找项目" },
  { to: "/publish", label: "招队友" },
  { to: "/me", label: "组队记录" },
  { to: "/lab", label: "团队群聊" },
  { to: "/profile", label: "个人中心" },
  { to: "/guide", label: "使用指南" },
];

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { toast, profile, user, pendingCount, unread } = useApp();
  const unreadCount=unread.reduce((sum,room)=>sum+room.n,0);
  const mainRef = useRef<HTMLElement>(null);
  const location = useLocation();

  useGSAP(
    () => {
      if (location.pathname === "/") return;
      const target = mainRef.current?.querySelector(".page-heading");
      if (!target) return;
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          target,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.58,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
        );
      });
      return () => media.revert();
    },
    { dependencies: [location.pathname], scope: mainRef },
  );

  function skipToContent(event: ReactMouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    mainRef.current?.focus({ preventScroll: true });
    mainRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  const isHome = location.pathname === "/" || location.pathname === "/index.html";

  return (
    <>
      <ScrollToTop />
      <header className="site-header nav">
        <div className="container wrap header-inner">
          <a className="skip-link" href="#main-content" onClick={skipToContent}>
            跳到主要内容
          </a>
          <Link to="/" className="brand" aria-label="TeamLab 首页">
            <img src={assetUrl("teamlab-logo.png")} alt="" />
            <span>
              <strong>组队实验室</strong>
              <small>TeamLab</small>
            </span>
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="site-navigation"
            aria-label={menuOpen ? "关闭菜单" : "打开菜单"}
            onClick={() => setMenuOpen((value) => !value)}
          >
            菜单{pendingCount+unreadCount>0&&<span className="nav-notice" aria-label="有新提醒" />}
          </button>
          <nav
            id="site-navigation"
            className={`site-nav ${menuOpen ? "is-open" : ""}`}
            aria-label="主导航"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => (isActive ? "active" : undefined)}
              >
                {item.label}
                {((item.to==="/me"&&pendingCount>0)||(item.to==="/lab"&&unreadCount>0))&&
                  <span className="nav-notice" role="status" aria-label={item.to==="/me"?pendingCount+" 个待审核申请":unreadCount+" 条未读消息"} />}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            {user ? (
              <NavLink to="/account" className="avatar-link account-name">{profile.name || user.name}</NavLink>
            ) : (
              <NavLink to="/account" className="avatar-link">登录 / 注册</NavLink>
            )}
            
          </div>
        </div>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        {/* 离线预览提示由 OpenAI Codex（GPT-6 系列）辅助生成。 */}
        {window.location.protocol==="file:" && location.pathname!=="/" && <div className="offline-notice">离线示例 · 可以浏览和试填，保存、发送及账号操作需启动服务器。</div>}
        <Outlet />
      </main>
      {!isHome ? (
        <footer className="site-footer">
          <div className="container wrap footer-grid">
            <div>
              <strong>TeamLab 组队实验室</strong>
              <p>面向高校学生的公开学术与竞赛组队信息平台。</p>
            </div>
            <div className="footer-links">
              <Link to="/guide">使用指南</Link>
              <Link to="/settings">隐私与安全</Link>
              <Link to="/me">组队记录</Link>
            </div>
            <div className="footer-note">
              <span>课程作业演示版 · 2026</span>
              <span className="footer-credit">
                Photographs via Unsplash · 仅作说明性视觉
              </span>
            </div>
          </div>
        </footer>
      ) : null}
      {toast ? (
        <div
          className={`toast toast-${toast.tone ?? "default"}`}
          role="status"
          aria-live="polite"
        >
          {toast.text}
        </div>
      ) : null}
    </>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-heading-actions">{actions}</div> : null}
    </div>
  );
}

export function Tags({
  items,
  limit,
  variant = "default",
}: {
  items: string[];
  limit?: number;
  variant?: "default" | "accent" | "warning";
}) {
  const uniqueItems = items.filter((item, index) => items.indexOf(item) === index);
  return (
    <div className="tag-row">
      {uniqueItems.slice(0, limit ?? uniqueItems.length).map((item) => (
        <span key={item} className={`tag tag-${variant}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "招募中" || status === "已通过"
      ? "success"
      : status === "待处理" || status === "即将满员" || status === "待小组核验"
        ? "warning"
        : status === "已关闭" || status === "未通过"
          ? "muted"
          : "info";
  return <span className={`status-pill status-${tone}`}>{status}</span>;
}

export function FavoriteButton({project}:{project:ProjectItem}) {
  const {user, favorites, setFavorite}=useApp();
  const [busy,setBusy]=useState(false);
  const saved=favorites.includes(project.content_id);
  if(!user)return <Link className="favorite-button" to="/account" aria-label="登录后收藏">☆ <span>收藏</span></Link>;
  return <button type="button" className="favorite-button" aria-pressed={saved} disabled={busy} onClick={async()=>{
    setBusy(true);
    try{await setFavorite(project.content_id,!saved);}catch{/* 状态由全局提示显示 */}
    finally{setBusy(false);}
  }}><span aria-hidden="true">{saved?"★":"☆"}</span> {saved?"已收藏":"收藏"}</button>;
}

export function ProjectCard({ project }: { project: ProjectItem }) {
  return (
    <article className="project-card">
      <div className="project-card-top">
        <span>{project.project_type}</span>
        <div className="project-card-indicators"><StatusPill status={project.recruitment_status} /><FavoriteButton project={project}/></div>
      </div>
      <Link to={`/projects/${project.content_id}`} className="project-card-title">
        {project.title}
      </Link>
      <p className="project-card-summary">{project.summary}</p>
      <Tags items={project.skill_required} limit={3} />
      <div className="project-card-footer">
        <span>{project.role_required.join(" · ")}</span>
        <span>{project.time_commitment}</span>
      </div>
      <Link to={`/projects/${project.content_id}`} className="card-link" aria-label={`查看${project.title}`}>
        查看详情
      </Link>
    </article>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-mark">0</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function DemoNote() {
  return (
    <div className="note">
      <span className="note-icon">i</span>
      <div>
        <strong>课程演示数据</strong>
        <p>页面中的招募、人数、日期与用户均为示例，不构成真实活动或官方通知。</p>
      </div>
    </div>
  );
}
