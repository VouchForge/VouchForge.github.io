const projects = [
  {
    id: "northstar",
    name: "Northstar Protocol",
    tokenName: "Northstar",
    ticker: "NORTH",
    chain: "Base",
    status: "upcoming",
    timing: "Upcoming — date not set",
    description: "A fictional community coordination protocol exploring open-source tools for local groups.",
    supply: "1,000,000,000",
    saleAllocation: "20%",
    teamAllocation: "20%",
    treasuryAllocation: "40%",
    liquidityAllocation: "20%",
    walletCap: "5%",
    bond: "$10,000 example",
    bondAsset: "USDC proposed",
    creatorWallet: "Not published in this sample",
    treasuryWallet: "Not published in this sample",
    liquidityLock: "180 days proposed",
    vesting: "24 months, 6-month cliff proposed",
    bondTerms: "Not defined in this sample",
    adminControls: "Not disclosed in this sample",
    website: "northstar.example",
    badge: "SAMPLE DISCLOSURE",
    sample: true
  },
  {
    id: "cinder",
    name: "Cinder Labs",
    tokenName: "Cinder",
    ticker: "CIND",
    chain: "Ethereum",
    status: "live",
    timing: "Demo only — no actual launch date",
    description: "A fictional developer tooling project with public token allocation and vesting assumptions.",
    supply: "250,000,000",
    saleAllocation: "15%",
    teamAllocation: "20%",
    treasuryAllocation: "45%",
    liquidityAllocation: "20%",
    walletCap: "3%",
    bond: "Not specified",
    bondAsset: "Not specified",
    creatorWallet: "Not published in this sample",
    treasuryWallet: "Not published in this sample",
    liquidityLock: "90 days proposed",
    vesting: "36 months, 12-month cliff proposed",
    bondTerms: "Not defined in this sample",
    adminControls: "Not disclosed in this sample",
    website: "cinder.example",
    badge: "SAMPLE DISCLOSURE",
    sample: true
  },
  {
    id: "fieldnotes",
    name: "Fieldnotes DAO",
    tokenName: "Fieldnotes",
    ticker: "NOTE",
    chain: "Solana",
    status: "draft",
    timing: "Not announced",
    description: "A fictional experiment for collaborative, community-owned public research notes.",
    supply: "50,000,000",
    saleAllocation: "Not decided",
    teamAllocation: "Not decided",
    treasuryAllocation: "Not decided",
    liquidityAllocation: "Not decided",
    walletCap: "Not decided",
    bond: "Not specified",
    bondAsset: "Not specified",
    creatorWallet: "Not provided",
    treasuryWallet: "Not provided",
    liquidityLock: "Not decided",
    vesting: "Not decided",
    bondTerms: "Not decided",
    adminControls: "Not decided",
    website: "Not provided",
    badge: "SAMPLE DISCLOSURE",
    sample: true
  }
];

let activeFilter = "all";
let selectedProject = null;
let profile = { displayName: "", handle: "", bio: "" };

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setView(name) {
  document.querySelectorAll(".view").forEach(view => {
    view.classList.toggle("active", view.id === `view-${name}`);
  });
  document.querySelectorAll(".side-link").forEach(link => {
    link.classList.toggle("active", link.dataset.view === name);
  });

  const titles = {
    projects: "Launch dashboard",
    create: "Create a project",
    profile: "My profile",
    detail: selectedProject?.name || "Project details",
    about: "How PactLaunch works"
  };
  document.querySelector("#breadcrumbTitle").textContent = titles[name] || "Workspace";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function projectCard(project) {
  const statusLabels = { live: "Demo live", upcoming: "Upcoming", draft: "Draft" };
  const statusClass = { live: "live", upcoming: "upcoming", draft: "draft" };
  return `
    <article class="project-card">
      <div class="project-card-top">
        <div class="project-avatar">${escapeHtml(project.ticker.slice(0, 2))}</div>
        <span class="project-status ${statusClass[project.status]}">${statusLabels[project.status]}</span>
      </div>
      <div class="project-title-row"><div><h3>${escapeHtml(project.name)}</h3><span class="project-ticker">${escapeHtml(project.ticker)} · ${escapeHtml(project.chain)}</span></div><span class="card-arrow">↗</span></div>
      <p class="project-description">${escapeHtml(project.description)}</p>
      <div class="project-card-rules">
        <div><span>Sale allocation</span><strong>${escapeHtml(project.saleAllocation)}</strong></div>
        <div><span>Initial wallet cap</span><strong>${escapeHtml(project.walletCap)}</strong></div>
        <div><span>Creator bond</span><strong>${escapeHtml(project.bond)}</strong></div>
      </div>
      <div class="project-card-foot"><span class="disclosure-mark" aria-hidden="true">i</span>${escapeHtml(project.badge)} · NOT VERIFIED</div>
      <button class="card-open" data-project="${escapeHtml(project.id)}" aria-label="Inspect ${escapeHtml(project.name)}"></button>
    </article>`;
}

function renderProjects() {
  const query = document.querySelector("#projectSearch").value.trim().toLowerCase();
  const filtered = projects.filter(project =>
    (activeFilter === "all" || project.status === activeFilter) &&
    `${project.name} ${project.ticker} ${project.chain} ${project.description}`.toLowerCase().includes(query)
  );

  document.querySelector("#projectGrid").innerHTML = filtered.length
    ? filtered.map(projectCard).join("")
    : `<div class="empty-state"><strong>No matching projects</strong><span>Try another search or filter.</span></div>`;

  document.querySelector("#projectCount").textContent = String(projects.length).padStart(2, "0");
  document.querySelector("#allCount").textContent = projects.length;
  document.querySelector("#liveCount").textContent = projects.filter(p => p.status === "live").length;
  document.querySelector("#upcomingCount").textContent = projects.filter(p => p.status === "upcoming").length;
  document.querySelector("#draftCount").textContent = projects.filter(p => p.status === "draft").length;
}

function detailMarkup(project) {
  const hasDisclosure = value => {
    const normalized = String(value ?? "").trim().toLowerCase();
    return normalized !== "" && !/^(not decided|not specified|not published|not provided|not disclosed|not defined|not announced)/.test(normalized);
  };
  const allocationValues = [
    project.saleAllocation,
    project.teamAllocation,
    project.treasuryAllocation,
    project.liquidityAllocation
  ].map(value => Number.parseFloat(value));
  const allocationTotal = allocationValues.every(Number.isFinite) &&
    Math.abs(allocationValues.reduce((total, amount) => total + amount, 0) - 100) <= 0.001;
  const disclosures = [
    ["Total supply", hasDisclosure(project.supply)],
    ["Allocation breakdown totals 100%", allocationTotal],
    ["Initial sale cap", hasDisclosure(project.walletCap)],
    ["Creator bond amount", hasDisclosure(project.bond)],
    ["Bond claim / release terms", hasDisclosure(project.bondTerms)],
    ["Liquidity arrangement", hasDisclosure(project.liquidityLock)],
    ["Team vesting", hasDisclosure(project.vesting)],
    ["Creator / team wallet", hasDisclosure(project.creatorWallet)],
    ["Treasury wallet", hasDisclosure(project.treasuryWallet)],
    ["Admin / upgrade controls", hasDisclosure(project.adminControls)]
  ];
  const details = [
    ["Network", project.chain, "Selected by creator · not connected"],
    ["Launch timing", project.timing, "Creator-entered · not verified"],
    ["Total supply", project.supply, "Creator-disclosed · not verified"],
    ["Sale allocation", project.saleAllocation, "Creator-disclosed · not verified"],
    ["Team / creator allocation", project.teamAllocation, "Creator-disclosed · not verified"],
    ["Treasury / community allocation", project.treasuryAllocation, "Creator-disclosed · not verified"],
    ["Liquidity allocation", project.liquidityAllocation, "Creator-disclosed · not verified"],
    ["Max initial allocation / address", project.walletCap, "Initial distribution only; does not cap later ownership"],
    ["Creator bond", project.bond, `${project.bondAsset} · no escrow in demo`],
    ["Bond claim / release terms", project.bondTerms, "Creator summary · no claim process in demo"],
    ["Liquidity arrangement", project.liquidityLock, "Proposed term · no on-chain lock verified"],
    ["Team vesting", project.vesting, "Proposed term · no vesting contract verified"],
    ["Creator / team wallet", project.creatorWallet, "Public address disclosure only · not verified"],
    ["Treasury wallet", project.treasuryWallet, "Public address disclosure only · not verified"],
    ["Admin / upgrade controls", project.adminControls, "Creator-disclosed · not verified"],
    ["Project website", project.website, "Creator-entered · not reviewed"]
  ];
  return `
    <div class="detail-heading">
      <div class="project-avatar large-avatar">${escapeHtml(project.ticker.slice(0, 2))}</div>
      <div class="detail-title"><p class="eyebrow">PROJECT DISCLOSURE · ${project.sample ? "FICTIONAL SAMPLE" : "LOCAL DRAFT"}</p><h1>${escapeHtml(project.name)}</h1><span>${escapeHtml(project.tokenName)} (${escapeHtml(project.ticker)}) · ${escapeHtml(project.chain)}</span></div>
      <span class="project-status ${escapeHtml(project.status)}">${project.status === "live" ? "Demo live" : project.status === "upcoming" ? "Upcoming" : "Draft"}</span>
    </div>
    <div class="detail-alert"><strong>Not independently verified</strong><span>Every rule below is creator-entered demo data. No chain, contract, wallet, bond, or liquidity position has been checked.</span></div>
    <div class="detail-columns">
      <section class="detail-card"><div class="detail-card-head"><div><p class="eyebrow">BEFORE PARTICIPATING</p><h2>Launch rules</h2></div><span class="not-verified">DISCLOSED ONLY</span></div>
        ${details.map(([label, value, note]) => `<div class="rule-row"><div><strong>${escapeHtml(label)}</strong><small>${escapeHtml(note)}</small></div><span>${escapeHtml(value)}</span></div>`).join("")}
      </section>
      <aside class="detail-side">
        <article class="detail-card"><p class="eyebrow">PROJECT OVERVIEW</p><p class="detail-description">${escapeHtml(project.description)}</p><div class="rule-row"><div><strong>Creator profile</strong><small>Not authenticated in demo</small></div><span>Unverified</span></div><div class="rule-row"><div><strong>Deployment status</strong><small>Prototype data only</small></div><span>No contract</span></div></article>
        <article class="detail-card disclosure-checklist"><p class="eyebrow">DISCLOSURE CHECKLIST</p><h2>What’s been entered?</h2><p class="checklist-note">This checks whether information was entered—not whether it is accurate or verified.</p><ul>${disclosures.map(([label, provided]) => `<li class="${provided ? "provided" : "missing"}"><span class="checklist-indicator" aria-hidden="true">${provided ? "✓" : "—"}</span><span>${escapeHtml(label)}</span><strong>${provided ? "Provided" : "Missing"}</strong></li>`).join("")}</ul></article>
        <article class="risk-card"><span class="risk-icon">!</span><div><strong>Disclosure is not protection</strong><p>Even enforceable launch rules cannot prevent price losses, wallet splitting, or every form of fraud. Never risk funds you cannot afford to lose.</p></div></article>
      </aside>
    </div>`;
}

function openProject(id) {
  const project = projects.find(item => item.id === id);
  if (!project) return;
  selectedProject = project;
  document.querySelector("#projectDetail").innerHTML = detailMarkup(project);
  setView("detail");
}

function updatePreview() {
  const form = document.querySelector("#projectForm");
  const value = name => form.elements.namedItem(name).value.trim();
  const name = value("name");
  const ticker = value("ticker");
  const description = value("description");
  const chain = value("chain");
  const sale = value("saleAllocation");
  const wallet = value("walletCap");
  const bond = value("bond");
  const allocationNames = ["saleAllocation", "teamAllocation", "treasuryAllocation", "liquidityAllocation"];
  const allocationValues = allocationNames.map(field => Number(value(field)));
  const allocationTotal = allocationValues.every(Number.isFinite)
    ? allocationValues.reduce((total, amount) => total + amount, 0)
    : 0;
  document.querySelector("#previewName").textContent = name || "Your project";
  document.querySelector("#previewTicker").textContent = ticker ? ticker.toUpperCase() : "TICKER";
  document.querySelector("#previewDescription").textContent = description || "Your project summary will appear here as buyers inspect the launch page.";
  document.querySelector("#previewChain").textContent = chain || "Not selected";
  document.querySelector("#previewSale").textContent = sale ? `${sale}%` : "—";
  document.querySelector("#previewWallet").textContent = wallet ? `${wallet}%` : "—";
  document.querySelector("#previewBond").textContent = bond ? `$${Number(bond).toLocaleString()} example` : "Not specified";
  document.querySelector("#allocationTotal").textContent = `${allocationTotal.toFixed(1).replace(/\.0$/, "")}%`;
  const allocationValid = Math.abs(allocationTotal - 100) <= 0.001;
  document.querySelector("#allocationTotal").classList.toggle("valid", allocationValid);
  document.querySelector("#allocationTotal").classList.toggle("invalid", !allocationValid);
  document.querySelector("#allocationMessage").textContent = allocationValid
    ? "Allocation adds to 100%."
    : `Remaining allocation: ${(100 - allocationTotal).toFixed(1).replace(/\.0$/, "")}%. Must total 100%.`;
  document.querySelector("#descriptionCount").textContent = String(description.length);
}

function readProjectForm(form) {
  const value = name => form.elements.namedItem(name).value.trim();
  const supply = Number(value("supply"));
  const saleAllocation = Number(value("saleAllocation"));
  const teamAllocation = Number(value("teamAllocation"));
  const treasuryAllocation = Number(value("treasuryAllocation"));
  const liquidityAllocation = Number(value("liquidityAllocation"));
  const walletCap = Number(value("walletCap"));
  const bondAmount = value("bond");
  return {
    id: `draft-${Date.now()}`,
    name: value("name"),
    tokenName: value("tokenName"),
    ticker: value("ticker").replace(/[^a-z0-9]/gi, "").toUpperCase(),
    chain: value("chain"),
    timing: value("timing"),
    status: "draft",
    description: value("description"),
    supply: Number.isFinite(supply) ? supply.toLocaleString("en-US") : "Not specified",
    saleAllocation: `${saleAllocation}%`,
    teamAllocation: `${teamAllocation}%`,
    treasuryAllocation: `${treasuryAllocation}%`,
    liquidityAllocation: `${liquidityAllocation}%`,
    walletCap: `${walletCap}%`,
    bond: bondAmount ? `$${Number(bondAmount).toLocaleString()} example` : "Not specified",
    bondAsset: value("bondAsset"),
    creatorWallet: value("creatorWallet") || "Not published",
    treasuryWallet: value("treasuryWallet") || "Not published",
    liquidityLock: value("liquidityLock"),
    vesting: value("vesting"),
    bondTerms: value("bondTerms") || "Not specified",
    adminControls: value("adminControls") || "Not specified",
    website: value("website") || "Not provided",
    badge: "LOCAL DRAFT",
    sample: false
  };
}

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => {
    setView(button.dataset.view);
    if (button.dataset.view === "create") updatePreview();
  });
});

document.querySelector("#connectWallet").addEventListener("click", () => {
  showToast("Wallet connection is not available in this prototype.");
});

document.querySelector("#dismissBanner").addEventListener("click", () => {
  document.querySelector(".prototype-banner").hidden = true;
});

document.querySelector("#projectSearch").addEventListener("input", renderProjects);

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach(item => item.classList.toggle("active", item === button));
    renderProjects();
  });
});

document.querySelector("#projectGrid").addEventListener("click", event => {
  const button = event.target.closest("[data-project]");
  if (button) openProject(button.dataset.project);
});

document.querySelector("#backToProjects").addEventListener("click", () => setView("projects"));

document.querySelectorAll("#projectForm input, #projectForm textarea, #projectForm select").forEach(input => {
  input.addEventListener("input", updatePreview);
  input.addEventListener("change", updatePreview);
});

document.querySelector("#projectForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const project = readProjectForm(form);
  if (!project.ticker) {
    showToast("Enter a ticker using letters or numbers.");
    return;
  }
  const allocationTotal = Number(form.elements.namedItem("saleAllocation").value) +
    Number(form.elements.namedItem("teamAllocation").value) +
    Number(form.elements.namedItem("treasuryAllocation").value) +
    Number(form.elements.namedItem("liquidityAllocation").value);
  if (Math.abs(allocationTotal - 100) > 0.001) {
    showToast("Token allocations must add up to exactly 100%.");
    return;
  }
  if (Number(form.elements.namedItem("walletCap").value) > Number(form.elements.namedItem("saleAllocation").value)) {
    showToast("The per-address initial cap cannot exceed the sale allocation.");
    return;
  }
  projects.unshift(project);
  selectedProject = project;
  renderProjects();
  openProject(project.id);
  form.reset();
  updatePreview();
  showToast("Draft created in this session only.");
});

document.querySelector("#profileForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  profile = {
    displayName: form.elements.namedItem("displayName").value.trim(),
    handle: form.elements.namedItem("handle").value.trim(),
    bio: form.elements.namedItem("bio").value.trim()
  };
  const initials = profile.displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "PL";
  document.querySelector("#profileAvatar").textContent = initials;
  document.querySelector("#profileAvatarLarge").textContent = initials;
  document.querySelector("#profileNamePreview").textContent = profile.displayName || "Your name";
  document.querySelector("#profileHandlePreview").textContent = profile.handle ? (profile.handle.startsWith("@") ? profile.handle : `@${profile.handle}`) : "@yourhandle";
  document.querySelector("#profileBioPreview").textContent = profile.bio || "Your public builder bio will appear here.";
  document.querySelector("#profileProjectCount").textContent = projects.filter(project => !project.sample).length;
  showToast("Profile updated in this session only.");
});

renderProjects();
updatePreview();
