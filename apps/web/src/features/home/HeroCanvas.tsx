export function HeroCanvas() {
  return (
    <div className="hero-stage" aria-hidden="true">
      <div className="hero-stage__halo" />
      <div className="hero-window">
        <div className="hero-window__bar">
          <span className="hero-window__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="hero-window__title">产品叙事.jiemu</span>
          <span className="hero-window__meta">5 站</span>
        </div>
        <div className="hero-canvas">
          <div className="hero-canvas__grid" />
          <svg className="hero-path" viewBox="0 0 620 400" fill="none">
            <path
              d="M120 310 C 210 250, 230 150, 330 142 S 470 200, 520 110"
              stroke="rgba(255,107,69,.7)"
              strokeWidth="1.6"
              strokeDasharray="4 8"
            />
            <circle cx="120" cy="310" r="4" fill="#ff6b45" />
            <circle cx="330" cy="142" r="4" fill="#ff6b45" />
            <circle cx="520" cy="110" r="4" fill="#ff6b45" />
          </svg>

          <div className="hero-frame hero-frame--main">
            <span className="hero-frame__eyebrow">JIEMU / PRESENTATION</span>
            <h3>
              让想法
              <br />
              <em>展开</em>。
            </h3>
            <p>不是一页页翻过，而是让观众跟随镜头在想法之间穿行。</p>
            <span className="hero-frame__rule" />
          </div>

          <div className="hero-frame hero-frame--stat">
            <strong>83%</strong>
            <span>的观众只记得上一页</span>
          </div>

          <div className="hero-frame hero-frame--route">
            <span className="hero-frame__label">镜头路径</span>
            <div className="hero-route">
              <i className="is-active">1</i>
              <span />
              <i>2</i>
              <span />
              <i>3</i>
            </div>
          </div>

          <div className="hero-zoom">124%</div>
          <div className="hero-cursor">
            <span>你</span>
          </div>
        </div>
      </div>

      <div className="hero-chip hero-chip--canvas">
        <span className="hero-chip__dot" />
        无限画布
      </div>
      <div className="hero-chip hero-chip--motion">
        <span className="hero-chip__dot hero-chip__dot--lime" />
        镜头转场
      </div>
    </div>
  );
}
