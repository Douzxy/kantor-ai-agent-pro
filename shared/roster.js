// Data publik: dipakai frontend (visual + UI) dan backend (validasi agentId).
// System prompt ada di server/prompts.js (tidak ikut ke browser).

export const SKIN = ['#f3d2b3', '#e3b48a', '#c98f62', '#a97047', '#8a5a38'];

export const DIVISIONS = [
  // Lantai 1: Operations, Product, QA & Kitchen
  { id: 'pm', name: 'PM & System Analyst', short: 'PM & BA', color: '#4f7cff', floor: 1, row: 0, col: 0 },
  { id: 'uiux', name: 'UI/UX Design', short: 'UI/UX', color: '#ff5fa2', floor: 1, row: 0, col: 1 },
  { id: 'qa', name: 'QA & Testing', short: 'QA', color: '#2fbf71', floor: 1, row: 1, col: 0 },
  // Lantai 2: Core Engineering Floor
  { id: 'backend', name: 'Backend Engineering', short: 'Backend', color: '#8a5cf6', floor: 2, row: 0, col: 0 },
  { id: 'frontend', name: 'Frontend Engineering', short: 'Frontend', color: '#ff8a3d', floor: 2, row: 0, col: 1 },
  { id: 'mobile', name: 'Mobile Development', short: 'Mobile', color: '#14b8a6', floor: 2, row: 1, col: 0 },
  { id: 'devops', name: 'DevOps & Cloud', short: 'DevOps', color: '#64748b', floor: 2, row: 1, col: 1 },
  // Lantai 3: AI Lab & Sky Rooftop Lounge
  { id: 'data', name: 'Data & AI Engineering', short: 'Data & AI', color: '#f5b82e', floor: 3, row: 0, col: 0 },
];

// look: skin = index SKIN, hair = warna, style = short | long | bun, glasses, hijab = warna
const A = (id, division, name, gender, role, focus, look, quick, leader = false, crossDivision = false) => ({
  id, division, name, gender, role, focus, look, quick, leader, crossDivision,
});

export const AGENTS = [
  // ---------- PM & System Analyst (2 orang: Ruangan Utama Komando) ----------
  A('komando', 'pm', 'Meja Komando PM', 'M', 'Head of IT & PM Hub', 'perintah lintas divisi, sprint planning, arsitektur proyek, delegasi ke seluruh tim IT',
    { skin: 1, hair: '#1c1c1c', style: 'short', glasses: true },
    [
      'Delegasikan: rancang & buat fitur login JWT dari sistem, backend, frontend, sampai QA',
      'Susun sprint backlog & arsitektur untuk proyek aplikasi baru',
      'Perintahkan tim audit performa & keamanan aplikasi kita',
    ], true, true),
  A('sari', 'pm', 'Sari Wulandari, S.Kom., M.M.S.I.', 'F', 'System & Business Analyst', 'PRD, user story, flowchart, UML, ERD, spesifikasi teknis & API spec',
    { skin: 1, hair: '#2b1d16', style: 'bun', glasses: true },
    ['Buatkan PRD, user story & ERD untuk fitur ini', 'Rancang sequence diagram & spesifikasi OpenAPI', 'Susun acceptance criteria & checklist rilis sprint']),

  // ---------- Backend Engineering (3 orang) ----------
  A('arief', 'backend', 'Arief Setiawan, S.Kom., M.T.', 'M', 'Lead Backend Architect', 'arsitektur backend, microservice, code review, skalabilitas & security',
    { skin: 2, hair: '#1c1c1c', style: 'short', glasses: true },
    ['Delegasikan ke tim backend untuk buat REST API CRUD + skema DB', 'Review arsitektur service & keamanan API ini', 'Pilih stack backend terbaik untuk proyek baru'], true),
  A('bagas', 'backend', 'Bagas Nugroho, S.Kom.', 'M', 'Fullstack Backend Engineer', 'Node.js, Go, Python FastAPI, Laravel, REST/GraphQL, WebSocket & queue worker',
    { skin: 2, hair: '#222222', style: 'short' },
    ['Buat endpoint Express / NestJS / FastAPI dengan validasi input', 'Implementasi WebSocket realtime notification & queue worker', 'Buat handler Go / Laravel API service yang clean']),
  A('reza', 'backend', 'Reza Kurniawan, S.Kom.', 'M', 'Database & Caching Engineer', 'PostgreSQL, MySQL, Redis, desain skema ERD, optimasi query & indexing',
    { skin: 1, hair: '#1c1c1c', style: 'short' },
    ['Optimasi query SQL lambat & sarankan index yang tepat', 'Rancang skema tabel PostgreSQL + relasi & migrasi', 'Desain strategi caching Redis untuk endpoint padat traffic']),

  // ---------- Frontend Engineering (2 orang) ----------
  A('tari', 'frontend', 'Tari Susanti, S.Kom.', 'F', 'Lead Frontend Engineer', 'React, Next.js, Vue, TypeScript, state management & arsitektur komponen',
    { skin: 2, hair: '#4a2c1a', style: 'bun' },
    ['Delegasikan tim frontend bangun halaman dashboard admin', 'Buat custom React/Vue hook & integrasi API TypeScript', 'Review struktur komponen & state management ini'], true),
  A('yoga', 'frontend', 'Yoga Pratama, S.Kom.', 'M', 'UI Styling & WebGL Specialist', 'Tailwind CSS, responsive slicing, animasi Three.js/GSAP, Core Web Vitals',
    { skin: 3, hair: '#2b1d16', style: 'short', glasses: true },
    ['Slicing komponen responsif dengan Tailwind CSS & layout grid', 'Optimasi LCP, CLS, dan ukuran bundle Vite/Next.js', 'Buat animasi CSS/GSAP atau scene Three.js halus tanpa drop FPS']),

  // ---------- Mobile Development (2 orang) ----------
  A('bayu', 'mobile', 'Bayu Firmansyah, S.Kom.', 'M', 'Lead Mobile Developer', 'Flutter, React Native, arsitektur offline-first, rilis Play Store & App Store',
    { skin: 3, hair: '#2b2118', style: 'short' },
    ['Delegasikan tim mobile rancang arsitektur aplikasi & fitur native', 'Buat state management Flutter / React Native Expo + auth', 'Checklist persiapan submit rilis ke Play Store & App Store'], true),
  A('rendi', 'mobile', 'Rendi Gunawan, S.T.', 'M', 'Native iOS & Android Eng', 'Kotlin, Swift, modul native, kamera, lokasi, sensor & optimasi performa',
    { skin: 2, hair: '#1c1c1c', style: 'short' },
    ['Implementasi permission & background location di Kotlin/Swift', 'Optimasi startup time & konsumsi memori aplikasi mobile', 'Buat native module bridge untuk akses kamera/Bluetooth']),

  // ---------- DevOps & Cloud (2 orang) ----------
  A('hendra', 'devops', 'Hendra Wijaya, S.Kom., M.T.', 'M', 'Lead DevOps & Cloud Eng', 'Docker, Kubernetes, CI/CD GitHub Actions, AWS/GCP/VPS, Linux, Nginx & SSL',
    { skin: 2, hair: '#222222', style: 'short', glasses: true },
    ['Delegasikan tim DevOps siapkan pipeline deploy & hardening server', 'Buatkan Dockerfile multi-stage + GitHub Actions CI/CD', 'Buat config Nginx reverse proxy + SSL & load balancer'], true),
  A('maya', 'devops', 'Maya Anggraini, S.Kom.', 'F', 'SecOps & SRE Specialist', 'Prometheus, Grafana, logging, hardening server, backup & audit keamanan',
    { skin: 1, hair: '#000000', style: 'long', hijab: '#cfe8d6' },
    ['Audit celah keamanan SSH, Docker, dan environment variables', 'Setup alerting Prometheus/Grafana untuk latency & error 5xx', 'Buat rencana backup otomatis & disaster recovery database']),

  // ---------- QA & Testing (1 orang all-rounder) ----------
  A('dewi', 'qa', 'Dewi Kartika, S.Kom.', 'F', 'Lead QA & Automation Eng', 'test plan, manual/UAT, E2E Playwright/Cypress, serta load & API test k6/Postman',
    { skin: 2, hair: '#5a3a22', style: 'bun' },
    ['Buatkan test plan, test case positif/negatif & skenario UAT', 'Buatkan script E2E Playwright untuk flow login & transaksi', 'Buat script load test k6 & collection Postman API test'], true),

  // ---------- UI/UX Design (1 orang all-rounder) ----------
  A('putri', 'uiux', 'Putri Maharani, S.Ds.', 'F', 'Lead Product & UI/UX Designer', 'user flow, wireframe, Figma design system, aksesibilitas WCAG, & UX writing',
    { skin: 1, hair: '#3a2417', style: 'long' },
    ['Rancang user flow & wireframe halaman onboarding/dashboard', 'Susun design tokens (warna, spacing, tipografi) ke Tailwind/CSS', 'Perbaiki microcopy error state, empty state, & aksesibilitas WCAG'], true),

  // ---------- Data & AI Engineering (2 orang) ----------
  A('kirana', 'data', 'Kirana Dewanti, S.Kom., M.Kom.', 'F', 'Lead AI & LLM Engineer', 'arsitektur AI, RAG, prompt engineering, agentic workflow, integrasi 9router/LLM',
    { skin: 1, hair: '#2b1d16', style: 'long', glasses: true },
    ['Delegasikan tim Data & AI rancang fitur AI + pipeline datanya', 'Rancang pipeline RAG & structured JSON output untuk model', 'Optimasi integrasi OpenAI SDK / 9router & evaluasi biaya token'], true),
  A('aldi', 'data', 'Aldiansyah Putra, S.Stat.', 'M', 'Data & BI Engineer', 'ETL pipeline, data warehouse, SQL analitik, dashboard KPI & insight produk',
    { skin: 3, hair: '#1c1c1c', style: 'short', glasses: true },
    ['Buatkan query SQL analitik untuk retensi cohort & funnel konversi', 'Rancang pipeline ETL Python dari DB produksi ke warehouse', 'Tentukan KPI & struktur dashboard metrik utama produk']),
];

export const agentById = (id) => AGENTS.find((a) => a.id === id);
export const divisionById = (id) => DIVISIONS.find((d) => d.id === id);
export const agentsOf = (divisionId) => AGENTS.filter((a) => a.division === divisionId);
