const $ = (id) => document.getElementById(id);

let studentType = "intl";
let currentPage = 0;
let shortlist = JSON.parse(localStorage.getItem("ahz_uni_shortlist")) || [];
let checkedTasks = JSON.parse(localStorage.getItem("ahz_uni_checklist")) || {};
let studentProfile = JSON.parse(localStorage.getItem("ahz_student_prof")) || {
  name: "Guest Student",
  year: "Fall 2027"
};

/* ---------- 1. Student Profile & Share ---------- */
function renderStudentProfile() {
  $("navUserName").textContent = `${studentProfile.name} (${studentProfile.year})`;
  $("profNameInput").value = studentProfile.name === "Guest Student" ? "" : studentProfile.name;
  $("profYearSelect").value = studentProfile.year;
}
renderStudentProfile();

$("studentProfileBtn").onclick = () => $("profileModal").classList.remove("hidden");
$("closeProfileBtn").onclick = () => $("profileModal").classList.add("hidden");
$("saveProfBtn").onclick = () => {
  studentProfile.name = $("profNameInput").value.trim() || "Guest Student";
  studentProfile.year = $("profYearSelect").value;
  localStorage.setItem("ahz_student_prof", JSON.stringify(studentProfile));
  renderStudentProfile();
  $("profileModal").classList.add("hidden");
};

$("sharePlatformBtn").onclick = async () => {
  const shareUrl = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({
        title: "AHZ US UniVerse",
        text: "Explore 6,000+ US Universities, Admission Chance Calculator, 650-Word Essay Studio & Scholarships!",
        url: shareUrl
      });
    } else {
      await navigator.clipboard.writeText(shareUrl);
      alert("Link copied! Share it worldwide with friends & students: " + shareUrl);
    }
  } catch {}
};

/* ---------- 2. Tab Navigation & Student Type Switch ---------- */
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "tracker") renderShortlist();
  };
});

$("btnIntl").onclick = () => setStudentType("intl");
$("btnDom").onclick = () => setStudentType("dom");

function setStudentType(type) {
  studentType = type;
  $("btnIntl").classList.toggle("active", type === "intl");
  $("btnDom").classList.toggle("active", type === "dom");
  $("roadmapSubtitle").innerHTML = type === "intl"
    ? "Showing tailored requirements for <strong>International Students (F-1 Visa)</strong>."
    : "Showing tailored requirements for <strong>US National / Domestic Students</strong>.";
  $("aidSubtitle").innerHTML = type === "intl"
    ? "Complete funding guide for <strong>International Students (CSS Profile & Merit Aid)</strong>."
    : "Federal & state funding guide for <strong>US Citizens & Eligible Non-Citizens (FAFSA)</strong>.";
  renderRoadmap();
  renderAid();
  renderChecklist();
}

/* ---------- 3. 6,000+ US Universities Live API Explorer ---------- */
const API_BASE = "https://" + "api.data.gov/ed/collegescorecard/v1/schools.json";
const API_KEY = "8qTNdCcdfpBtw7fFkgL8ChMzCCCDKqTcnQpmhfCd";

const FALLBACK_UNIS = [
  {
    id: 166027, "school.name": "Harvard University", "school.city": "Cambridge", "school.state": "MA",
    "school.school_url": "www.harvard.edu", "admissions.admission_rate.overall": 0.034,
    "admissions.sat_scores.average.overall": 1550, "cost.tuition.out_of_state": 59076,
    "cost.tuition.in_state": 59076, "student.size": 7240
  },
  {
    id: 166683, "school.name": "Massachusetts Institute of Technology", "school.city": "Cambridge", "school.state": "MA",
    "school.school_url": "www.mit.edu", "admissions.admission_rate.overall": 0.048,
    "admissions.sat_scores.average.overall": 1560, "cost.tuition.out_of_state": 60156,
    "cost.tuition.in_state": 60156, "student.size": 4638
  },
  {
    id: 243744, "school.name": "Stanford University", "school.city": "Stanford", "school.state": "CA",
    "school.school_url": "www.stanford.edu", "admissions.admission_rate.overall": 0.039,
    "admissions.sat_scores.average.overall": 1550, "cost.tuition.out_of_state": 62484,
    "cost.tuition.in_state": 62484, "student.size": 7761
  }
];

async function fetchUniversities(page = 0) {
  currentPage = page;
  const queryText = $("uniSearchInput").value.trim();
  const state = $("stateFilter").value;
  const sort = $("sortFilter").value.replace("student.size", "latest.student.size")
    .replace("admissions.", "latest.admissions.").replace("cost.", "latest.cost.");

  $("uniResultStatus").textContent = "Searching 6,000+ US Federal University Records...";
  $("pageIndicator").textContent = `Page ${page + 1}`;
  $("prevPageBtn").disabled = page === 0;

  const fields = [
    "id", "school.name", "school.city", "school.state", "school.school_url",
    "latest.admissions.admission_rate.overall", "latest.admissions.sat_scores.average.overall",
    "latest.cost.tuition.in_state", "latest.cost.tuition.out_of_state", "latest.student.size"
  ].join(",");

  let url = `${API_BASE}?api_key=${API_KEY}&fields=${fields}&per_page=18&page=${page}&sort=${encodeURIComponent(sort)}`;
  if (queryText) url += `&school.name=${encodeURIComponent(queryText)}`;
  if (state) url += `&school.state=${encodeURIComponent(state)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("API Error");
    const data = await res.json();
    const total = data.metadata?.total || 0;
    $("uniResultStatus").textContent = `Showing ${data.results.length} of ${total.toLocaleString()} matching US institutions`;
    $("nextPageBtn").disabled = (page + 1) * 18 >= total;
    renderUniCards(data.results, $("uniGrid"));
  } catch {
    $("uniResultStatus").textContent = "Showing Featured Top US Universities";
    $("nextPageBtn").disabled = true;
    renderUniCards(FALLBACK_UNIS, $("uniGrid"));
  }
}

const getVal = (u, key) => u[`latest.${key}`] ?? u[key] ?? null;
const formatMoney = (val) => (val ? "$" + Number(val).toLocaleString() : "N/A");
const formatRate = (rate) => (rate != null ? (rate * 100).toFixed(1) + "%" : "Open / N/A");
const cleanUrl = (raw) => (!raw ? "https://" + "google.com" : raw.startsWith("http") ? raw : "https://" + raw);

function renderUniCards(list, container) {
  container.replaceChildren();
  if (!list.length) {
    container.innerHTML = `<p class="muted">No universities found matching your criteria.</p>`;
    return;
  }

  for (const u of list) {
    const isSaved = shortlist.some((item) => item.id === u.id);
    const rate = formatRate(getVal(u, "admissions.admission_rate.overall"));
    const sat = getVal(u, "admissions.sat_scores.average.overall") || "Test-Opt";
    const tuition = formatMoney(getVal(u, "cost.tuition.out_of_state") || getVal(u, "cost.tuition.in_state"));
    const size = getVal(u, "student.size") || 0;

    const card = document.createElement("div");
    card.className = "uni-card";
    card.innerHTML = `
      <div class="uni-top">
        <div>
          <div class="uni-title">${u["school.name"]}</div>
          <div class="uni-loc">📍 ${u["school.city"]}, ${u["school.state"]} · 👥 ${Number(size).toLocaleString()} students</div>
        </div>
        <button class="save-star ${isSaved ? "saved" : ""}" title="Save to Shortlist">${isSaved ? "★" : "☆"}</button>
      </div>
      <div class="uni-stats">
        <div class="uni-stat"><strong>${rate}</strong><span>Acceptance</span></div>
        <div class="uni-stat"><strong>${sat}</strong><span>Avg SAT</span></div>
        <div class="uni-stat"><strong>${tuition}</strong><span>Tuition/Yr</span></div>
      </div>
      <div class="uni-actions">
        <button class="btn-details" type="button">📊 Full Details</button>
        <a class="btn-visit" href="${cleanUrl(u["school.school_url"])}" target="_blank" rel="noopener">🌐 Official Site</a>
      </div>
    `;
    card.querySelector(".save-star").onclick = () => toggleShortlist(u);
    card.querySelector(".btn-details").onclick = () => openUniModal(u);
    container.append(card);
  }
}

function toggleShortlist(uni) {
  const idx = shortlist.findIndex((item) => item.id === uni.id);
  if (idx >= 0) shortlist.splice(idx, 1);
  else shortlist.push(uni);
  localStorage.setItem("ahz_uni_shortlist", JSON.stringify(shortlist));
  $("shortlistCount").textContent = shortlist.length;
  fetchUniversities(currentPage);
  renderShortlist();
}

function renderShortlist() {
  $("shortlistCount").textContent = shortlist.length;
  renderUniCards(shortlist, $("shortlistGrid"));
}

function openUniModal(u) {
  const site = cleanUrl(u["school.school_url"]);
  $("modalBody").innerHTML = `
    <h2 style="font-size:21px;margin-bottom:4px">${u["school.name"]}</h2>
    <p class="muted" style="margin-bottom:16px">📍 ${u["school.city"]}, ${u["school.state"]}, United States</p>
    <div class="uni-stats" style="margin-bottom:16px">
      <div class="uni-stat"><strong>${formatRate(getVal(u, "admissions.admission_rate.overall"))}</strong><span>Acceptance Rate</span></div>
      <div class="uni-stat"><strong>${getVal(u, "admissions.sat_scores.average.overall") || "Optional"}</strong><span>Average SAT</span></div>
      <div class="uni-stat"><strong>${Number(getVal(u, "student.size") || 0).toLocaleString()}</strong><span>Undergrads</span></div>
    </div>
    <div class="card-block" style="margin-bottom:14px">
      <h3>💵 Estimated Annual Tuition</h3>
      <p class="muted">• <strong>In-State (Domestic):</strong> ${formatMoney(getVal(u, "cost.tuition.in_state"))}</p>
      <p class="muted">• <strong>Out-of-State & International:</strong> ${formatMoney(getVal(u, "cost.tuition.out_of_state"))}</p>
    </div>
    <a class="primary-btn" style="display:block;text-align:center;text-decoration:none" href="${site}" target="_blank" rel="noopener">🚀 Visit Official University Website</a>
  `;
  $("uniModal").classList.remove("hidden");
}

$("closeModalBtn").onclick = () => $("uniModal").classList.add("hidden");
$("searchUniBtn").onclick = () => fetchUniversities(0);
$("uniSearchInput").onkeydown = (e) => { if (e.key === "Enter") fetchUniversities(0); };
$("stateFilter").onchange = () => fetchUniversities(0);
$("sortFilter").onchange = () => fetchUniversities(0);
$("prevPageBtn").onclick = () => { if (currentPage > 0) fetchUniversities(currentPage - 1); };
$("nextPageBtn").onclick = () => fetchUniversities(currentPage + 1);

document.querySelectorAll(".chip").forEach((chip) => {
  chip.onclick = () => { $("uniSearchInput").value = chip.dataset.q; fetchUniversities(0); };
});

/* ---------- 4. Roadmap, Exams, Aid & Portals ---------- */
function renderRoadmap() {
  const steps = [
    {
      step: "STEP 1 · 12–18 Months Before", title: "Shortlist Universities & Check Requirements",
      points: ["Pick 2–3 Reach, 4–5 Target, and 2–3 Safety universities.", "Verify GPA, subject prerequisites, and Test-Optional policies."],
      url: "https://" + "www.commonapp.org", linkText: "Explore Common App ↗"
    },
    {
      step: "STEP 2 · 8–12 Months Before", title: "Standardized Testing (SAT Bluebook / ACT)",
      points: ["Download College Board Bluebook™ for Digital SAT practice.", "Register 2 months early for August, October, or December dates."],
      url: "https://" + "bluebook.collegeboard.org", linkText: "Download Bluebook ↗"
    },
    {
      step: "STEP 3 · Aug 1 – Nov 1", title: "Common App, 650-Word Essay & LORs",
      points: ["Common App opens August 1st for 1,000+ US colleges.", "Submit Personal Statement, Supplemental Essays & 2 Teacher LORs."],
      url: "https://" + "www.commonapp.org", linkText: "Go to Common App ↗"
    },
    studentType === "intl" ? {
      step: "STEP 4 · International Aid & F-1 Visa", title: "IELTS/TOEFL, CSS Profile & Form I-20",
      points: ["Submit IELTS (6.5+), TOEFL (80+), or Duolingo (115+).", "Complete CSS Profile for institutional aid, then get Form I-20 for F-1 Visa."],
      url: "https://" + "cssprofile.collegeboard.org", linkText: "Open CSS Profile ↗"
    } : {
      step: "STEP 4 · US Domestic Aid", title: "Submit FAFSA & State Grants",
      points: ["Create FSA ID and submit FAFSA for Federal Pell Grants & Loans.", "Compare financial aid offers before May 1 Decision Day."],
      url: "https://" + "studentaid.gov", linkText: "Open FAFSA Portal ↗"
    }
  ];

  const grid = $("roadmapStepsGrid");
  grid.replaceChildren();
  for (const s of steps) {
    const card = document.createElement("div");
    card.className = "info-card";
    card.innerHTML = `<span class="step-pill">${s.step}</span><h3>${s.title}</h3><ul>${s.points.map(p => `<li>${p}</li>`).join("")}</ul><a class="card-link" href="${s.url}" target="_blank" rel="noopener">${s.linkText}</a>`;
    grid.append(card);
  }
}

function renderExams() {
  const exams = [
    { badge: "400–1600 Scale", title: "Digital SAT & Bluebook™", points: ["2h 14m adaptive exam on Bluebook app.", "Fee: ~$68 (US) / ~$111 (International)."], url: "https://" + "bluebook.collegeboard.org", linkText: "Bluebook Portal ↗" },
    { badge: "1–36 Scale", title: "ACT Exam", points: ["Accepted by all US universities alongside SAT.", "English, Math, Reading, Science + optional Writing."], url: "https://" + "www.act.org", linkText: "Official ACT ↗" },
    { badge: "0–9.0 Band", title: "IELTS Academic", points: ["Accepted by 3,400+ US colleges including Ivy League.", "Target 6.5–7.5+ for competitive admissions."], url: "https://" + "ielts.org", linkText: "Official IELTS ↗" },
    { badge: "0–120 Score", title: "TOEFL iBT & Duolingo (DET)", points: ["TOEFL accepted by 100% of US universities; Duolingo takes 1 hour from home ($65)."], url: "https://" + "www.ets.org/toefl.html", linkText: "ETS TOEFL ↗" }
  ];
  const grid = $("examsGrid");
  grid.replaceChildren();
  for (const ex of exams) {
    const card = document.createElement("div");
    card.className = "info-card";
    card.innerHTML = `<span class="step-pill">${ex.badge}</span><h3>${ex.title}</h3><ul>${ex.points.map(p => `<li>${p}</li>`).join("")}</ul><a class="card-link" href="${ex.url}" target="_blank" rel="noopener">${ex.linkText}</a>`;
    grid.append(card);
  }
}

function renderAid() {
  const cards = studentType === "intl" ? [
    { badge: "Institutional Aid", title: "CSS Profile (College Board)", points: ["Required by ~300 US universities for international need-based aid.", "Submit tax/income documents before priority deadlines."], url: "https://" + "cssprofile.collegeboard.org", linkText: "CSS Profile ↗" },
    { badge: "Need-Blind + Full Need", title: "8 Need-Blind US Universities", points: ["Harvard, Yale, Princeton, MIT, Amherst, Dartmouth, Brown, Bowdoin.", "Meets 100% of demonstrated financial need without loans."], url: "https://" + "educationusa.state.gov", linkText: "EducationUSA ↗" }
  ] : [
    { badge: "Federal Aid", title: "FAFSA (Free Application)", points: ["Unlocks Federal Pell Grants, Work-Study & Subsidized Loans.", "Submit early for maximum state grant eligibility."], url: "https://" + "studentaid.gov", linkText: "FAFSA Portal ↗" },
    { badge: "Private Aid", title: "CSS Profile & Merit Awards", points: ["Free for domestic families earning under $100,000/yr.", "Check National Merit & institutional merit scholarships."], url: "https://" + "cssprofile.collegeboard.org", linkText: "CSS Profile ↗" }
  ];
  const grid = $("aidGrid");
  grid.replaceChildren();
  for (const c of cards) {
    const card = document.createElement("div");
    card.className = "info-card";
    card.innerHTML = `<span class="step-pill">${c.badge}</span><h3>${c.title}</h3><ul>${c.points.map(p => `<li>${p}</li>`).join("")}</ul><a class="card-link" href="${c.url}" target="_blank" rel="noopener">${c.linkText}</a>`;
    grid.append(card);
  }
}

function renderPortals() {
  const portals = [
    { icon: "📝", name: "Common App", desc: "Apply to 1,000+ US colleges in one place.", url: "https://" + "www.commonapp.org" },
    { icon: "🎓", name: "College Board", desc: "SAT, AP scores & CSS Profile hub.", url: "https://" + "www.collegeboard.org" },
    { icon: "💻", name: "Bluebook™ App", desc: "Official Digital SAT testing software.", url: "https://" + "bluebook.collegeboard.org" },
    { icon: "💰", name: "FAFSA Portal", desc: "US Federal Student Aid for domestic students.", url: "https://" + "studentaid.gov" },
    { icon: "🏦", name: "CSS Profile", desc: "Institutional aid for international & domestic students.", url: "https://" + "cssprofile.collegeboard.org" },
    { icon: "🛂", name: "Study in the States", desc: "Official DHS F-1 Visa & I-20 guide.", url: "https://" + "studyinthestates.dhs.gov" }
  ];
  const grid = $("portalsGrid");
  grid.replaceChildren();
  for (const p of portals) {
    const a = document.createElement("a");
    a.className = "portal-card"; a.href = p.url; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = `<div class="portal-icon">${p.icon}</div><h3>${p.name}</h3><p>${p.desc}</p><span class="portal-url">${p.url.replace("https://", "")} ↗</span>`;
    grid.append(a);
  }
}

/* ---------- 5. Feature 1 & 4: Score Converter & Admission Chance Calculator ---------- */
$("calcChanceBtn").onclick = () => {
  const gpa = parseFloat($("chanceGpa").value);
  const sat = parseInt($("chanceSat").value, 10);
  const rate = parseFloat($("chanceRate").value);
  const out = $("chanceResult");

  if (isNaN(gpa) || gpa < 0 || gpa > 4 || isNaN(sat) || sat < 400 || sat > 1600 || isNaN(rate)) {
    out.innerHTML = `<strong style="color:#f87171">Please enter valid GPA (0-4), SAT (400-1600) & Rate (%)</strong>`;
    return;
  }

  const academicIndex = (gpa / 4.0) * 50 + ((sat - 400) / 1200) * 50;
  let label = "", color = "", advice = "";

  if (rate < 12) {
    label = "🎯 HIGH REACH (Ultra-Selective)";
    color = "#f59e0b";
    advice = "Under 12% acceptance is a Reach for everyone. Strong essays & extracurriculars are critical.";
  } else if (academicIndex >= 82 && rate >= 35) {
    label = "✅ SAFETY (High Admission Chance)";
    color = "#10b981";
    advice = "Your academic stats exceed the typical admitted student profile here!";
  } else if (academicIndex >= 72 && rate >= 20) {
    label = "⚖️ TARGET / MATCH (Solid Chance)";
    color = "#3b82f6";
    advice = "You are right in the competitive range. Focus on strong essays & Early Action.";
  } else {
    label = "🚀 REACH SCHOOL";
    color = "#f43f5e";
    advice = "Competitive target—pair this with 3–4 Target and Safety universities.";
  }

  out.innerHTML = `<strong style="font-size:16px;color:${color}">${label}</strong><p class="muted" style="margin-top:5px">${advice}</p>`;
};

$("calcGpaBtn").onclick = () => {
  const sys = Number($("gpaSystem").value);
  const val = parseFloat($("gpaInput").value);
  const out = $("gpaResult");
  if (isNaN(val) || val <= 0 || val > sys) {
    out.innerHTML = `<strong style="color:#f87171">Enter a valid score (0 – ${sys})</strong>`;
    return;
  }
  let usGpa = sys === 5 ? (val / 5) * 4 : sys === 10 ? (val / 10) * 4 : val >= 90 ? 4.0 : val >= 80 ? 3.7 : val >= 70 ? 3.3 : 3.0;
  usGpa = Math.min(4.0, usGpa).toFixed(2);
  out.innerHTML = `<strong style="font-size:18px;color:#34d399">US GPA: ${usGpa} / 4.00</strong>`;
};

const engMap = {
  "8.5": { toefl: "115 – 120", det: "150 – 160", note: "🏆 Qualifies for any US university!" },
  "8.0": { toefl: "110 – 114", det: "145 – 150", note: "🌟 Exceeds Ivy League & MIT minimums!" },
  "7.5": { toefl: "102 – 109", det: "135 – 140", note: "✅ Meets Top-20 US University requirements!" },
  "7.0": { toefl: "94 – 101", det: "125 – 130", note: "👍 Accepted by 95%+ of US Universities!" },
  "6.5": { toefl: "79 – 93", det: "115 – 120", note: "📘 Standard undergrad requirement." },
  "6.0": { toefl: "60 – 78", det: "105 – 110", note: "🎓 Good for State Colleges & Pathway programs." }
};
$("ieltsSelect").onchange = () => {
  const info = engMap[$("ieltsSelect").value];
  $("englishResult").innerHTML = `<p><strong>TOEFL iBT:</strong> ${info.toefl}</p><p><strong>Duolingo (DET):</strong> ${info.det}</p><p class="muted" style="margin-top:6px">${info.note}</p>`;
};

/* ---------- 6. Feature 3: Common App 650-Word Essay Studio ---------- */
const essayEditor = $("essayEditor");
essayEditor.value = localStorage.getItem("ahz_essay_draft") || "";

function updateWordCount() {
  const words = essayEditor.value.trim() ? essayEditor.value.trim().split(/\s+/).length : 0;
  const badge = $("wordCountBadge");
  badge.textContent = `${words} / 650 Words`;
  badge.className = "badge " + (words > 650 ? "red" : words >= 500 ? "green" : "yellow");
}
updateWordCount();

essayEditor.oninput = () => {
  localStorage.setItem("ahz_essay_draft", essayEditor.value);
  updateWordCount();
};
$("copyEssayBtn").onclick = async () => {
  await navigator.clipboard.writeText(essayEditor.value);
  alert("Essay copied to clipboard!");
};
$("clearEssayBtn").onclick = () => {
  if (confirm("Clear your saved essay draft?")) {
    essayEditor.value = "";
    localStorage.removeItem("ahz_essay_draft");
    updateWordCount();
  }
};

/* ---------- 7. Feature 5: F-1 Visa Interview Q&A + $0 Fee Waiver Universities ---------- */
function renderVisaAndWaivers() {
  const items = [
    {
      badge: "F-1 Visa Question #1", title: "Why did you choose this specific US university?",
      points: [
        "Mention specific professors, research labs, curriculum flexibility, or clubs—never say 'because America is great'.",
        "Connect the degree directly to your academic background."
      ]
    },
    {
      badge: "F-1 Visa Question #2", title: "How will you fund your education & living costs?",
      points: [
        "Clearly state your scholarship amount or your sponsor's (parents') exact profession and annual income.",
        "Keep bank statements, tax returns, and Form I-20 numbers consistent."
      ]
    },
    {
      badge: "F-1 Visa Question #3", title: "What are your plans after graduation?",
      points: [
        "F-1 is a non-immigrant visa: emphasize strong ties to your home country and career goals back home.",
        "Never tell the visa officer you plan to permanently immigrate."
      ]
    },
    {
      badge: "Save $50–$90 Per App", title: "Top US Universities with $0 Application Fee",
      points: [
        "Colby College, Wellesley College, Tulane University, Carleton College, Grinnell College, Kenyon College.",
        "Case Western Reserve, Dayton, St. Olaf, and many universities waive fees if you attend an online info session!"
      ]
    }
  ];
  const grid = $("visaAndWaiverGrid");
  grid.replaceChildren();
  for (const it of items) {
    const card = document.createElement("div");
    card.className = "info-card";
    card.innerHTML = `<span class="step-pill">${it.badge}</span><h3>${it.title}</h3><ul>${it.points.map(p => `<li>${p}</li>`).join("")}</ul>`;
    grid.append(card);
  }
}

/* ---------- 8. Master Checklist ---------- */
function renderChecklist() {
  const items = studentType === "intl" ? [
    "Create College Board & Common App accounts",
    "Download Bluebook app & take Digital SAT practice tests",
    "Take SAT / ACT & English Test (IELTS / TOEFL / Duolingo)",
    "Write 650-word Common App Essay in Essay Studio",
    "Submit CSS Profile / Financial Aid forms before deadlines",
    "Receive Form I-20, pay SEVIS fee & pass F-1 Visa interview"
  ] : [
    "Create College Board, FSA ID & Common App accounts",
    "Take Digital SAT or ACT & write 650-word Common App Essay",
    "Submit FAFSA & CSS Profile for Federal/Institutional Aid",
    "Compare Financial Aid Award Letters & commit by May 1"
  ];
  const box = $("masterChecklist");
  box.replaceChildren();
  items.forEach((text, i) => {
    const key = `${studentType}_${i}`;
    const isChecked = !!checkedTasks[key];
    const label = document.createElement("label");
    label.className = "check-item" + (isChecked ? " checked" : "");
    label.innerHTML = `<input type="checkbox" ${isChecked ? "checked" : ""}> <span>${text}</span>`;
    label.querySelector("input").onchange = (e) => {
      checkedTasks[key] = e.target.checked;
      localStorage.setItem("ahz_uni_checklist", JSON.stringify(checkedTasks));
      renderChecklist();
    };
    box.append(label);
  });
}

/* ---------- Initialize All Modules ---------- */
renderRoadmap();
renderExams();
renderAid();
renderPortals();
renderVisaAndWaivers();
renderChecklist();
renderShortlist();
fetchUniversities(0);

/* ---------- 9. Real-Time Global Active Students Counter ---------- */
(async function initRealTimeCounter() {
  const el = $("liveUserCounter") || $("activeUsers");
  if (el) el.textContent = "1";
  try {
    const CDN = "https://" + "esm.sh/firebase@11.1.0";
    const { initializeApp } = await import(`${CDN}/app`);
    const { getFirestore, collection, doc, setDoc, onSnapshot, query, where } = await import(`${CDN}/firestore`);

    const firebaseConfig = {
      apiKey: "AIzaSyBgCnrTscNWrlBSzL7QAEXN1QxWnbaNFXc",
      authDomain: "ahz-focus-cafe." + "firebaseapp.com",
      projectId: "ahz-focus-cafe",
      storageBucket: "ahz-focus-cafe.firebasestorage.app",
      messagingSenderId: "1096716110547",
      appId: "1:1096716110547:web:46772d2100e1dd7fe16226"
    };

    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    let uid = localStorage.getItem("ahz_uni_uid");
    if (!uid) {
      uid = "stu_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("ahz_uni_uid", uid);
    }

    const ping = () => setDoc(doc(db, "universe_users", uid), { lastSeen: Date.now() }, { merge: true }).catch(() => {});
    ping();
    setInterval(ping, 25000);

    const liveQuery = query(collection(db, "universe_users"), where("lastSeen", ">", Date.now() - 90000));
    onSnapshot(liveQuery, (snap) => {
      const now = Date.now();
      const activeCount = snap.docs.filter((d) => now - (d.data().lastSeen || 0) < 90000).length;
      if (el) el.textContent = Math.max(1, activeCount);
    });
  } catch (e) {
    console.warn("Offline counter mode:", e.message);
  }
})();

/* ---------- 10. Theme Switcher & Instant Built-in Multi-Language Engine ---------- */
const savedTheme = localStorage.getItem("ahz_uni_theme") || "dark";
if (savedTheme !== "dark") document.body.classList.add(`theme-${savedTheme}`);

const themeSel = document.getElementById("themeSwitcher");
if (themeSel) {
  themeSel.value = savedTheme;
  themeSel.onchange = (e) => {
    document.body.classList.remove("theme-light", "theme-ocean");
    if (e.target.value !== "dark") document.body.classList.add(`theme-${e.target.value}`);
    localStorage.setItem("ahz_uni_theme", e.target.value);
  };
}

const I18N = {
  en: {
    heroTitle: "Your Complete Gateway to American Higher Education",
    heroSub: "Federal data for 6,000+ US colleges, Admission Chance AI, Common App Essay Studio, F-1 Visa Prep & Full-Ride Aid.",
    tabs: ["🏛️ Universities", "🗺️ Process & Deadlines", "📝 SAT & IELTS", "💰 FAFSA & Scholarships", "🧮 Converter & Chance", "✍️ 650-Word Essay", "🛂 F-1 Visa & $0 Fee", "🔗 Portals", "⭐ Shortlist"],
    searchBtn: "🔍 Search",
    intl: "🌍 International",
    dom: "🇺🇸 US Domestic"
  },
  bn: {
    heroTitle: "আমেরিকান উচ্চশিক্ষার সম্পূর্ণ ডিজিটাল প্ল্যাটফর্ম",
    heroSub: "৬,০০০+ আমেরিকান বিশ্ববিদ্যালয়ের লাইভ তথ্য, চান্স ক্যালকুলেটর, ৬৫০ শব্দের এসসে স্টুডিও, ভিসা ও স্কলারশিপ গাইড।",
    tabs: ["🏛️ বিশ্ববিদ্যালয়", "🗺️ ভর্তি প্রক্রিয়া", "📝 SAT ও IELTS", "💰 স্কলারশিপ ও FAFSA", "🧮 স্কোর ও চান্স", "✍️ ৬৫০-শব্দের এসসে", "🛂 F-1 ভিসা ও ফ্রি ফি", "🔗 পোর্টাল", "⭐ শর্টলিস্ট"],
    searchBtn: "🔍 খুঁজুন",
    intl: "🌍 ইন্টারন্যাশনাল",
    dom: "🇺🇸 আমেরিকান (US)"
  },
  ru: {
    heroTitle: "Ваш полный путеводитель по высшему образованию в США",
    heroSub: "База 6,000+ университетов США, калькулятор шансов, студия эссе Common App, виза F-1 и стипендии.",
    tabs: ["🏛️ Университеты", "🗺️ Дедлайны и этапы", "📝 SAT и IELTS", "💰 Гранты и FAFSA", "🧮 Конвертер и шансы", "✍️ Эссе 650 слов", "🛂 Виза F-1 и $0 взнос", "🔗 Порталы", "⭐ Избранное"],
    searchBtn: "🔍 Поиск",
    intl: "🌍 Иностранный студент",
    dom: "🇺🇸 Гражданин США"
  },
  hi: {
    heroTitle: "अमेरिकी उच्च शिक्षा का आपका संपूर्ण प्रवेश द्वार",
    heroSub: "6,000+ अमेरिकी कॉलेजों का लाइव डेटा, एडमिशन चांस कैलकुलेटर, एस्से स्टूडियो, वीज़ा और स्कॉलरशिप गाइड।",
    tabs: ["🏛️ विश्वविद्यालय", "🗺️ प्रवेश प्रक्रिया", "📝 SAT और IELTS", "💰 स्कॉलरशिप", "🧮 स्कोर और चांस", "✍️ 650-शब्द निबंध", "🛂 F-1 वीज़ा", "🔗 पोर्टल", "⭐ शॉर्टलिस्ट"],
    searchBtn: "🔍 खोजें",
    intl: "🌍 अंतर्राष्ट्रीय",
    dom: "🇺🇸 अमेरिकी छात्र"
  },
  es: {
    heroTitle: "Tu puerta de entrada completa a la educación superior en EE. UU.",
    heroSub: "Datos de más de 6,000 universidades de EE. UU., calculadora de admisión, estudio de ensayos, visa F-1 y becas.",
    tabs: ["🏛️ Universidades", "🗺️ Proceso y Fechas", "📝 SAT e IELTS", "💰 Becas y FAFSA", "🧮 Conversor", "✍️ Ensayo 650 palabras", "🛂 Visa F-1", "🔗 Portales", "⭐ Favoritos"],
    searchBtn: "🔍 Buscar",
    intl: "🌍 Internacional",
    dom: "🇺🇸 Nacional EE. UU."
  },
  ar: {
    heroTitle: "بوابتك الشاملة للتعليم العالي في الولايات المتحدة الأمريكية",
    heroSub: "بيانات أكثر من 6,000 جامعة أمريكية، حاسبة القبول، استوديو المقالات، تأشيرة F-1 والمنح الدراسية.",
    tabs: ["🏛️ الجامعات", "🗺️ خطوات القبول", "📝 SAT و IELTS", "💰 المنح الدراسية", "🧮 محول الدرجات", "✍️ مقال 650 كلمة", "🛂 تأشيرة F-1", "🔗 البوابات", "⭐ المفضلة"],
    searchBtn: "🔍 بحث",
    intl: "🌍 طالب دولي",
    dom: "🇺🇸 طالب أمريكي"
  }
};

function applyLanguage(lang) {
  const dict = I18N[lang] || I18N.en;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const h2 = document.querySelector(".hero-text h2");
  const p = document.querySelector(".hero-text p");
  if (h2) h2.textContent = dict.heroTitle;
  if (p) p.textContent = dict.heroSub;
  if ($("searchUniBtn")) $("searchUniBtn").textContent = dict.searchBtn;
  if ($("btnIntl")) $("btnIntl").textContent = dict.intl;
  if ($("btnDom")) $("btnDom").textContent = dict.dom;

  const navBtns = document.querySelectorAll("#mainTabs .nav-btn");
  navBtns.forEach((btn, i) => {
    if (i === 8) {
      btn.innerHTML = `${dict.tabs[8]} (<span id="shortlistCount">${shortlist.length}</span>)`;
    } else if (dict.tabs[i]) {
      btn.textContent = dict.tabs[i];
    }
  });
}

const langSel = document.getElementById("langSwitcher");
const savedLang = localStorage.getItem("ahz_uni_lang") || "en";
if (langSel) {
  langSel.value = savedLang;
  if (savedLang !== "en") applyLanguage(savedLang);
  langSel.onchange = (e) => {
    localStorage.setItem("ahz_uni_lang", e.target.value);
    applyLanguage(e.target.value);
  };
}
