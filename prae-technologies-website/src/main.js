import products from "./data/products.json";
import site from "./data/site.json";
import locales from "./data/locales.json";
import apiPlans from "./data/apiPlans.json";
import "./styles.css";

const copy = locales.locales[locales.defaultLocale];
const founder = site.founder;
const app = document.querySelector("#app");
const FORM_ENDPOINT = "https://formsubmit.co/ajax/JeremiahAdedurin@my.uopeople.edu";
const API_BASE_URL = import.meta.env.VITE_PRAE_API_BASE_URL || "";
const FLUTTERWAVE_PUBLIC_KEY = import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY || "";

const pageMarkup = `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header" data-elevated="false">
    <a class="brand" href="#top" aria-label="Prae Technologies home">
      <img src="/assets/icon.svg" alt="" width="34" height="34" />
      <span>Prae Technologies</span>
    </a>
    <button class="nav-toggle" aria-expanded="false" aria-controls="site-nav" type="button">Menu</button>
    <nav id="site-nav" class="site-nav" aria-label="Primary navigation">
      <a href="#top">Home</a>
      <a href="#products">Products</a>
      <a href="#developers">Developers</a>
      <a href="#research">Research</a>
      <a href="#platform">Prae AI</a>
      <a href="#careers">Careers</a>
      <a href="#company">Company</a>
      <a href="#news">Blog</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>

  <main id="main">
    <section id="top" class="hero section-bleed" aria-labelledby="hero-title">
      <video
        class="hero-video"
        muted
        loop
        playsinline
        preload="none"
        poster="/assets/media/hero-poster.jpg"
        data-webm="/assets/media/prae-cinematic-intro.webm"
        data-mp4="/assets/media/prae-cinematic-intro.mp4"
      ></video>
      <canvas id="network-canvas" aria-hidden="true"></canvas>
      <div class="hero-noise" aria-hidden="true"></div>
      <div class="hero-shell">
        <div class="hero-content">
          <p class="eyebrow">Prae Technologies</p>
          <h1 id="hero-title">${copy.heroHeadline}</h1>
          <p class="hero-copy">${copy.heroSubheading}</p>
          <div class="founder-strip">
            <img src="${founder.photo}" alt="${founder.name}, Founder of Prae Technologies" width="56" height="56" loading="eager" decoding="async" />
            <div>
              <span>Founded by ${founder.name}</span>
              <strong>B.Sc. Computer Science, Magna Cum Laude · AI Engineer · Software Engineer · Product Builder</strong>
            </div>
          </div>
          <div class="hero-actions" aria-label="Primary actions">
            <a class="button primary" href="#products">Explore Products</a>
            <a class="button" href="#platform">Meet Prae AI</a>
            <a class="button" href="#developers">Developer Portal</a>
            <a class="button ghost" href="#contact">Contact</a>
          </div>
          <div class="hero-orbit" aria-label="Prae technology areas">
            ${["Artificial Intelligence", "Robotics", "Logistics", "Career Technology", "Healthcare", "Communication", "Developer APIs", "Future Innovation"].map((item) => `<span>${item}</span>`).join("")}
          </div>
        </div>
        <aside class="hero-panel ecosystem-panel" aria-label="Prae product ecosystem">
          <div class="ecosystem-visual" aria-hidden="true">
            <div class="ecosystem-core">
              <img src="/assets/icon.svg" alt="" width="48" height="48" />
              <strong>Prae AI</strong>
              <span>Platform layer</span>
            </div>
            <div class="ecosystem-ring">
              ${products.map((p) => `<span class="eco-node theme-${p.theme}"><img src="${p.logo}" alt="" width="28" height="28" loading="lazy" /><em>${p.name}</em></span>`).join("")}
            </div>
          </div>
          <div class="hero-panel-copy">
            <span class="status-pill">Product ecosystem</span>
            <strong>Five product directions. One long-term platform.</strong>
            <p>Farad AI, PraeHire AI, PraChat AI, Mexty, and JerryAI (private) share a common vision: useful AI for real work.</p>
            <div class="mini-stats">
              ${site.stats.slice(0, 3).map((stat) => `<div><b>${stat.value}</b><span>${stat.label}</span></div>`).join("")}
            </div>
          </div>
        </aside>
      </div>
      <div class="domain-strip" aria-label="Focus domains">
        ${site.domains.map((d, i) => `<article style="--i:${i}"><strong>${d.title}</strong><span>${d.text}</span></article>`).join("")}
      </div>
    </section>

    <section id="about" class="section about">
      <div class="section-kicker">About Prae Technologies</div>
      <div class="split dense">
        <div>
          <h2>Building useful AI systems with a human center.</h2>
          <p>Prae Technologies was founded by ${founder.name} as a practical technology company focused on AI software, automation, intelligent platforms, and future systems that help people work, learn, communicate, move, and build better.</p>
          <p>The company direction is simple: create technology that helps real people solve real problems, while keeping privacy, clarity, and long-term usefulness close to the core.</p>
          <div class="metric-row">
            ${site.stats.map((stat) => `<article><strong>${stat.value}</strong><span>${stat.label}</span></article>`).join("")}
          </div>
        </div>
        <div class="about-visual-stack">
          <div class="founder-card">
            <img class="portrait photo" src="${founder.photo}" alt="${founder.name}" width="240" height="240" loading="lazy" decoding="async" />
            <div>
              <span>Founder</span>
              <strong>${founder.name}</strong>
              <p>B.Sc. Computer Science, Magna Cum Laude · AI Engineer · Software Engineer · Product Builder · Founder of Prae Technologies.</p>
            </div>
          </div>
          <img class="section-art" src="/assets/illustrations/ai-network.svg" alt="AI network illustration for Prae Technologies" width="640" height="360" loading="lazy" decoding="async" />
        </div>
      </div>
    </section>

    <section id="founder" class="section founder-page">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Founder</div>
          <h2>${founder.name}</h2>
        </div>
        <p>${founder.summary}</p>
      </div>
      <div class="founder-layout">
        <div class="founder-photo-wrap">
          <img src="${founder.photo}" alt="${founder.name}, Founder of Prae Technologies" width="520" height="520" loading="lazy" decoding="async" />
          <div class="founder-photo-meta">
            <strong>${founder.name}</strong>
            <span>Founder · AI Engineer · Software Engineer</span>
          </div>
        </div>
        <div class="founder-story">
          <h3>Background</h3>
          <ul class="check-list">
            ${founder.background.map((item) => `<li>${item}</li>`).join("")}
          </ul>
          <h3>Why Prae Technologies started</h3>
          <p>${founder.why}</p>
          <h3>Vision</h3>
          <p>${founder.vision}</p>
          <h3>Mission</h3>
          <p>${founder.mission}</p>
<section class="founder-media" id="founder-media" aria-labelledby="founder-media-heading">
  <h3 id="founder-media-heading">Founder in the Media</h3>
  <div class="media-list">
    <article class="media-card">
      <p><strong>BusinessDay</strong> · <time datetime="2026-10-23">23 October 2026</time></p>
      <h4 data-historical-title>Stroke survivor resumes Computer Science degree through UoPeople</h4>
      <p>A profile of Jeremiah Adedurin’s education and work building Prae Technologies products.</p>
      <a href="https://businessday.ng/news/article/stroke-survivor-resumes-computer-science-degree-through-uopeople/" target="_blank" rel="noopener noreferrer">Read the BusinessDay feature</a>
    </article>
    <article class="media-card">
      <p><strong>University of the People · Student Stories</strong></p>
      <h4 data-historical-title>“UoPeople Was the Only University That Felt Possible”: Jeremiah A., a Computer Science Student from Nigeria</h4>
      <p>The university’s account of Jeremiah’s learning journey and product-building work.</p>
      <a href="https://www.uopeople.edu/student-experience/student-life/student-stories/jeremiah-a-uopeople-student-stories/" target="_blank" rel="noopener noreferrer">Read the university story</a>
    </article>
  </div>
  <p class="media-context">Original headlines describe the time of publication. Jeremiah is now a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), of University of the People. These features do not imply publisher endorsement of Prae Technologies or its products.</p>
</section>
          <div class="founder-badges">
            ${founder.roles.map((item) => `<span>${item}</span>`).join("")}
          </div>
          <div class="card-actions">
            <a class="button small" href="mailto:${founder.email}">Email</a>
            <a class="button small" href="${founder.linkedin}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a class="button small ghost" href="#contact">Contact</a>
          </div>
        </div>
      </div>
    </section>

    <section id="products" class="section products">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Products</div>
          <h2>One ecosystem. Multiple real-world problems.</h2>
        </div>
        <p>Each product has its own identity and branding. Public products link to their live websites. JerryAI remains private and is not publicly accessible.</p>
      </div>
      <div class="product-grid">
        ${products.map(renderProductCard).join("")}
      </div>
    </section>

    <section id="platform" class="section platform section-bleed">
      <div class="platform-inner">
        <div>
          <span class="status-pill">Live Now — Prae API</span>
          <h2>Prae AI Platform</h2>
          <p>${site.platformVision}</p>
          <p>Prae API is the developer gateway for Prae AI. It provides a clean public API over configured third-party providers for AI, weather, maps, geocoding, search, vision, embeddings, and other useful services. Provider services are not owned by Prae Technologies unless explicitly stated.</p>
          <p>The long-term vision is an independent developer platform for reasoning, vision, speech, embeddings, robotics APIs, model hosting, enterprise endpoints, billing, SDKs, and a full developer dashboard — built carefully and released when ready.</p>
          <img class="section-art tight" src="/assets/illustrations/developer.svg" alt="Prae AI developer platform preview" width="640" height="360" loading="lazy" decoding="async" />
        </div>
        <div class="platform-console" aria-label="Prae AI platform preview">
          <div class="console-bar"><span></span><span></span><span></span><em>prae-api · live</em></div>
          <pre><code># Get a free API key — no payment, no signup
curl -X POST https://prae-api.vercel.app/api/v1/billing/free-key

# Use it immediately
curl https://prae-api.vercel.app/api/v1/time?query=Nairobi \
  -H "X-Prae-API-Key: prae_live_YOUR_KEY"</code></pre>
          <div class="model-row">
            ${site.apiServices.map((service) => `<span>${service}</span>`).join("")}
          </div>
          <div class="platform-capabilities">
            <span>Reasoning</span><span>Vision</span><span>Speech</span><span>Embeddings</span>
            <span>Robotics</span><span>Hosting</span><span>Enterprise</span><span>Playground</span>
          </div>
        </div>
      </div>
      <div class="feature-grid platform-feature-grid">
        ${site.platformFeatures.map((item) => `
          <article>
            <div class="card-top">
              <strong>${item.title}</strong>
              <span class="status-pill subtle">${item.status}</span>
            </div>
            <p>${item.text}</p>
          </article>
        `).join("")}
      </div>
      <div class="api-disclaimer">
        <strong>Realistic gateway limits</strong>
        <p>Prae API abstracts third-party providers. Upstream services may have quotas, pricing, outages, authentication requirements, geographic restrictions, and terms of service. Plans are monthly and never include unlimited provider usage.</p>
      </div>
      <div id="api-pricing" class="api-pricing" aria-label="Prae API monthly plans">
        <div class="section-heading compact">
          <div>
            <div class="section-kicker">Prae API Pricing</div>
            <h2>One API. Many capabilities.</h2>
          </div>
          <p>Start free without payment, then choose a monthly plan when you need more. Paid plans are activated only after backend Flutterwave verification — the frontend callback never grants access by itself.</p>
        </div>
        <div class="pricing-grid">
          ${apiPlans.map(renderApiPlanCard).join("")}
        </div>
      </div>
      <section id="api-dashboard" class="api-dashboard" aria-labelledby="api-dashboard-title">
        <div class="dashboard-header">
          <div>
            <div class="section-kicker">Developer Dashboard</div>
            <h2 id="api-dashboard-title">Prae API access</h2>
            <p>Enter a verified payment reference or transaction ID after checkout to retrieve the subscription status and issued API key.</p>
          </div>
          <form class="dashboard-lookup" id="api-dashboard-form">
            <label>Payment reference or transaction ID <input name="reference" required placeholder="prae_api_..." autocomplete="off" /></label>
            <button class="button primary" type="submit">Check access</button>
          </form>
        </div>
        <div class="dashboard-grid">
          <article><span>Current plan</span><strong data-dashboard-field="plan">Not activated</strong></article>
          <article><span>Subscription status</span><strong data-dashboard-field="status">Pending verification</strong></article>
          <article><span>Requests remaining</span><strong data-dashboard-field="remaining">-</strong></article>
          <article><span>Rate limit</span><strong data-dashboard-field="rateLimit">-</strong></article>
        </div>
        <div class="api-key-panel">
          <label>API key <input data-dashboard-field="apiKey" readonly value="API key appears after verified payment" /></label>
          <button class="button copy-api-key" type="button">Copy</button>
          <button class="button ghost rotate-api-key" type="button">Rotate key</button>
          <p class="form-note" data-dashboard-field="message" role="status" aria-live="polite"></p>
        </div>
        <div class="docs-grid">
          <article><strong>Authentication</strong><p>Send your customer key as <code>X-Prae-API-Key</code>. Keys identify plan, status, rate limit, and usage.</p></article>
          <article><strong>Available routes</strong><p><code>/api/v1/health</code>, <code>/api/v1/ai</code>, <code>/api/v1/weather</code>, <code>/api/v1/maps</code>, <code>/api/v1/geocode</code>, <code>/api/v1/search</code>, <code>/api/v1/time</code>, <code>/api/v1/currency</code>, <code>/api/v1/vision</code>, and <code>/api/v1/text</code>.</p></article>
          <article><strong>Provider safety</strong><p>Prae API normalizes friendly errors and does not return raw upstream secrets, provider keys, or raw provider errors.</p></article>
          <article><strong>Self service</strong><p>Rotate or revoke keys and read usage from your dashboard or <code>/api/v1/account/usage</code>.</p></article>
        </div>
      </section>
      <form id="beta" class="beta-form" name="prae-ai-beta" aria-label="Join Prae AI Private Beta">
        <div>
          <span class="status-pill">Private Beta Request</span>
          <h3>Join the Prae AI Private Beta</h3>
          <p>Tell us what you want to build. Requests go directly to ${founder.name} at <a href="mailto:${founder.email}">${founder.email}</a>. No backend account required.</p>
        </div>
        <label>Name <input name="name" autocomplete="name" required placeholder="Your name" /></label>
        <label>Email <input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
        <label>Company <input name="company" autocomplete="organization" placeholder="Company or project" /></label>
        <label>Use Case <input name="useCase" required placeholder="Developer tools, AI app, automation..." /></label>
        <label class="wide">Message <textarea name="message" rows="4" placeholder="Share a little context about your product or team."></textarea></label>
        <button class="button primary" type="submit">Join Private Beta</button>
        <p class="form-note" role="status" aria-live="polite"></p>
      </form>
    </section>

    <section id="developers" class="section developers">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Developer Portal</div>
          <h2>APIs, SDKs, docs, and a future console.</h2>
        </div>
        <p>The Prae API is live today. Grab a free key from the pricing section above, or read the full reference in the docs — capabilities still on the roadmap are labeled as such.</p>
      </div>
      <div class="dev-steps">
        ${site.developerSteps.map((item) => `
          <article>
            <span class="step-num">${item.step}</span>
            <strong>${item.title}</strong>
            <p>${item.text}</p>
          </article>
        `).join("")}
      </div>
      <div class="dev-layout">
        <div class="dev-grid">
          ${site.developerPortal.map((item) => `
            <article>
              <div class="card-top">
                <span>${item.title}</span>
                <em>${item.status}</em>
              </div>
              <p>${item.text}</p>
            </article>
          `).join("")}
        </div>
        <aside class="dev-side">
          <h3>Portal map</h3>
          <ul class="portal-map">
            <li>API Documentation</li>
            <li>SDKs · Authentication</li>
            <li>Examples · API Keys</li>
            <li>Playground · Rate Limits</li>
            <li>Pricing (Live — below)</li>
            <li>Status · Changelog · Models</li>
            <li>Getting Started</li>
          </ul>
          <a class="button primary" href="#api-pricing">Get your API key</a>
          <div class="tech-diagram" aria-hidden="true">
            <div>Apps</div>
            <div>SDKs</div>
            <div>API</div>
            <div>Models</div>
          </div>
          <img class="section-art tight" src="/assets/illustrations/developer.svg" alt="" width="400" height="220" loading="lazy" decoding="async" />
        </aside>
      </div>
    </section>

    <section id="research" class="section research">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Research</div>
          <h2>Applied research for useful intelligence.</h2>
        </div>
        <p>Prae Technologies research is practical: assistants, agents, developer systems, logistics intelligence, memory, safety, and future robotics interfaces.</p>
      </div>
      <div class="research-grid">
        ${site.research.map((item) => `<article><span>${item.title}</span><p>${item.text}</p></article>`).join("")}
      </div>
      <img class="section-art wide" src="/assets/illustrations/robotics.svg" alt="Robotics and logistics research illustration" width="640" height="360" loading="lazy" decoding="async" />
    </section>

    <section id="company" class="section company">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Company</div>
          <h2>Mission, vision, values, and roadmap.</h2>
        </div>
        <p>Prae Technologies is built around practical ambition: intelligent systems that are useful, private, reliable, and understandable.</p>
      </div>
      <div class="mission-grid">
        <article>
          <span class="section-kicker">Mission</span>
          <h3>${site.company.mission}</h3>
        </article>
        <article>
          <span class="section-kicker">Vision</span>
          <h3>${site.company.vision}</h3>
        </article>
      </div>
      <div class="company-panels">
        <article>
          <h3>Why Prae Technologies exists</h3>
          <p>${site.company.whyExists}</p>
        </article>
        <article>
          <h3>Innovation</h3>
          <p>${site.company.innovation}</p>
        </article>
        <article>
          <h3>Research</h3>
          <p>${site.company.researchFocus}</p>
        </article>
      </div>
      <h3 class="subheading">Core values</h3>
      <div class="values">
        ${site.company.values.map((value) => `<article><h3>${value.title}</h3><p>${value.text}</p></article>`).join("")}
      </div>
      <h3 class="subheading">Company timeline</h3>
      <ol class="timeline">
        ${site.timeline.map((item) => `
          <li>
            <span>${item.year}</span>
            <div>
              <h3>${item.title}</h3>
              <p>${item.text}</p>
            </div>
          </li>
        `).join("")}
      </ol>
      <h3 class="subheading">Roadmap</h3>
      <div class="roadmap">
        ${site.roadmap.map((item, index) => `
          <article style="--i:${index}">
            <span>${item.status}</span>
            <strong>${item.title}</strong>
            <p>${item.text}</p>
          </article>
        `).join("")}
      </div>
      <h3 class="subheading">Future technologies</h3>
      <div class="future-grid">
        ${site.futureTechnologies.map((item) => `
          <article>
            <strong>${item.title}</strong>
            <p>${item.text}</p>
          </article>
        `).join("")}
      </div>
    </section>

    <section id="careers" class="section careers">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Careers</div>
          <h2>Build with purpose, craft, and patience.</h2>
        </div>
        <p>Prae Technologies is preparing for future collaborators across engineering, AI research, design, product, and remote-first operations.</p>
      </div>
      <div class="list-panel">
        ${site.careers.map((item) => `
          <a href="#contact">
            <strong>${item.title}</strong>
            <span>${item.text}</span>
          </a>
        `).join("")}
      </div>
    </section>

    <section id="news" class="section news">
      <div class="section-heading">
        <div>
          <div class="section-kicker">Blog</div>
          <h2>Updates will live here.</h2>
        </div>
        <p>Announcements, engineering notes, research updates, and product progress will be published as the company grows.</p>
      </div>
      <div class="news-grid">
        ${site.news.map((item) => `
          <article>
            <span>${item.category}</span>
            <h3>${item.title}</h3>
            <p>${item.text}</p>
          </article>
        `).join("")}
      </div>
    </section>

    <section id="contact" class="section contact section-bleed">
      <div class="contact-inner">
        <div>
          <div class="section-kicker">Contact</div>
          <h2>Start a conversation with Prae Technologies.</h2>
          <p>For business enquiries, media, developer support, product partnerships, careers, and private beta interest.</p>
          <div class="contact-founder">
            <img src="${founder.photo}" alt="${founder.name}" width="72" height="72" loading="lazy" decoding="async" />
            <div>
              <strong>${founder.name}</strong>
              <span>Founder · AI Engineer · Software Engineer · Product Builder</span>
              <a href="mailto:${founder.email}">${founder.email}</a>
            </div>
          </div>
          <div class="contact-meta">
            <article>
              <span>Founder</span>
              <strong>${founder.name}</strong>
            </article>
            <article>
              <span>Email</span>
              <strong><a href="mailto:${founder.email}">${founder.email}</a></strong>
            </article>
            <article>
              <span>Office status</span>
              <strong>${site.officeStatus}</strong>
            </article>
            <article>
              <span>Business inquiries</span>
              <strong>Partnerships, media, and enterprise conversations welcome</strong>
            </article>
            <article>
              <span>LinkedIn</span>
              <strong><a href="${founder.linkedin}" target="_blank" rel="noopener noreferrer">linkedin.com/in/jerronce</a></strong>
            </article>
          </div>
          <div class="social-links">
            ${site.social.map((item) => `<a href="${item.href}" ${item.href.startsWith("http") ? 'rel="noopener noreferrer" target="_blank"' : ""}>${item.label}</a>`).join("")}
          </div>
        </div>
        <form class="contact-form" name="contact" aria-label="Contact Prae Technologies">
          <label>Name <input name="name" autocomplete="name" required placeholder="Your name" /></label>
          <label>Email <input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
          <label>Company <input name="company" autocomplete="organization" placeholder="Company (optional)" /></label>
          <label>Topic <select name="topic">${site.contactTopics.map((item) => `<option>${item}</option>`).join("")}</select></label>
          <label>Message <textarea name="message" rows="4" required placeholder="Tell Prae Technologies what you need."></textarea></label>
          <button class="button primary" type="submit">Send Message</button>
          <p class="form-note" role="status" aria-live="polite"></p>
        </form>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div>
      <span>Prae Technologies</span>
      <p>Technology for Humanity. AI for Everyone.</p>
      <p class="footer-fine">Independent technology company. Built by ${founder.name}.</p>
    </div>
    <div class="footer-links">
      <a href="#products">Products</a>
      <a href="#platform">Prae AI</a>
      <a href="#developers">Developers</a>
      <a href="#company">Company</a>
      <a href="#founder">Founder</a>
      <a href="#contact">Contact</a>
      <a href="#top">Back to top</a>
    </div>
  </footer>
`;

const deferredStart = pageMarkup.indexOf('<section id="about"');
const footerStart = pageMarkup.indexOf('<footer class="footer">');
const deferredMarkup = pageMarkup.slice(deferredStart, footerStart);
app.innerHTML = `${pageMarkup.slice(0, deferredStart)}<div id="deferred-content"></div>${pageMarkup.slice(footerStart)}`;
let deferredRendered = false;
let revealObserver;

function renderDeferredContent() {
  if (deferredRendered) return;
  deferredRendered = true;
  document.querySelector("#deferred-content").innerHTML = deferredMarkup;
  observeReveal(document.querySelector("#deferred-content"));
  bindContactForm();
  bindApiProduct();
}

function renderProductCard(product) {
  const labels = product.artwork || ["AI", "platform", "automation"];
  const isPublic = product.public !== false && product.href;
  const primaryAction = isPublic
    ? `<a class="button small primary" href="${product.href}" target="_blank" rel="noopener noreferrer">Visit ${product.name}</a>`
    : `<span class="button small private-badge" aria-disabled="true">Private — not publicly accessible</span>`;
  return `
    <article class="product-card theme-${product.theme}" id="${product.id}">
      <div class="product-visual" aria-hidden="true">
        <img class="product-hero-img" src="${product.hero}" alt="" width="640" height="360" loading="lazy" decoding="async" />
        <div class="product-visual-overlay"></div>
        <div class="product-brand-mark">
          <img src="${product.logo}" alt="" width="52" height="52" loading="lazy" decoding="async" />
          <strong>${product.accentName || product.name}</strong>
        </div>
        <div class="visual-tags">${labels.map((label) => `<span>${label}</span>`).join("")}</div>
      </div>
      <div class="product-copy">
        <div class="product-title-row">
          <img class="product-logo" src="${product.logo}" alt="${product.name} logo" width="40" height="40" loading="lazy" decoding="async" />
          <div>
            <span class="status-pill">${product.status}</span>
            <h3>${product.name}</h3>
          </div>
        </div>
        <p class="tagline">${product.tagline}</p>
        <p>${product.description}</p>
        <ul>${product.features.map((feature) => `<li>${feature}</li>`).join("")}</ul>
        <div class="card-actions">
          ${primaryAction}
          <a class="button small ghost" href="#contact">Learn More</a>
        </div>
      </div>
    </article>
  `;
}

function renderApiPlanCard(plan) {
  const isFree = plan.priceUsd === 0;
  const priceLine = isFree ? `<h3>Free<small>/month</small></h3>` : `<h3>$${plan.priceUsd}<small>/month</small></h3>`;
  const action = isFree
    ? `<button class="button primary api-plan-button" type="button" data-plan-id="${plan.id}">Start Free</button>`
    : `<button class="button primary api-plan-button" type="button" data-plan-id="${plan.id}">Choose ${plan.name}</button>`;
  return `
    <article class="pricing-card">
      <div>
        <span class="status-pill subtle">${plan.name}</span>
        ${priceLine}
        <p>${plan.description}</p>
      </div>
      <div class="plan-limits">
        <span>${plan.monthlyRequests.toLocaleString()} requests/month</span>
        <span>${plan.rateLimitPerMinute.toLocaleString()} requests/minute</span>
      </div>
      <ul>${plan.features.map((feature) => `<li>${feature}</li>`).join("")}</ul>
      ${action}
    </article>
  `;
}

function initNetworkCanvas() {
  const canvas = document.querySelector("#network-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let points = [];
  let visible = true;
  let lastDraw = 0;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    points = Array.from({ length: Math.max(12, Math.min(22, Math.floor(width / 90))) }, (_, index) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.2,
      vy: (Math.random() - 0.5) * 0.2,
      r: 1 + (index % 4) * 0.35
    }));
  }

  function draw(now = 0) {
    if (!visible || now - lastDraw < 100) {
      requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(124,248,255,.78)";
    ctx.strokeStyle = "rgba(124,248,255,.14)";
    for (const point of points) {
      if (!reduceMotion) {
        point.x += point.vx;
        point.y += point.vy;
        if (point.x < 0 || point.x > width) point.vx *= -1;
        if (point.y < 0 || point.y > height) point.vy *= -1;
      }
      ctx.beginPath();
      ctx.arc(point.x, point.y, point.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < Math.min(points.length, i + 4); j += 1) {
        const a = points[i];
        const b = points[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance < 130) {
          ctx.globalAlpha = 1 - distance / 130;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  resize();
  new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
  }).observe(canvas);
  draw();
  window.addEventListener("resize", resize, { passive: true });
}

function initUi() {
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector("#site-nav");
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("is-visible");
  }, { threshold: 0.1 });

  observeReveal(document);
  window.addEventListener("scroll", () => {
    header.dataset.elevated = String(window.scrollY > 24);
  }, { passive: true });
  window.addEventListener("scroll", renderDeferredContent, { once: true, passive: true });
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    nav.classList.toggle("is-open", !open);
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hash === "#top" || deferredRendered) return;
    event.preventDefault();
    renderDeferredContent();
    window.setTimeout(() => document.querySelector(link.hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }, true);
  nav.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  });
  bindContactForm();
  bindApiProduct();
  handleBillingReturn();
  window.addEventListener("hashchange", () => {
    if (location.hash && location.hash !== "#top") {
      renderDeferredContent();
      window.setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    }
  });
  if (location.hash && location.hash !== "#top") {
    renderDeferredContent();
    window.setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: "auto", block: "start" }), 0);
  }
  window.setTimeout(renderDeferredContent, 4000);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
}

function observeReveal(root) {
  if (!revealObserver || !root) return;
  root.querySelectorAll(".section, .product-card, .platform-console, .feature-grid article, .domain-strip article, .dev-steps article").forEach((el) => revealObserver.observe(el));
}

function bindContactForm() {
  document.querySelectorAll(".contact-form, .beta-form").forEach((formEl) => {
    if (formEl.dataset.bound === "true") return;
    formEl.dataset.bound = "true";
    formEl.addEventListener("submit", handlePraeFormSubmit);
  });
}

function bindApiProduct() {
  document.querySelectorAll(".api-plan-button").forEach((button) => {
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";
    button.addEventListener("click", handleApiPlanCheckout);
  });

  const dashboardForm = document.querySelector("#api-dashboard-form");
  if (dashboardForm && dashboardForm.dataset.bound !== "true") {
    dashboardForm.dataset.bound = "true";
    dashboardForm.addEventListener("submit", handleDashboardLookup);
  }

  const copyButton = document.querySelector(".copy-api-key");
  if (copyButton && copyButton.dataset.bound !== "true") {
    copyButton.dataset.bound = "true";
    copyButton.addEventListener("click", copyDashboardApiKey);
  }

  const rotateButton = document.querySelector(".rotate-api-key");
  if (rotateButton && rotateButton.dataset.bound !== "true") {
    rotateButton.dataset.bound = "true";
    rotateButton.addEventListener("click", handleRotateApiKey);
  }
}

async function handleRotateApiKey() {
  const keyInput = document.querySelector('[data-dashboard-field="apiKey"]');
  if (!keyInput || !keyInput.value || keyInput.value.includes("appears after") || keyInput.value.includes("Rotate it")) {
    setDashboardMessage("Paste your current key into the API key field first, then rotate.");
    return;
  }
  if (!API_BASE_URL) {
    setDashboardMessage("Set VITE_PRAE_API_BASE_URL to enable key rotation.");
    return;
  }
  if (!window.confirm("Rotate this key? The current key stops working immediately.")) return;
  setDashboardMessage("Rotating key...");
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/account/keys/rotate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ api_key: keyInput.value })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(describeApiError(payload, "Rotation failed."));
    keyInput.value = payload.api_key;
    setDashboardMessage("New key issued. Save it now — the old key no longer works.");
  } catch (error) {
    setDashboardMessage(error.message || "Rotation failed.");
  }
}

function describeApiError(payload, fallback) {
  // The backend returns { error: { code, message, request_id } }.
  const detail = payload?.error?.message || payload?.detail;
  return typeof detail === "string" ? detail : fallback;
}

async function handleApiPlanCheckout(event) {
  const button = event.currentTarget;
  const planId = button.dataset.planId;
  const plan = apiPlans.find((item) => item.id === planId);
  if (!plan) return;

  if (!API_BASE_URL) {
    setDashboardMessage("Set VITE_PRAE_API_BASE_URL to enable secure backend checkout.");
    document.querySelector("#api-dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const email = window.prompt(plan.priceUsd === 0
    ? "Email for your free Prae API key (one key per email):"
    : "Email for Prae API billing and dashboard access:");
  if (!email) return;
  const name = window.prompt("Name or company name:");

  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = plan.priceUsd === 0 ? "Issuing free key..." : "Starting checkout...";
  try {
    if (plan.priceUsd === 0) {
      const freeResponse = await fetch(`${API_BASE_URL}/api/v1/billing/free-key?customer_email=${encodeURIComponent(email)}&customer_name=${encodeURIComponent(name || email)}`, {
        method: "POST",
        headers: { Accept: "application/json" }
      });
      const freePayload = await freeResponse.json().catch(() => ({}));
      if (!freeResponse.ok) throw new Error(describeApiError(freePayload, "Free key could not be issued."));
      window.localStorage.setItem("prae_api_reference", "free");
      renderDashboardSubscription(freePayload);
      setDashboardMessage("Free key issued. Save it now; the backend stores only a hash.");
      document.querySelector("#api-dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const response = await fetch(`${API_BASE_URL}/api/v1/billing/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        plan_id: plan.id,
        customer_email: email,
        customer_name: name || email,
        public_key_present: Boolean(FLUTTERWAVE_PUBLIC_KEY),
        redirect_url: `${window.location.origin}${window.location.pathname}#api-dashboard`
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(describeApiError(payload, "Checkout could not be started."));
    window.localStorage.setItem("prae_api_reference", payload.reference);
    window.location.href = payload.payment_link;
  } catch (error) {
    setDashboardMessage(error.message || "Checkout failed. Confirm backend environment variables and try again.");
    document.querySelector("#api-dashboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function handleDashboardLookup(event) {
  event.preventDefault();
  const reference = new FormData(event.currentTarget).get("reference");
  await loadDashboardAccess(reference);
}

async function handleBillingReturn() {
  const params = new URLSearchParams(window.location.search);
  const reference = params.get("tx_ref") || params.get("transaction_id") || window.localStorage.getItem("prae_api_reference");
  if (reference && location.hash === "#api-dashboard") {
    renderDeferredContent();
    window.setTimeout(() => loadDashboardAccess(reference), 0);
  }
}

async function loadDashboardAccess(reference) {
  if (!API_BASE_URL) {
    setDashboardMessage("Set VITE_PRAE_API_BASE_URL to connect the dashboard to the backend.");
    return;
  }
  setDashboardMessage("Verifying payment with the backend...");
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/billing/subscription/${encodeURIComponent(reference)}`, {
      headers: { Accept: "application/json" }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(describeApiError(payload, "Subscription is not active yet."));
    renderDashboardSubscription(payload);
    setDashboardMessage(payload.api_key ? "Payment verified. Save this key now; the backend stores only a hash." : "Subscription found. Existing API keys are not re-displayed.");
  } catch (error) {
    setDashboardMessage(error.message || "Unable to verify subscription.");
  }
}

function renderDashboardSubscription(payload) {
  setDashboardField("plan", payload.plan_name || payload.plan_id || "Active plan");
  setDashboardField("status", payload.status || "active");
  setDashboardField("remaining", typeof payload.requests_remaining === "number" ? payload.requests_remaining.toLocaleString() : "-");
  setDashboardField("rateLimit", payload.rate_limit_per_minute ? `${payload.rate_limit_per_minute.toLocaleString()} requests/minute` : "-");
  const keyInput = document.querySelector('[data-dashboard-field="apiKey"]');
  if (keyInput) keyInput.value = payload.api_key || "Key already issued. Rotate it from backend/admin tools.";
}

async function copyDashboardApiKey() {
  const input = document.querySelector('[data-dashboard-field="apiKey"]');
  if (!input || !input.value || input.value.includes("appears after")) return;
  await navigator.clipboard?.writeText(input.value);
  setDashboardMessage("API key copied.");
}

function setDashboardField(field, value) {
  const node = document.querySelector(`[data-dashboard-field="${field}"]`);
  if (node) node.textContent = value;
}

function setDashboardMessage(value) {
  setDashboardField("message", value);
}

async function handlePraeFormSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const note = form.querySelector(".form-note");
  const isBeta = form.classList.contains("beta-form");
  const submit = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  data.append("_subject", isBeta ? "Prae AI Private Beta Request" : `Prae Technologies enquiry: ${data.get("topic") || "Contact"}`);
  data.append("_captcha", "false");
  data.append("_template", "table");
  data.append("source", "Prae Technologies website");
  data.append("form_type", isBeta ? "private_beta" : "contact");
  if (note) note.textContent = "Sending...";
  if (submit) submit.disabled = true;
  try {
    const response = await fetch(FORM_ENDPOINT, {
      method: "POST",
      body: data,
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Form service error");
    if (note) {
      note.textContent = isBeta
        ? "Thank you. Your request has been received. We'll contact you when Prae AI Private Beta opens."
        : "Thank you. Your message has been received. We'll get back to you soon.";
    }
    form.reset();
  } catch {
    const subject = encodeURIComponent(isBeta ? "Prae AI Private Beta Request" : `Prae Technologies enquiry: ${data.get("topic") || "Contact"}`);
    const body = encodeURIComponent([...data.entries()].filter(([key]) => !key.startsWith("_")).map(([key, value]) => `${key}: ${value}`).join("\n"));
    window.location.href = `mailto:JeremiahAdedurin@my.uopeople.edu?subject=${subject}&body=${body}`;
    if (note) note.textContent = "If your email app did not open, email JeremiahAdedurin@my.uopeople.edu directly.";
  } finally {
    if (submit) submit.disabled = false;
  }
}

function loadHeroVideo() {
  const video = document.querySelector(".hero-video");
  if (!video || video.dataset.loaded === "true") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(max-width: 720px)").matches && navigator.connection?.saveData) return;

  const load = () => {
    if (video.dataset.loaded === "true") return;
    video.dataset.loaded = "true";
    const webm = document.createElement("source");
    webm.src = video.dataset.webm;
    webm.type = "video/webm";
    const mp4 = document.createElement("source");
    mp4.src = video.dataset.mp4;
    mp4.type = "video/mp4";
    video.append(webm, mp4);
    video.autoplay = true;
    video.load();
    video.play().catch(() => {});
  };

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        io.disconnect();
        // Defer slightly so LCP paints first
        window.setTimeout(load, 1200);
      }
    }, { rootMargin: "80px" });
    io.observe(video);
  } else {
    window.setTimeout(load, 2000);
  }
}

initUi();

window.addEventListener("load", () => {
  window.setTimeout(() => {
    loadHeroVideo();
    initNetworkCanvas();
  }, 600);
}, { once: true });

// Load after the existing page is mounted; preserve all existing developer/billing controls.
void import('./concierge.js').catch(()=>{const note=document.createElement('p');note.className='section';note.textContent='The conversation could not load. You can still browse Products, Developers and Contact.';document.querySelector('main')?.append(note);});
