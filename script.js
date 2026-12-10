// =============================================================
//  FIREBASE IMPORTS
// =============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, deleteDoc, doc,
  serverTimestamp, query, orderBy, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// =============================================================
//  CONFIG
// =============================================================
const firebaseConfig = {
  apiKey: "AIzaSyD3xr3VBr8bXs5fe_gNs6qXqgPbTjZum0k",
  authDomain: "fixup-568de.firebaseapp.com",
  projectId: "fixup-568de",
  storageBucket: "fixup-568de.firebasestorage.app",
  messagingSenderId: "138442993267",
  appId: "1:138442993267:web:86fcdb55ce505913580406",
  measurementId: "G-GQ3DNY4JJX"
};

const app  = initializeApp(firebaseConfig);
const db   = getFirestore(app);
const auth = getAuth(app);

// =============================================================
//  DOM
// =============================================================
const adminOverlay  = document.getElementById("adminOverlay");
const openAdmin     = document.getElementById("openAdmin");
const closeAdmin    = document.getElementById("closeAdmin");
const loginView     = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm     = document.getElementById("loginForm");
const logoutBtn     = document.getElementById("logoutBtn");
const adminEmailEl  = document.getElementById("adminEmail");
const teamForm      = document.getElementById("teamForm");
const brandForm     = document.getElementById("brandForm");
const teamGrid      = document.getElementById("teamGrid");
const heroTeamCards = document.getElementById("heroTeamCards");
const brandsGrid    = document.getElementById("brandsGrid");
const brandCount    = document.getElementById("brandCount");
const memberList    = document.getElementById("memberList");
const brandList     = document.getElementById("brandList");
const toastEl       = document.getElementById("toast");

// =============================================================
//  TOAST
// =============================================================
let toastTimer;
function toast(msg, isError = false) {
  toastEl.textContent = msg;
  toastEl.className = "toast show" + (isError ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
}

// =============================================================
//  MODAL OPEN / CLOSE
// =============================================================
function openModal() {
  adminOverlay.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  switchModalView(!!auth.currentUser);
}

function closeModal() {
  adminOverlay.classList.add("hidden");
  document.body.style.overflow = "";
}

function switchModalView(isLoggedIn) {
  if (isLoggedIn) {
    loginView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
  } else {
    loginView.classList.remove("hidden");
    dashboardView.classList.add("hidden");
  }
}

openAdmin.addEventListener("click", (e) => { e.preventDefault(); openModal(); });
closeAdmin.addEventListener("click", closeModal);
adminOverlay.addEventListener("click", (e) => {
  if (e.target === adminOverlay) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !adminOverlay.classList.contains("hidden")) closeModal();
});

// =============================================================
//  TABS
// =============================================================
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    const pane = document.getElementById(btn.dataset.tab);
    if (pane) pane.classList.add("active");
  });
});

// =============================================================
//  AUTH
// =============================================================
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email    = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);

    if (!cred.user.emailVerified) {
      await signOut(auth);
      toast("Please verify your email first!", true);
      return;
    }

    toast("Welcome back! 👋");
    loginForm.reset();
  } catch (err) {
    let msg = "Login failed.";
    if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") {
      msg = "Wrong email or password.";
    } else if (err.code === "auth/user-not-found") {
      msg = "No account with this email.";
    } else if (err.code === "auth/too-many-requests") {
      msg = "Too many attempts. Try later.";
    } else if (err.code === "auth/invalid-email") {
      msg = "Invalid email format.";
    }
    toast(msg, true);
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  toast("Logged out.");
});

onAuthStateChanged(auth, (user) => {
  if (user && user.emailVerified) {
    adminEmailEl.textContent = user.email;
    switchModalView(true);
  } else {
    adminEmailEl.textContent = "";
    switchModalView(false);
  }
});

// =============================================================
//  ADD TEAM MEMBER
// =============================================================
teamForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    toast("Please log in first.", true);
    return;
  }

  const name  = document.getElementById("memberName").value.trim();
  const role  = document.getElementById("memberRole").value.trim();
  const photo = document.getElementById("memberPhoto").value.trim();
  const fb    = document.getElementById("memberFb").value.trim();
  const ig    = document.getElementById("memberIg").value.trim();

  if (!name || !role || !photo) return;

  try {
    await addDoc(collection(db, "team"), {
      name, role, photo, fb, ig,
      order: Date.now(),
      createdAt: serverTimestamp()
    });
    toast("Member added ✅");
    teamForm.reset();
  } catch (err) {
    console.error(err);
    toast("Failed to add member.", true);
  }
});

// =============================================================
//  ADD BRAND
// =============================================================
brandForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    toast("Please log in first.", true);
    return;
  }

  const name = document.getElementById("brandName").value.trim();
  const tag  = document.getElementById("brandTag").value.trim();
  const logo = document.getElementById("brandLogo").value.trim();

  if (!name) return;

  try {
    await addDoc(collection(db, "brands"), {
      name, tag, logo,
      createdAt: serverTimestamp()
    });
    toast("Brand added ✅");
    brandForm.reset();
  } catch (err) {
    console.error(err);
    toast("Failed to add brand.", true);
  }
});

// =============================================================
//  REALTIME TEAM
//  (No orderBy → works even without composite index / on empty coll)
// =============================================================
function watchTeam() {
  const teamRef = collection(db, "team");

  onSnapshot(teamRef, (snap) => {
    // Sort client-side by createdAt/order (newest first → reverse for display)
    const members = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const ta = a.createdAt?.seconds ?? a.order ?? 0;
        const tb = b.createdAt?.seconds ?? b.order ?? 0;
        return ta - tb;
      });

    // ---- HERO cards (9:16) ----
    if (members.length === 0) {
      heroTeamCards.innerHTML = `<div class="loading" style="color:white;">No team members yet.</div>`;
    } else {
      heroTeamCards.innerHTML = members.map(m => renderHeroMember(m)).join("");
    }

    // ---- Team section ----
    if (members.length === 0) {
      teamGrid.innerHTML = `<div class="empty-state">No team members yet.</div>`;
    } else {
      teamGrid.innerHTML = members.map(m => renderTeamMember(m)).join("");
    }

    // ---- Admin list ----
    if (members.length === 0) {
      memberList.innerHTML = `<div class="empty-state">No team members yet.</div>`;
    } else {
      memberList.innerHTML = members.map(m => `
        <div class="item-row">
          <div class="item-row-left">
            <img class="item-thumb" src="${escapeHtml(m.photo)}" alt=""
              onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2242%22 height=%2242%22><rect width=%2242%22 height=%2242%22 fill=%22%23e2e8f0%22/></svg>'">
            <div class="item-info">
              <h4>${escapeHtml(m.name)}</h4>
              <p>${escapeHtml(m.role)}</p>
            </div>
          </div>
          <button class="btn-delete" data-id="${m.id}" data-type="team">Delete</button>
        </div>
      `).join("");

      memberList.querySelectorAll(".btn-delete").forEach(btn => {
        btn.onclick = () => deleteItem(btn.dataset.type, btn.dataset.id);
      });
    }
  }, (err) => {
    console.error("Team listener error:", err);
    const msg = `<div class="empty-state">Error loading team. Check Firestore rules.</div>`;
    heroTeamCards.innerHTML = `<div class="loading" style="color:white;">Error loading team.</div>`;
    teamGrid.innerHTML = msg;
    memberList.innerHTML = msg;
  });
}

// =============================================================
//  REALTIME BRANDS
//  (No orderBy → works without composite index / on empty coll)
// =============================================================
function watchBrands() {
  const brandsRef = collection(db, "brands");

  onSnapshot(brandsRef, (snap) => {
    const brands = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const ta = a.createdAt?.seconds ?? 0;
        const tb = b.createdAt?.seconds ?? 0;
        return tb - ta; // newest first
      });

    // ---- Public site grid ----
    if (brands.length === 0) {
      brandsGrid.innerHTML = `<div class="empty-state">No brands yet — coming soon!</div>`;
      brandCount.textContent = "0";
    } else {
      brandCount.textContent = brands.length;
      brandsGrid.innerHTML = brands.map(b => renderBrandCard(b)).join("");
    }

    // ---- Admin list ----
    if (brands.length === 0) {
      brandList.innerHTML = `<div class="empty-state">No brands yet.</div>`;
    } else {
      brandList.innerHTML = brands.map(b => `
        <div class="item-row">
          <div class="item-info">
            <h4>${escapeHtml(b.name || "")}</h4>
            <p>${escapeHtml(b.tag || "—")}</p>
          </div>
          <button class="btn-delete" data-id="${b.id}" data-type="brands">Delete</button>
        </div>
      `).join("");

      brandList.querySelectorAll(".btn-delete").forEach(btn => {
        btn.onclick = () => deleteItem(btn.dataset.type, btn.dataset.id);
      });
    }
  }, (err) => {
    console.error("Brands listener error:", err);
    brandsGrid.innerHTML = `<div class="empty-state">Could not load brands. Check Firestore rules.</div>`;
    brandList.innerHTML = `<div class="empty-state">Error loading brands.</div>`;
  });
}

// =============================================================
//  RENDER HELPERS
// =============================================================
function renderHeroMember(m) {
  const socials = `
    <div class="hero-member-socials">
      ${m.fb ? `<a href="${escapeHtml(m.fb)}" target="_blank" rel="noopener" title="Facebook">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"/></svg>
      </a>` : ""}
      ${m.ig ? `<a href="${escapeHtml(m.ig)}" target="_blank" rel="noopener" title="Instagram">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>
      </a>` : ""}
    </div>
  `;

  return `
    <div class="hero-member-card">
      <img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}"
        onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22220%22 height=%22400%22><rect width=%22220%22 height=%22400%22 fill=%22%234A90E2%22/><text x=%22110%22 y=%22200%22 font-size=%2260%22 fill=%22white%22 text-anchor=%22middle%22 font-family=%22Arial%22>?</text></svg>'">
      <div class="hero-member-info">
        <h3>${escapeHtml(m.name)}</h3>
        <p>${escapeHtml(m.role)}</p>
        ${socials}
      </div>
    </div>
  `;
}

function renderTeamMember(m) {
  const socials = `
    <div class="team-socials">
      ${m.fb ? `<a href="${escapeHtml(m.fb)}" target="_blank" rel="noopener" title="Facebook">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"/></svg>
      </a>` : ""}
      ${m.ig ? `<a href="${escapeHtml(m.ig)}" target="_blank" rel="noopener" title="Instagram">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>
      </a>` : ""}
    </div>
  `;

  return `
    <div class="team-card">
      <div class="team-avatar">
        <img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}"
          onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22130%22 height=%22130%22><rect width=%22130%22 height=%22130%22 fill=%22%234A90E2%22/><text x=%2265%22 y=%2280%22 font-size=%2250%22 fill=%22white%22 text-anchor=%22middle%22 font-family=%22Arial%22>?</text></svg>'">
      </div>
      <h3>${escapeHtml(m.name)}</h3>
      <p class="team-role">${escapeHtml(m.role)}</p>
      ${socials}
    </div>
  `;
}

function renderBrandCard(b) {
  const initials = (b.name || "?").trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const logoHtml = b.logo
    ? `<img class="brand-logo" src="${escapeHtml(b.logo)}" alt="${escapeHtml(b.name)}"
         onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
       <div class="brand-logo-placeholder" style="display:none;">${initials}</div>`
    : `<div class="brand-logo-placeholder">${initials}</div>`;

  return `
    <div class="brand-card">
      ${logoHtml}
      <h4>${escapeHtml(b.name || "")}</h4>
      ${b.tag ? `<p>${escapeHtml(b.tag)}</p>` : ""}
    </div>
  `;
}

// =============================================================
//  DELETE
// =============================================================
async function deleteItem(type, id) {
  if (!confirm(`Delete this ${type === "team" ? "member" : "brand"}?`)) return;
  try {
    await deleteDoc(doc(db, type, id));
    toast("Deleted ✅");
  } catch (err) {
    console.error(err);
    toast("Delete failed.", true);
  }
}

// =============================================================
//  HELPERS
// =============================================================
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Smooth scroll — SAFE version (skips bare "#" links like Admin button)
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");

    // Skip bare "#" (e.g. Admin button) and empty hrefs
    if (!href || href === "#" || href.length < 2) return;

    // Only handle simple "#id" anchors
    if (!/^#[A-Za-z0-9_-]+$/.test(href)) return;

    const target = document.getElementById(href.slice(1));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  });
});

// =============================================================
//  INIT
// =============================================================
watchTeam();
watchBrands();