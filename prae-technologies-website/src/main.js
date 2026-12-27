import {confirmAction} from '../../src/prompt/confirm-dialog.js';
import products from "./data/products.json";
import site from "./data/site.json";
import locales from "./data/locales.json";
import apiPlans from "./data/apiPlans.json";
import {hostedCheckoutUrl,renderPendingCheckouts} from './apiCheckout.js';
import {renderUpdates} from './updates.mjs';
import "./styles.css";

const copy = locales.locales[locales.defaultLocale];
const founder = site.founder;
const app = document.querySelector("#app");
const FORM_ENDPOINT = "https://formsubmit.co/ajax/JeremiahAdedurin@my.uopeople.edu";
const API_BASE_URL = new URLSearchParams(location.search).get('prae_api_test')==='1'?'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api-staging':(import.meta.env.VITE_PRAE_API_BASE_URL||'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api');
const FLUTTERWAVE_PUBLIC_KEY = import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY || "";

const pageMarkup = `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header" data-elevated="false">
    <a class="brand" href="#top" aria-label="Prae Autonomous Systems home">
      <img src="/assets/icon.svg" alt="" width="34" height="34" />
      <span>Prae Autonomous Systems</span>
    </a>
    <button class="nav-toggle" aria-expanded="false" aria-controls="site-nav" type="button">Menu</button>
    <nav id="site-nav" class="site-nav" aria-label="Primary navigation">
      <a href="#top">Home</a>
      <a href="#products">Products</a>
      <a href="#developers">Developers</a>
      <a href="/ai-integrations/">AI integrations</a>
      <a href="#research">Research</a>
      <a href="#platform">Prae AI</a>
      <a href="#careers">Careers</a>
      <a href="#company">Company</a>
      <a href="#news">Updates</a>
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
          <p class="eyebrow">Prae Autonomous Systems</p>
          <h1 id="hero-title">${copy.heroHeadline}</h1>
          <p class="hero-copy">${copy.heroSubheading}</p>
          <div class="founder-strip">
            <img src="${founder.photo}" alt="${founder.name}, Founder of Prae Autonomous Systems" width="56" height="56" loading="eager" decoding="async" />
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
            <strong>Four useful products. One place to begin.</strong>
            <p>Farad, PraeHire, PraChat and Mexty help with everyday tasks. Find the right product here.</p>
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
      <div class="section-kicker">About Prae Autonomous Systems</div>
      <div class="split dense">
        <div>
          <h2>Building useful AI systems with a human center.</h2>
          <p>Prae Autonomous Systems was founded by ${founder.name} as a practical technology company focused on AI software, automation, intelligent platforms, and future systems that help people work, learn, communicate, move, and build better.</p>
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
              <p>B.Sc. Computer Science, Magna Cum Laude · AI Engineer · Software Engineer · Product Builder · Founder of Prae Autonomous Systems.</p>
            </div>
          </div>
          <img class="section-art" src="/assets/illustrations/ai-network.svg" alt="AI network illustration for Prae Autonomous Systems" width="640" height="360" loading="lazy" decoding="async" />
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
          <img src="${founder.photo}" alt="${founder.name}, Founder of Prae Autonomous Systems" width="520" height="520" loading="lazy" decoding="async" />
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
          <h3>Why Prae Autonomous Systems started</h3>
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
      <p>A profile of Jeremiah Adedurin’s education and work building Prae Autonomous Systems products.</p>
      <a href="https://businessday.ng/news/article/stroke-survivor-resumes-computer-science-degree-through-uopeople/" target="_blank" rel="noopener noreferrer">Read the BusinessDay feature</a>
    </article>
    <article class="media-card">
      <p><strong>University of the People · Student Stories</strong></p>
      <h4 data-historical-title>“UoPeople Was the Only University That Felt Possible”: Jeremiah A., a Computer Science Student from Nigeria</h4>
      <p>The university’s account of Jeremiah’s learning journey and product-building work.</p>
      <a href="https://www.uopeople.edu/student-experience/student-life/student-stories/jeremiah-a-uopeople-student-stories/" target="_blank" rel="noopener noreferrer">Read the university story</a>
    </article>
  </div>
  <p class="media-context">Original headlines describe the time of publication. Jeremiah is now a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), of University of the People. These features do not imply publisher endorsement of Prae Autonomous Systems or its products.</p>
</section>
          <div class="founder-badges">
            ${founder.roles.map((item) => `<span>${item}</span>`).join("")}
          </div>
          <div class="card-actions">
            <a class="button small" href="mailto:${site.company.supportEmail}">Email</a>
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
        <p>Each product has its own identity and branding. Public products link to their live websites. Private internal tools are kept separate from public products.</p>
      </div>
      <div class="product-grid">
        ${products.map(renderProductCard).join("")}
      </div>
    </section>

    <section id="platform" class="section platform section-bleed">
      <div class="platform-inner">
        <div>
          <span class="status-pill">Prae API — account access</span>
          <h2>Prae AI Platform</h2>
          <p>${site.platformVision}</p>
          <p>Prae API is the developer gateway for Prae AI. It provides customer API keys for configured services. Text, time and currency conversion are keyless upstream services; AI uses a configured third-party provider. Other provider routes become available only after their credentials and terms are verified. Provider services are not owned by Prae Autonomous Systems unless explicitly stated.</p>
          <p>The long-term vision is an independent developer platform for reasoning, vision, speech, embeddings, robotics APIs, model hosting, enterprise endpoints, billing, SDKs, and a full developer dashboard — built carefully and released when ready.</p>
          <img class="section-art tight" src="/assets/illustrations/developer.svg" alt="Prae AI developer platform preview" width="640" height="360" loading="lazy" decoding="async" />
        </div>
        <div class="platform-console" aria-label="Prae AI platform preview">
          <div class="console-bar"><span></span><span></span><span></span><em>prae-api · live</em></div>
          <pre><code># Sign in on this site and choose Get free access.
# Keep your customer key on your own server.
curl 'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api/api/v1/time?time_zone=Africa/Nairobi' \
  -H "X-Prae-API-Key: YOUR_CUSTOMER_API_KEY"</code></pre>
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
          <p>Start free without payment, then choose a monthly plan when you need more. Sign in with a verified account first. Paid access lasts 30 days per verified Flutterwave payment; no automatic renewal is started. Capacity and provider limits apply.</p>
        </div>
        <div class="pricing-grid">
          ${apiPlans.map(renderApiPlanCard).join("")}
        </div>
      </div>
      <p class="form-note">Review <a href="/mcp/terms/">API purchase terms</a>, <a href="/mcp/privacy/">privacy</a> and the available services before paying. Each verified payment gives 30 days; no automatic renewal is started. <a href="/mcp/support/">Billing support</a>.</p><section id="api-dashboard" class="api-dashboard" aria-labelledby="api-dashboard-title">
        <div class="dashboard-header">
          <div>
            <div class="section-kicker">Developer Dashboard</div>
            <h2 id="api-dashboard-title">Prae API access</h2>
            <p>Sign in to see your own plan and usage. After checkout, check its reference to verify payment. New keys appear once; you can rotate a lost key.</p>
          </div>
          <form class="dashboard-lookup" id="api-dashboard-form">
            <label>Checkout reference (optional) <input name="reference" placeholder="praeapi_live_..." autocomplete="off" /></label>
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
          <label>API key <input data-dashboard-field="apiKey" readonly value="Sign in and choose a plan to create a key" /></label>
          <button class="button copy-api-key" type="button">Copy</button>
          <button class="button ghost rotate-api-key" type="button">Rotate key</button>
          <p class="form-note" data-dashboard-field="message" role="status" aria-live="polite"></p>
        </div>
        <div id="api-pending-checkouts" aria-label="Your unfinished checkouts"></div>
        <div class="docs-grid">
          <article><strong>Authentication</strong><p>Send your customer key as <code>X-Prae-API-Key</code>. Keys identify plan, status, rate limit, and usage.</p></article>
          <article><strong>Available APIs</strong><p><code>/api/v1/health</code>, <code>/api/v1/text</code>, <code>/api/v1/time</code> and <code>/api/v1/currency</code>. AI is available to paid API accounts when the provider has capacity. Weather, maps, geocoding, search and vision remain unavailable until configured. Provider quotas can be lower than a plan’s overall request allowance.</p></article>
          <article><strong>Provider safety</strong><p>Prae API normalizes friendly errors and does not return raw upstream secrets, provider keys, or raw provider errors.</p></article>
          <article><strong>Self service</strong><p>Rotate or revoke keys and read usage from your dashboard or <code>/api/v1/account/usage</code>.</p></article>
        </div>
      </section>
      <form id="beta" class="beta-form" name="prae-ai-beta" aria-label="Join Prae AI Private Beta">
        <div>
          <span class="status-pill">Private Beta Request</span>
          <h3>Join the Prae AI Private Beta</h3>
          <p>Tell us what you want to build. Contact Prae Autonomous Systems support at <a href="mailto:${site.company.supportEmail}">${site.company.supportEmail}</a>. No backend account required.</p>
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
        <p>Prae Autonomous Systems research is practical: assistants, agents, developer systems, logistics intelligence, memory, safety, and future robotics interfaces.</p>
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
        <p>Prae Autonomous Systems is built around practical ambition: intelligent systems that are useful, private, reliable, and understandable.</p>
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
          <h3>Why Prae Autonomous Systems exists</h3>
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
        <p>Prae Autonomous Systems is preparing for future collaborators across engineering, AI research, design, product, and remote-first operations.</p>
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
          <div class="section-kicker">Fresh from Prae</div>
          <h2>Your words. More possibilities.</h2>
        </div>
        <p>See what is new in Farad, PraChat, PraeHire and Mexty. Start on the websites, and follow the app versions as testing continues.</p>
      </div>
      <div class="news-grid">
        ${renderUpdates(site.news)}
      </div>
      <p class="updates-note">Our websites are open. Farad's Android, computer and early Quest versions are prepared for private testing. Store links will appear here after publication. Your accounts and plans stay the same.</p>
    </section>

    <section id="contact" class="section contact section-bleed">
      <div class="contact-inner">
        <div>
          <div class="section-kicker">Contact</div>
          <h2>Start a conversation with Prae Autonomous Systems.</h2>
          <p>For support, media, product partnerships, careers and developer enquiries.</p>
          <div class="contact-founder">
            <img src="${founder.photo}" alt="${founder.name}" width="72" height="72" loading="lazy" decoding="async" />
            <div>
              <strong>${founder.name}</strong>
              <span>Founder · AI Engineer · Software Engineer · Product Builder</span>
              <a href="mailto:${site.company.supportEmail}">${site.company.supportEmail}</a>
            </div>
          </div>
          <div class="contact-meta">
            <article>
              <span>Founder</span>
              <strong>${founder.name}</strong>
            </article>
            <article>
              <span>Email</span>
              <strong><a href="mailto:${site.company.supportEmail}">${site.company.supportEmail}</a></strong>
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
        <form class="contact-form" name="contact" aria-label="Contact Prae Autonomous Systems">
          <label>Name <input name="name" autocomplete="name" required placeholder="Your name" /></label>
          <label>Email <input name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></label>
          <label>Company <input name="company" autocomplete="organization" placeholder="Company (optional)" /></label>
          <label>Topic <select name="topic">${site.contactTopics.map((item) => `<option>${item}</option>`).join("")}</select></label>
          <label>Message <textarea name="message" rows="4" required placeholder="Tell Prae Autonomous Systems what you need."></textarea></label>
          <button class="button primary" type="submit">Send Message</button>
          <p class="form-note" role="status" aria-live="polite"></p>
        </form>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div>
      <span>Prae Autonomous Systems</span>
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
const route=location.pathname.replace(/\/$/,'')||'/';
const routes={'#top':'/','#products':'/products','#developers':'/developers','#platform':'/platform','#research':'/research','#careers':'/careers','#company':'/company','#about':'/company','#founder':'/company','#news':'/updates','#contact':'/contact','#api-pricing':'/developers/plans','#api-dashboard':'/developers/dashboard','#beta':'/developers'};
function routeMarkup(markup,filter=false){const template=document.createElement('template');template.innerHTML=markup;const content=template.content;
 for(const link of content.querySelectorAll('a[href]')){const href=link.getAttribute('href');if(routes[href])link.setAttribute('href',routes[href]);if(/linkedin\.com/.test(href)){link.textContent='Connect on LinkedIn';}}
 const selected={'/products':['products'],'/developers':['developers'],'/developers/docs':['developers'],'/developers/sdk':['developers'],'/account':['company'],'/media':['founder'],'/developers/plans':['platform'],'/developers/dashboard':['platform'],'/platform':['platform'],'/research':['research'],'/careers':['careers'],'/company':['about','founder','company'],'/contact':['contact'],'/updates':['news']}[route];
 if(filter)content.querySelector('#beta')?.remove();
 if(route!=='/developers/plans'&&route!=='/developers/dashboard'){for(const id of ['api-pricing','api-dashboard'])content.querySelector('#'+id)?.remove();}
 if(route==='/developers/plans'||route==='/developers/dashboard'){const target=content.querySelector(route.endsWith('plans')?'#api-pricing':'#api-dashboard');const section=content.querySelector('#platform');if(target&&section){const intro=document.createElement('div');intro.className='section-heading';intro.innerHTML='<p class="eyebrow">Prae developer tools</p><h1>'+(route.endsWith('plans')?'Choose your API plan':'Your API account')+'</h1><p>Sign in to manage your own access. <a href="/developers/plans">Plans</a> · <a href="/developers/dashboard">Dashboard</a> · <a href="/developers">Help and SDKs</a></p>';section.replaceChildren(intro,target);}}
 if(filter&&selected){for(const section of [...content.children]){if(section.tagName==='SECTION'&&!selected.includes(section.id))section.remove();}}
 else if(filter&&route==='/'){for(const section of [...content.children])section.remove();const news=document.createElement('section');news.className='section is-visible';news.innerHTML='<p class="eyebrow">Fresh from Prae</p><h2>Your words. New possibilities.</h2><p>Explore our products, connect your assistant and see what is new.</p><div class="hero-actions"><a class="button primary" href="/updates">See what is new</a><a class="button" href="/products">Explore products</a><a class="button" href="/developers">Build with Prae</a></div>';content.append(news);}
 return template.innerHTML;
}
if(route==='/'&&routes[location.hash]&&routes[location.hash]!=='/')location.replace(routes[location.hash]+location.search);
const deferredMarkup = routeMarkup(pageMarkup.slice(deferredStart, footerStart),true);
app.innerHTML = routeMarkup(pageMarkup.slice(0, deferredStart)+'<div id="deferred-content"></div></main>'+pageMarkup.slice(footerStart));
if(route!=='/')document.querySelector('#top')?.remove();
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
  const unavailable = plan.monthlyRequests > 200000;
  const action = unavailable ? `<button class="button" type="button" disabled>Capacity not available yet</button>` : isFree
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
        ${isFree ? '<p class="form-note">Limited pilot places. Sign-in and email verification required.</p>' : '<p class="form-note">30 days per verified payment. No automatic renewal. Provider quotas also apply.</p>'}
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

async function apiAccountRequest(path,{method='GET',body,expectedAccount}={}){const company=await import('./concierge.js'),account=await company.requireCompanyAccount(),epoch=company.companyAccountEpoch();if(expectedAccount&&(expectedAccount.uid!==account.uid||expectedAccount.epoch!==epoch))throw Error('Your account changed. Please try again.');const response=await fetch(API_BASE_URL+'/api/v1'+path,{method,headers:{Authorization:'Bearer '+account.token,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await response.json().catch(()=>({}));if(epoch!==company.companyAccountEpoch())throw Error('Your account changed. Please try again.');if(!response.ok)throw Error(describeApiError(data,'The API account could not respond.'));return {data,account};}
async function handleRotateApiKey(){try{await(await import('./concierge.js')).requireCompanyAccount();if(!await confirmAction('Create a replacement key? Your current key will stop working immediately.'))return;const {data}=await apiAccountRequest('/account/keys/rotate',{method:'POST',body:{}});renderDashboardSubscription(data);setDashboardMessage('Replacement key created. Copy it now; it will not be shown again.');}catch(error){setDashboardMessage(error.message);}}

function describeApiError(payload, fallback) {
  // The backend returns { error: { code, message, request_id } }.
  const detail = payload?.error?.message || payload?.detail;
  return typeof detail === "string" ? detail : fallback;
}


function showIssuedKey(data,feedback){
 feedback.textContent='Your access is ready. Open My API dashboard to see your plan and usage.';
 if(typeof data.api_key!=='string')return;
 const panel=document.createElement('section');panel.className='issued-api-key';panel.dataset.private='';
 const label=document.createElement('label');label.textContent='Your private API key — copy it now';
 const input=document.createElement('input');input.readOnly=true;input.value=data.api_key;input.autocomplete='off';input.spellcheck=false;label.append(input);
 const copy=document.createElement('button');copy.type='button';copy.textContent='Copy key';copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);copy.textContent='Copied';}catch{input.select();copy.textContent='Select and copy the key';}};
 const dashboard=document.createElement('a');dashboard.href='/developers/dashboard';dashboard.textContent='Open my dashboard';panel.append(label,copy,dashboard);feedback.after(panel);
 window.addEventListener('prae-account-change',()=>{input.value='';panel.remove();},{once:true});
}

async function handleApiPlanCheckout(event){const button=event.currentTarget,plan=apiPlans.find(p=>p.id===button.dataset.planId);if(!plan)return;const original=button.textContent;button.disabled=true;let feedback=button.parentElement.querySelector('[data-checkout-feedback]');if(!feedback){feedback=document.createElement('p');feedback.dataset.checkoutFeedback='';feedback.setAttribute('role','status');button.after(feedback);}feedback.textContent='Checking your account…';try{const company=await import('./concierge.js'),account=await company.requireCompanyAccount(),epoch=company.companyAccountEpoch();button.textContent=plan.priceUsd?'Opening secure checkout…':'Creating free API access…';const {data,account:requestAccount}=await apiAccountRequest(plan.priceUsd?'/billing/checkout':'/billing/free-key',{method:'POST',body:plan.priceUsd?{plan_id:plan.id}:{},expectedAccount:{uid:account.uid,epoch}});if(requestAccount.uid!==account.uid||company.companyAccountEpoch()!==epoch)throw Error('Your account changed. Please try again.');try{localStorage.setItem('prae_api_reference:'+account.uid,data.reference);}catch{}if(plan.priceUsd){const destination=hostedCheckoutUrl(data.payment_link);if(!destination)throw Error('The checkout link could not be verified.');location.assign(destination);}else{showIssuedKey(data,feedback);renderDashboardSubscription(data);setDashboardMessage('Your free API key is ready. Copy it now; only its hash is stored.');document.querySelector('#api-dashboard')?.scrollIntoView({behavior:'smooth',block:'start'});}}catch(error){feedback.textContent=error.message;setDashboardMessage(error.message);}finally{button.disabled=false;button.textContent=original;}}

async function handleDashboardLookup(event) {
  event.preventDefault();
  const reference = new FormData(event.currentTarget).get("reference");
  await loadDashboardAccess(reference);
}

async function handleBillingReturn(){const params=new URLSearchParams(location.search),reference=params.get('api_ref')||params.get('tx_ref');if(reference&&(location.hash==='#api-dashboard'||location.pathname.replace(/\/$/,'')==='/developers/dashboard')){renderDeferredContent();setTimeout(()=>loadDashboardAccess(reference,true,params.get('transaction_id')),0);}}
async function loadDashboardAccess(reference,verify=false,transactionId=null){
  try{
    setDashboardMessage('Checking your signed-in API account…');const company=await import('./concierge.js');await company.requireCompanyAccount();const epoch=company.companyAccountEpoch();
    let result,verificationMessage='';
    // Only a payment return or an explicit check requests authoritative verification.
    if(reference&&reference!=='free'){
      try{({data:result}=await apiAccountRequest('/billing/verify',{method:'POST',body:{reference,...(transactionId?{transaction_id:transactionId}:{})}}));}
      catch(error){verificationMessage=error.message;}
    }
    const {data:account}=await apiAccountRequest('/account');
    if(epoch!==company.companyAccountEpoch())throw Error('Your account changed. Please check access again.');
    renderDashboardSubscription({...account,...(result?.api_key?{api_key:result.api_key}:{})});
    setDashboardMessage(result?.api_key?'Payment verified. Copy this key now; only its hash is stored.':account.pending_checkouts?.length?'You can continue an unfinished payment below, or choose another available plan. Access starts after verification.':account.status==='none'?'Choose a plan to create your API key.':'Your API account is up to date. Existing keys are not redisplayed.');
    if(verificationMessage)setDashboardMessage(verificationMessage+' You can continue an unfinished checkout below.');
  }catch(error){setDashboardMessage(error.message);}
}

function renderDashboardSubscription(payload) {
  const pending=document.querySelector('#api-pending-checkouts');if(pending)renderPendingCheckouts(pending,payload.pending_checkouts,reference=>loadDashboardAccess(reference,true));
  setDashboardField("plan", payload.plan_name || payload.plan_id || "Active plan");
  setDashboardField("status", payload.status || "active");
  setDashboardField("remaining", typeof payload.requests_remaining === "number" ? payload.requests_remaining.toLocaleString() : "-");
  setDashboardField("rateLimit", payload.rate_limit_per_minute ? `${payload.rate_limit_per_minute.toLocaleString()} requests/minute` : "-");
  const keyInput = document.querySelector('[data-dashboard-field="apiKey"]');
  if (keyInput) keyInput.value = payload.api_key || (payload.key_prefix ? payload.key_prefix + "… — choose Rotate key for a replacement" : "Choose a plan to create a key");
}

async function copyDashboardApiKey(){try{await(await import('./concierge.js')).requireCompanyAccount();const input=document.querySelector('[data-dashboard-field="apiKey"]');if(!input||!/^prae_[-_A-Za-z0-9]{43}$/.test(input.value)){setDashboardMessage('Create or rotate your own key before copying.');return;}try{await navigator.clipboard.writeText(input.value);setDashboardMessage('API key copied. Keep it private.');}catch{input.select();setDashboardMessage('Select and copy your key from the field.');}}catch(error){setDashboardMessage(error.message);}}
window.addEventListener('prae-account-change',()=>{document.querySelector('#api-pending-checkouts')?.replaceChildren();const input=document.querySelector('[data-dashboard-field="apiKey"]');if(input)input.value='Sign in and choose a plan to create a key';for(const field of ['plan','status','remaining','rateLimit'])setDashboardField(field,'—');setDashboardMessage('Sign in with your own account to view API access.');});

function setDashboardField(field, value) {
  const node = document.querySelector(`[data-dashboard-field="${field}"]`);
  if (node) node.textContent = value;
}

function setDashboardMessage(value) {
  setDashboardField("message", value);
}

async function handlePraeFormSubmit(event) {
  try{await(await import('./concierge.js')).requireCompanyAccount();}catch{event.preventDefault();return;}
  event.preventDefault();
  const form = event.currentTarget;
  const note = form.querySelector(".form-note");
  const isBeta = form.classList.contains("beta-form");
  const submit = form.querySelector('button[type="submit"]');
  const data = new FormData(form);
  data.append("_subject", isBeta ? "Prae AI Private Beta Request" : `Prae Autonomous Systems enquiry: ${data.get("topic") || "Contact"}`);
  data.append("_captcha", "false");
  data.append("_template", "table");
  data.append("source", "Prae Autonomous Systems website");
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
    const subject = encodeURIComponent(isBeta ? "Prae AI Private Beta Request" : `Prae Autonomous Systems enquiry: ${data.get("topic") || "Contact"}`);
    const body = encodeURIComponent([...data.entries()].filter(([key]) => !key.startsWith("_")).map(([key, value]) => `${key}: ${value}`).join("\n"));
    window.location.href = `mailto:support@praetechnologies.online?subject=${subject}&body=${body}`;
    if (note) note.textContent = "If your email app did not open, email support@praetechnologies.online directly.";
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
if(route!=='/')renderDeferredContent();

window.addEventListener("load", () => {
  window.setTimeout(() => {
    loadHeroVideo();
    initNetworkCanvas();
  }, 600);
}, { once: true });

// Load after the existing page is mounted; preserve all existing developer/billing controls.
void import('./concierge.js').then(()=>{if(route==='/account')document.querySelector('#company-account')?.click();}).catch(()=>{const note=document.createElement('p');note.className='section';note.textContent='The conversation could not load. You can still browse Products, Developers and Contact.';document.querySelector('main')?.append(note);});

const pageNames={'/products':'Products','/developers':'Developer platform','/developers/docs':'API documentation','/developers/sdk':'Developer SDKs','/developers/plans':'API plans','/developers/dashboard':'My API account','/updates':'Fresh from Prae','/company':'About','/media':'Media recognition','/account':'My account','/contact':'Support'};if(pageNames[route])document.title=pageNames[route]+' | Prae Autonomous Systems';const canonical=document.querySelector('link[rel="canonical"]');if(canonical)canonical.href='https://praetechnologies.online'+(route==='/'?'/':route);if(route==='/account')document.querySelector('#company-account')?.click();
