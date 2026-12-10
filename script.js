// =============================================================
//  FIREBASE SDK IMPORTS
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
//  DOM
// =============================================================
const adminOverlay   = document.getElementById("adminOverlay");
const openAdmin      = document.getElementById("openAdmin");
const closeAdmin     = document.getElementById("closeAdmin");
const loginView      = document.getElementById("loginView");
const dashboardView  = document.getElementById("dashboardView");
const loginForm      = document.getElementById("loginForm");
const logoutBtn      = document.getElementById("logoutBtn");
const adminEmailEl   = document.getElementById("adminEmail");
const brandForm      = document.getElementById("brandForm");
const brandList      = document.getElementById("brandList");
const brandsGrid     = document.getElementById("brandsGrid");
const brandCount     = document.getElementById("brandCount");
const toastEl        = document.getElementById("toast");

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

openAdmin.addEventListener("click", (e) => {
  e.preventDefault();
  openModal();
});

closeAdmin.addEventListener("click", closeModal);

// Close when clicking backdrop
adminOverlay.addEventListener("click", (e) => {
  if (e.target === adminOverlay) closeModal();
});

// Close with ESC
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !adminOverlay.classList.contains("hidden")) {
    closeModal();
  }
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
    // No manual reload — realtime listener auto-updates both lists
  } catch (err) {
    console.error(err);
    toast("Failed to add brand.", true);
  }
});

// =============================================================
//  REALTIME BRANDS  (public site + admin list)
// =============================================================
function watchBrands() {
  const q = query(collection(db, "brands"), orderBy("createdAt", "desc"));

  onSnapshot(q, (snap) => {
    // ---- Public site grid ----
    if (snap.empty) {
      brandsGrid.innerHTML = `<div class="empty-state">No brands yet — coming soon!</div>`;
      brandCount.textContent = "0";
    } else {
      brandCount.textContent = snap.size;
      brandsGrid.innerHTML = snap.docs.map(d => renderBrandCard(d.data())).join("");
    }

    // ---- Admin list ----
    if (snap.empty) {
      brandList.innerHTML = `<div class="empty-state">No brands yet. Add your first one!</div>`;
    } else {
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
    }
  }, (err) => {
    console.error(err);
    brandsGrid.innerHTML = `<div class="empty-state">Could not load brands.</div>`;
    brandList.innerHTML  = `<div class="empty-state">Error loading brands.</div>`;
  });
}

function renderBrandCard(b) {
  const initials = (b.name || "?").trim()
    .split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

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
//  DELETE BRAND
// =============================================================
async function deleteBrand(id) {
  if (!confirm("Delete this brand?")) return;
  try {
    await deleteDoc(doc(db, "brands", id));
    toast("Deleted ✅");
    // realtime listener auto-updates UI
  } catch (err) {
    console.error(err);
    toast("Delete failed.", true);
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

// Smooth scroll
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
watchBrands();