// =============================================================
//  FIREBASE SDK IMPORTS (v10 modular)
// =============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, getDocs, deleteDoc,
  doc, serverTimestamp, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// =============================================================
//  FIREBASE CONFIG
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
//  DOM REFERENCES
// =============================================================
const siteView    = document.getElementById("siteView");
const loginView   = document.getElementById("loginView");
const adminView   = document.getElementById("adminView");
const openAdmin   = document.getElementById("openAdmin");
const backToSite  = document.getElementById("backToSite");
const loginForm   = document.getElementById("loginForm");
const logoutBtn   = document.getElementById("logoutBtn");
const adminEmailEl = document.getElementById("adminEmail");
const brandForm   = document.getElementById("brandForm");
const brandList   = document.getElementById("brandList");
const brandsGrid  = document.getElementById("brandsGrid");
const toastEl     = document.getElementById("toast");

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
//  VIEW SWITCHING
// =============================================================
function showView(view) {
  siteView.classList.add("hidden");
  loginView.classList.add("hidden");
  adminView.classList.add("hidden");
  view.classList.remove("hidden");
  window.scrollTo(0, 0);
}

openAdmin.addEventListener("click", (e) => {
  e.preventDefault();
  // If already logged in → dashboard, else → login
  if (auth.currentUser) {
    showView(adminView);
  } else {
    showView(loginView);
  }
});

backToSite.addEventListener("click", () => showView(siteView));

// =============================================================
//  AUTH — only verified emails can login
// =============================================================
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email    = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);

    // 🔒 Require email to be verified
    if (!cred.user.emailVerified) {
      await signOut(auth);
      toast("Please verify your email first. Check your inbox!", true);
      return;
    }

    toast("Welcome back! 👋");
    loginForm.reset();
  } catch (err) {
    console.error(err);
    let msg = "Login failed.";
    if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") {
      msg = "Wrong email or password.";
    } else if (err.code === "auth/user-not-found") {
      msg = "No account with this email.";
    } else if (err.code === "auth/too-many-requests") {
      msg = "Too many attempts. Try again later.";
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

// Watch auth state → route automatically
onAuthStateChanged(auth, (user) => {
  if (user && user.emailVerified) {
    adminEmailEl.textContent = user.email;
    adminEmailEl.style.display = "inline";
    // Only switch to admin view if user was on login page
    if (!loginView.classList.contains("hidden")) {
      showView(adminView);
    }
    loadAdminBrands();
  } else {
    adminEmailEl.textContent = "";
    adminEmailEl.style.display = "none";
    if (!adminView.classList.contains("hidden")) {
      showView(loginView);
    }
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
      name,
      tag,
      logo,
      createdAt: serverTimestamp()
    });
    toast("Brand added ✅");
    brandForm.reset();
    loadAdminBrands();
    loadSiteBrands();
  } catch (err) {
    console.error(err);
    toast("Failed to add brand.", true);
  }
});

// =============================================================
//  LOAD BRANDS — ADMIN LIST
// =============================================================
async function loadAdminBrands() {
  brandList.innerHTML = `<div class="empty-state">Loading...</div>`;
  try {
    const q = query(collection(db, "brands"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);

    if (snap.empty) {
      brandList.innerHTML = `<div class="empty-state">No brands yet. Add your first one!</div>`;
      return;
    }

    brandList.innerHTML = snap.docs.map(d => {
      const b = d.data();
      return `
        <div class="item-row">
          <div class="item-info">
            <h4>${escapeHtml(b.name || "")}</h4>
            <p>${escapeHtml(b.tag || "—")}</p>
          </div>
          <button class="btn-delete" data-id="${d.id}">Delete</button>
        </div>
      `;
    }).join("");

    brandList.querySelectorAll(".btn-delete").forEach(btn => {
      btn.onclick = () => deleteBrand(btn.dataset.id);
    });
  } catch (err) {
    console.error(err);
    brandList.innerHTML = `<div class="empty-state">Error loading brands.</div>`;
  }
}

// =============================================================
//  DELETE BRAND
// =============================================================
async function deleteBrand(id) {
  if (!confirm("Delete this brand?")) return;
  try {
    await deleteDoc(doc(db, "brands", id));
    toast("Deleted ✅");
    loadAdminBrands();
    loadSiteBrands();
  } catch (err) {
    console.error(err);
    toast("Delete failed.", true);
  }
}

// =============================================================
//  LOAD BRANDS — PUBLIC SITE
// =============================================================
async function loadSiteBrands() {
  try {
    const q = query(collection(db, "brands"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);

    if (snap.empty) {
      brandsGrid.innerHTML = `<div class="empty-state">No brands yet — coming soon!</div>`;
      return;
    }

    brandsGrid.innerHTML = snap.docs.map(d => {
      const b = d.data();
      const initials = (b.name || "?").trim().split(/\s+/).map(w => w[0]).join("").slice(0,2).toUpperCase();
      const logoHtml = b.logo
        ? `<img class="brand-logo" src="${escapeHtml(b.logo)}" alt="${escapeHtml(b.name)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
           <div class="brand-logo-placeholder" style="display:none;">${initials}</div>`
        : `<div class="brand-logo-placeholder">${initials}</div>`;
      return `
        <div class="brand-card">
          ${logoHtml}
          <h4>${escapeHtml(b.name || "")}</h4>
          ${b.tag ? `<p>${escapeHtml(b.tag)}</p>` : ""}
        </div>
      `;
    }).join("");
  } catch (err) {
    console.error(err);
    brandsGrid.innerHTML = `<div class="empty-state">Could not load brands.</div>`;
  }
}

// =============================================================
//  HELPERS
// =============================================================
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Smooth scroll for nav links
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener("click", e => {
    const target = document.querySelector(a.getAttribute("href"));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  });
});

// =============================================================
//  INIT
// =============================================================
loadSiteBrands();