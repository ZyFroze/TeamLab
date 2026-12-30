import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, PageHeader, ProjectCard } from "../components";
import { useApp } from "../AppContext";
import { recommendProjects } from "../projectInsights";

import terms from "../data/terms.json";

// 作业二词标记表。优选词先占位，避免把“论文写作”当作“学术写作”的变体。
const normalize = (value = "") => value.normalize("NFKC").trim().toLowerCase();
const preferred = new Map(Object.keys(terms).map(term=>[normalize(term),term]));
for (const [term,aliases] of Object.entries(terms)) {
  for (const alias of aliases) {
    const key = normalize(alias);
    if (key && !preferred.has(key)) preferred.set(key,term);
  }
}
const canonical = (value:string) => preferred.get(normalize(value)) ?? value;

export function DiscoverPage() {
  const { allProjects, profile, user, favorites, applications, ownedProjectIds, familiar } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const initialType = searchParams.get("type") ?? "";
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [projectType, setProjectType] = useState(initialType);
  const [domain, setDomain] = useState("");
  const [skill, setSkill] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("recommended");

  const ranked = useMemo(() => {
    if(!user)return [];
    const mine=applications.filter(a=>a.id.split(":")[1]===String(user.id));
    const joined=[...ownedProjectIds,...mine.filter(a=>a.status==="approved").map(a=>a.projectId)];
    return recommendProjects(allProjects,profile,favorites,joined,new Set([...joined,...mine.map(a=>a.projectId)]),
      new Map(familiar.map(p=>["USR-"+p.pid,p.count])));
  },[allProjects,profile,user,favorites,applications,ownedProjectIds,familiar]);
  const scores=useMemo(()=>new Map(ranked.map(item=>[item.project.content_id,item.score])),[ranked]);

  const domains = useMemo(
    () => [...new Set(allProjects.map((project) => project.subject_domain))].sort(),
    [allProjects],
  );
  const skills = useMemo(
    () =>
      [...new Set(allProjects.flatMap((project) => project.skill_required).map(canonical))]
        .filter(Boolean)
        .sort(),
    [allProjects],
  );

  const matched = preferred.get(normalize(query));
  const results = useMemo(() => {
    const normalized = normalize(query);
    const filtered = allProjects.filter((project) => {
      if (["仅链接可见","仅团队可见"].includes(project.visibility)) return false;
      if (!project.content_type.includes("项目招募")) return false;
      if (projectType && project.project_type !== projectType) return false;
      if (domain && project.subject_domain !== domain) return false;
      if (skill && !project.skill_required.map(canonical).includes(skill)) return false;
      if (status && project.recruitment_status !== status) return false;
      if (!normalized) return true;
      const fields = [
        project.project_type,
        project.recruitment_status,
        project.subject_domain,
        project.task_type,
        ...project.skill_required,
        ...project.role_required,
      ];
      if (matched && fields.some(value=>canonical(value)===matched)) return true;
      const haystack = normalize([project.title,project.summary,project.description,...fields].join(" "));
      return haystack.includes(normalized) || (!!matched && matched.length > 1 && haystack.includes(normalize(matched)));
    });
    return [...filtered].sort((a, b) => {
      if (sort === "deadline") return a.deadline.localeCompare(b.deadline);
      if (sort === "people") {
        return (a.team_size_current ?? 0) - (b.team_size_current ?? 0);
      }
      if (sort === "recommended") {
        const difference=(scores.get(b.content_id)??0)-(scores.get(a.content_id)??0);
        if(difference)return difference;
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [allProjects, matched, query, projectType, domain, skill, status, sort, scores]);

  function clearFilters() {
    setQuery("");
    setProjectType("");
    setDomain("");
    setSkill("");
    setStatus("");
    setSearchParams({});
  }

  const activeFilterCount = [projectType, domain, skill, status, query].filter(Boolean).length;

  return (
    <div className="container page discover-page">
      <PageHeader
        title="找项目"
        description="先缩小范围，再比较角色、技能、投入和时间，判断是否继续查看。"
      />
      {user&&<section className="panel recommend-section" aria-labelledby="recommend-title">
        <div className="section-heading"><h2 id="recommend-title">你可能感兴趣的项目</h2><Link to="/profile" className="text-link">完善个人档案</Link></div>
        <p>综合个人档案、收藏、组队经历和共同队员，最多展示 5 个仍在招募的项目。匹配度反映兴趣相关程度。</p>
        {ranked.length?<ol>{ranked.slice(0,5).map(({project,score,reasons})=><li key={project.content_id}>
          <div><Link to={"/projects/"+project.content_id}>{project.title}</Link><p>{reasons.join(" · ")}</p></div>
          <span className="recommend-score" aria-label={"匹配度 "+score+"%"}>{score}% <small>匹配</small></span>
        </li>)}</ol>:<p>暂时没有匹配的招募。补充技能、意向角色，或先收藏一个感兴趣的项目。</p>}
      </section>}
      <div className="discover-toolbar">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <span className="sr-only">搜索项目</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索项目、课程名、竞赛名、技能或角色"
          />
        </label>
        <button
          className="button button-secondary filter-toggle"
          type="button"
          onClick={() => setFiltersOpen((value) => !value)}
          aria-expanded={filtersOpen}
        >
          筛选{activeFilterCount ? ` (${activeFilterCount})` : ""}
        </button>
      </div>

      <div className="discover-layout">
        <aside className={`filter-panel ${filtersOpen ? "is-open" : ""}`}>
          <div className="filter-panel-head">
            <h2>筛选条件</h2>
            <button type="button" className="text-button" onClick={clearFilters}>
              清空
            </button>
          </div>
          <FilterSelect
            label="项目类型"
            value={projectType}
            onChange={setProjectType}
            options={[
              "课程小组作业",
              "学科竞赛",
              "科研训练",
              "创新创业项目",
            ]}
          />
          <FilterSelect label="学科领域" value={domain} onChange={setDomain} options={domains} />
          <FilterSelect label="技能" value={skill} onChange={setSkill} options={skills} />
          <FilterSelect
            label="招募状态"
            value={status}
            onChange={setStatus}
            options={["待开放", "招募中", "即将满员", "已关闭"]}
          />
          <div className="filter-note">
            <strong>组合筛选</strong>
            <p>项目类型用于归属，学科、技能和状态用于横向发现。</p>
          </div>
        </aside>

        <section className="results-panel">
          {matched && normalize(query)!==normalize(matched) && (
            <p className="form-hint" role="status">同时搜索优选术语「{matched}」</p>
          )}
          <div className="results-head">
            <div>
              <strong>找到 {results.length} 个公开项目</strong>
              <span>{activeFilterCount ? `已应用 ${activeFilterCount} 个条件` : "展示全部示例内容"}</span>
            </div>
            <label className="sort-select">
              <span>排序</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="recommended">按个人档案推荐</option><option value="recent">最近更新</option>
                <option value="deadline">截止日期</option>
                <option value="people">当前人数</option>
              </select>
            </label>
          </div>
          {results.length ? (
            <div className="project-grid project-grid-dense">
              {results.map((project) => (
                <ProjectCard key={project.content_id} project={project} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="暂时没有匹配项目"
              description="尝试减少筛选条件，或换一个技能、学科关键词。"
              action={
                <button type="button" className="button button-primary" onClick={clearFilters}>
                  清空筛选
                </button>
              }
            />
          )}
          <div className="discover-back">
            <Link to="/" className="text-link">
              ← 返回首页
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="filter-group">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">全部</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
