import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="container page not-found">
      <span>404</span>
      <h1>没有找到这个页面</h1>
      <p>链接可能已经过期，或者页面编号不正确。</p>
      <Link to="/" className="button button-primary">
        返回首页
      </Link>
    </div>
  );
}
