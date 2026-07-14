const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const qrcode = require('qrcode');

const app = express();
const PORT = process.env.PORT || 3000;

// Config
const CONTENT_FILE = path.join(__dirname, 'content.json');
const IMAGES_DIR = path.join(__dirname, 'images');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const ADMIN_PASSWORD = 'qifu2024';

// Ensure directories exist
[IMAGES_DIR, UPLOADS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/style.css', express.static(path.join(__dirname, 'style.css')));
app.use('/images', express.static(IMAGES_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = file.fieldname === 'logo' ? IMAGES_DIR : UPLOADS_DIR;
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ===== Helpers =====
function readContent() {
  try {
    return JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf-8'));
  } catch (e) {
    console.error('Failed to read content.json:', e.message);
    return null;
  }
}

function writeContent(data) {
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ===== Template Rendering =====
function renderPage(content) {
  const c = content;
  const s = c.site;
  const h = c.hero;
  const f = c.functions;
  const hl = c.highlights;
  const w = c.whyUs;
  const cs = c.cases;
  const ct = c.contact;

  // Build cases HTML
  const casesHTML = cs.items.map((item, i) => {
    let logoHTML;
    if (item.logoType === 'image' && item.logoImage) {
      logoHTML = `<img src="${esc(item.logoImage)}" alt="${esc(item.title)}" class="case-logo-img">`;
    } else {
      logoHTML = `<div class="case-logo">${esc(item.logoText || '')}</div>`;
    }

    const delayClass = i <= 3 ? ` reveal-delay-${i > 0 ? i : ''}` : (i === 4 ? '' : ` reveal-delay-${(i - 4) + 1}`);
    const revealClass = i < 4 ? `reveal${delayClass}` : `reveal${delayClass}`;

    const metricsHTML = item.metrics.map(m =>
      `<div class="case-metric"><div class="val ${esc(m.className)}">${esc(m.val)}</div><div class="lbl">${esc(m.label)}</div></div>`
    ).join('\n              ');

    return `
      <div class="case-card ${revealClass}">
        <div class="case-cover ${esc(item.coverClass)}">
          <span class="case-badge">${esc(item.badge)}</span>
          ${logoHTML}
        </div>
        <div class="case-body">
          <h4>${esc(item.title)}</h4>
          <div class="case-scene">${esc(item.scene)}</div>
          <p>${esc(item.description)}</p>
          <div class="case-metrics">
            ${metricsHTML}
          </div>
        </div>
      </div>`;
  }).join('\n');

  // Build platforms HTML
  const platformsHTML = f.platforms.map((p, i) => {
    const delay = i > 0 ? ` reveal-delay-${i}` : '';
    const iconColor = p.color === 'blue' ? '#1e40af' : p.color === 'teal' ? '#0d9488' : '#f59e0b';

    let iconSVG;
    if (p.color === 'blue') {
      iconSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
    } else if (p.color === 'teal') {
      iconSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`;
    } else {
      iconSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`;
    }

    const tagsHTML = p.tags.map(t => `<span class="func-tag">${esc(t)}</span>`).join('\n          ');

    return `
      <div class="function-card reveal${delay}" data-color="${esc(p.color)}">
        <div class="func-num">${esc(p.num)}</div>
        <div class="func-icon">${iconSVG}</div>
        <h3>${esc(p.title)}</h3>
        <div class="func-subtitle">${esc(p.subtitle)}</div>
        <p class="func-desc">${esc(p.description)}</p>
        <div class="func-features">
          ${tagsHTML}
        </div>
      </div>`;
  }).join('\n');

  // Build highlights HTML
  const highlightsHTML = hl.items.map((item, i) => {
    const delays = [0, 1, 2, 0, 1, 2];
    const delayClass = delays[i] > 0 ? ` reveal-delay-${delays[i]}` : '';
    return `
      <div class="highlight-item reveal${delayClass}">
        <div class="highlight-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
        </div>
        <h4>${esc(item.title)}</h4>
        <p>${esc(item.desc)}</p>
      </div>`;
  }).join('\n');

  // Build why us HTML
  const whyHTML = w.items.map((item, i) => {
    const delayClass = i > 0 ? ` reveal-delay-${i}` : '';
    return `
      <div class="why-item reveal${delayClass}">
        <div class="why-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        </div>
        <div>
          <h4>${esc(item.title)}</h4>
          <p>${esc(item.desc)}</p>
        </div>
      </div>`;
  }).join('\n');

  // Build stats HTML
  const statsHTML = c.stats.map((st, i) => {
    const delayClass = i > 0 ? ` reveal-delay-${i}` : '';
    return `
    <div class="stat-item reveal${delayClass}" data-target="${esc(st.value)}">
      <div class="number"><span class="counter" data-count="${esc(st.value)}">0</span><span class="suffix">${esc(st.suffix)}</span></div>
      <div class="label">${esc(st.label)}</div>
    </div>`;
  }).join('\n');

  // Generate QR code SVG
  const qrSVG = generateQRSVG(ct.qrUrl || 'https://www.qifutech.com/contact');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(s.title)}</title>
<meta name="description" content="${esc(s.description)}">
<link rel="stylesheet" href="style.css">
</head>
<body>

<!-- ===== Navigation ===== -->
<nav class="nav" id="nav">
  <div class="container">
    <a href="#" class="logo">
      <div class="logo-icon">${esc(s.logoText)}</div>
      <span>${esc(s.companyName)}</span>
    </a>
    <ul class="nav-links" id="navLinks">
      <li><a href="#functions">业务平台</a></li>
      <li><a href="#highlights">产品特性</a></li>
      <li><a href="#cases">客户案例</a></li>
      <li><a href="#why">为什么选我们</a></li>
      <li><a href="#contact">联系我们</a></li>
      <li><a href="#contact" class="nav-cta">免费咨询</a></li>
    </ul>
    <div class="mobile-toggle" id="mobileToggle">
      <span></span><span></span><span></span>
    </div>
  </div>
</nav>

<!-- ===== Hero ===== -->
<section class="hero" id="home">
  <div class="container">
    <div class="hero-content reveal active">
      <div class="hero-badge">
        <span class="dot"></span>
        ${esc(h.badge)}
      </div>
      <h1>
        ${esc(h.titleLine1)}<br>
        ${esc(h.titleLine2)}<span class="gradient-text">${esc(h.titleHighlight)}</span>
      </h1>
      <p class="lead">${esc(h.description)}</p>
      <div class="hero-actions">
        <a href="${esc(h.btnPrimaryLink)}" class="btn-primary">
          ${esc(h.btnPrimaryText)}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </a>
        <a href="${esc(h.btnSecondaryLink)}" class="btn-secondary">${esc(h.btnSecondaryText)}</a>
      </div>
    </div>
    <div class="hero-visual reveal reveal-delay-2 active">
      <div class="hero-mockup">
        <div class="mockup-header">
          <span class="dot"></span><span class="dot"></span><span class="dot"></span>
          <span>启赋 · 经营驾驶舱</span>
        </div>
        <div class="mockup-stats">
          <div class="mockup-stat">
            <div class="label">今日营业额</div>
            <div class="value">&yen; 286,540</div>
            <div class="trend">&uarr; 12.3% vs 昨日</div>
          </div>
          <div class="mockup-stat">
            <div class="label">门店在线数</div>
            <div class="value">168<span class="unit">家</span></div>
            <div class="trend">&uarr; 3 新店本周</div>
          </div>
          <div class="mockup-stat">
            <div class="label">会员新增</div>
            <div class="value">1,253<span class="unit">人</span></div>
            <div class="trend">&uarr; 8.7% vs 上周</div>
          </div>
          <div class="mockup-stat">
            <div class="label">食材成本率</div>
            <div class="value">32.1<span class="unit">%</span></div>
            <div class="trend">&darr; 1.2% 持续优化</div>
          </div>
        </div>
        <div class="mockup-chart">
          <div class="label">近 7 日营业额趋势</div>
          <div class="bars">
            <div class="bar" style="height:55%"></div>
            <div class="bar" style="height:70%"></div>
            <div class="bar" style="height:45%"></div>
            <div class="bar" style="height:85%"></div>
            <div class="bar" style="height:60%"></div>
            <div class="bar" style="height:95%"></div>
            <div class="bar" style="height:78%"></div>
          </div>
        </div>
      </div>
      <div class="floating-card fc-1">
        <div class="icon">&#128276;</div>
        <div class="text">
          <div class="title">库存预警</div>
          <div class="sub">3 项食材低于安全线</div>
        </div>
      </div>
      <div class="floating-card fc-2">
        <div class="icon">&#128202;</div>
        <div class="text">
          <div class="title">月度报告已生成</div>
          <div class="sub">168 家门店数据汇总</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ===== Stats Bar ===== -->
<section class="stats-bar">
  <div class="container">${statsHTML}
  </div>
</section>

<!-- ===== Business Platforms ===== -->
<section class="section" id="functions">
  <div class="container">
    <div class="section-header reveal">
      <span class="section-tag">${esc(f.sectionTag)}</span>
      <h2>${esc(f.title)}</h2>
      <p>${esc(f.subtitle)}</p>
    </div>
    <div class="functions-grid">${platformsHTML}
    </div>
  </div>
</section>

<!-- ===== Product Highlights ===== -->
<section class="section section-alt" id="highlights">
  <div class="container">
    <div class="section-header reveal">
      <span class="section-tag">${esc(hl.sectionTag)}</span>
      <h2>${esc(hl.title)}</h2>
      <p>${esc(hl.subtitle)}</p>
    </div>
    <div class="highlights-grid">${highlightsHTML}
    </div>
  </div>
</section>

<!-- ===== Why Choose Us ===== -->
<section class="section why-section" id="why">
  <div class="container">
    <div class="section-header reveal">
      <span class="section-tag">${esc(w.sectionTag)}</span>
      <h2>${esc(w.title)}</h2>
      <p>${esc(w.subtitle)}</p>
    </div>
    <div class="why-grid">${whyHTML}
    </div>
  </div>
</section>

<!-- ===== Customer Cases ===== -->
<section class="section" id="cases">
  <div class="container">
    <div class="section-header reveal">
      <span class="section-tag">${esc(cs.sectionTag)}</span>
      <h2>${esc(cs.title)}</h2>
      <p>${esc(cs.subtitle)}</p>
    </div>
    <div class="cases-grid">${casesHTML}
    </div>
  </div>
</section>

<!-- ===== Contact ===== -->
<section class="contact-section" id="contact">
  <div class="container">
    <div class="contact-wrap reveal">
      <div class="contact-info">
        <span class="section-tag">${esc(ct.sectionTag)}</span>
        <h2>${esc(ct.title)}</h2>
        <p class="contact-sub">${esc(ct.subtitle)}</p>
        <div class="contact-list">
          <div class="contact-item">
            <div class="c-icon blue">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1e40af" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            </div>
            <div>
              <div class="c-label">咨询热线</div>
              <div class="c-value"><a href="tel:${esc(ct.phone)}">${esc(ct.phoneDisplay)}</a></div>
            </div>
          </div>
          <div class="contact-item">
            <div class="c-icon teal">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0d9488" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </div>
            <div>
              <div class="c-label">邮箱地址</div>
              <div class="c-value"><a href="mailto:${esc(ct.email)}">${esc(ct.emailDisplay)}</a></div>
            </div>
          </div>
          <div class="contact-item">
            <div class="c-icon amber">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            </div>
            <div>
              <div class="c-label">公司地址</div>
              <div class="c-value">${esc(ct.address)}</div>
            </div>
          </div>
          <div class="contact-item">
            <div class="c-icon green">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <div>
              <div class="c-label">服务时间</div>
              <div class="c-value">${esc(ct.serviceTime)}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="contact-qr-side">
        <div class="qr-card">
          <div class="qr-img">${qrSVG}</div>
          <div class="qr-label">${esc(ct.qrLabel)}</div>
          <div class="qr-sub">${esc(ct.qrSub)}</div>
        </div>
        <p class="scan-tip">${ct.qrTip.replace(/\n/g, '<br>')}</p>
      </div>
    </div>
  </div>
</section>

<!-- ===== Footer ===== -->
<footer class="footer">
  <div class="container">
    <div class="footer-top">
      <div class="footer-brand">
        <a href="#" class="logo">
          <div class="logo-icon">${esc(s.logoText)}</div>
          <span>${esc(s.companyName)}</span>
        </a>
        <p>${esc(c.footer.brandDesc)}</p>
      </div>
      <div class="footer-col">
        <h5>产品</h5>
        <ul>
          <li><a href="#functions">门店运营平台</a></li>
          <li><a href="#functions">供应链运营平台</a></li>
          <li><a href="#functions">经营决策平台</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h5>资源</h5>
        <ul>
          <li><a href="#highlights">产品特性</a></li>
          <li><a href="#cases">客户案例</a></li>
          <li><a href="#why">核心优势</a></li>
          <li><a href="#">帮助文档</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h5>联系我们</h5>
        <ul>
          <li><a href="#contact">在线咨询</a></li>
          <li><a href="tel:${esc(ct.phone)}">${esc(ct.phoneDisplay)}</a></li>
          <li><a href="mailto:${esc(ct.email)}">${esc(ct.emailDisplay)}</a></li>
          <li>${esc(ct.serviceTime)}</li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>${esc(c.footer.copyright)}</span>
      <span><a href="#">隐私政策</a> &middot; <a href="#">服务条款</a> &middot; <a href="#">${esc(c.footer.icp)}</a></span>
    </div>
  </div>
</footer>

<script>
const nav=document.getElementById('nav');
window.addEventListener('scroll',()=>{nav.classList.toggle('scrolled',window.scrollY>60)});
const mt=document.getElementById('mobileToggle');
const nl=document.getElementById('navLinks');
mt.addEventListener('click',()=>{nl.classList.toggle('open')});
nl.querySelectorAll('a').forEach(a=>{a.addEventListener('click',()=>nl.classList.remove('open'))});
const observer=new IntersectionObserver(e=>{e.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('active');const counter=entry.target.querySelector('.counter');if(counter&&!counter.dataset.done){counter.dataset.done='1';animateCounter(counter)}}})},{threshold:.15});
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
function animateCounter(el){const target=parseInt(el.dataset.count),duration=1800,start=performance.now();function step(now){const progress=Math.min((now-start)/duration,1),eased=1-Math.pow(1-progress,3),val=Math.floor(eased*target);el.textContent=val.toLocaleString();if(progress<1)requestAnimationFrame(step);else el.textContent=target.toLocaleString()}requestAnimationFrame(step)}
document.querySelectorAll('a[href^="#"]').forEach(a=>{a.addEventListener('click',e=>{const href=a.getAttribute('href');if(href==='#')return;const target=document.querySelector(href);if(target){e.preventDefault();const offset=70,top=target.getBoundingClientRect().top+window.scrollY-offset;window.scrollTo({top,behavior:'smooth'})}})});
</script>
</body>
</html>`;
}

function generateQRSVG(url) {
  try {
    const qr = qrcode.create(url, { errorCorrectionLevel: 'H' });
    const cells = qr.modules;
    const size = cells.length;
    const cellSize = 7;
    const margin = 14;
    const svgSize = size * cellSize + margin * 2;

    let paths = '';
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (cells[row][col]) {
          const x = margin + col * cellSize;
          const y = margin + row * cellSize;
          paths += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="#000"/>`;
        }
      }
    }

    return `<svg width="200" height="200" viewBox="0 0 ${svgSize} ${svgSize}" xmlns="http://www.w3.org/2000/svg"><rect width="${svgSize}" height="${svgSize}" fill="#fff"/>${paths}</svg>`;
  } catch (e) {
    return '<svg width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="#f3f4f6"/><text x="100" y="105" text-anchor="middle" fill="#9ca3af" font-size="14">QR Code</text></svg>';
  }
}

// ===== Routes =====

// Public website - dynamic rendering
app.get('/', (req, res) => {
  const content = readContent();
  if (!content) return res.status(500).send('Content file error');
  res.send(renderPage(content));
});

// Static fallback for direct index.html access
app.get('/index.html', (req, res) => {
  const content = readContent();
  if (!content) return res.status(500).send('Content file error');
  res.send(renderPage(content));
});

// Admin login page
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin', 'admin.html'));
});

// ===== API Endpoints =====

// Get all content
app.get('/api/content', (req, res) => {
  const content = readContent();
  if (!content) return res.status(500).json({ error: 'Failed to read content' });
  res.json(content);
});

// Update content
app.post('/api/content', (req, res) => {
  const { password, data } = req.body;
  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: '密码错误' });
  }
  try {
    writeContent(data);
    // Also save a static copy for deployment
    const html = renderPage(data);
    fs.writeFileSync(path.join(__dirname, 'dist.html'), html, 'utf-8');
    res.json({ success: true, message: '内容已保存并发布' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Verify admin password
app.post('/api/verify', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ valid: true });
  } else {
    res.status(401).json({ valid: false, error: '密码错误' });
  }
});

// Upload image
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '未选择文件' });
  }
  const url = '/' + req.file.destination.replace(__dirname + '/', '') + '/' + req.file.filename;
  res.json({ success: true, url });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 启赋科技 CMS 后台已启动`);
  console.log(`   网站预览: http://localhost:${PORT}`);
  console.log(`   管理后台: http://localhost:${PORT}/admin`);
  console.log(`   默认密码: ${ADMIN_PASSWORD}\n`);
});
