// =============================================================
//  FIREBASE IMPORTS  (No Storage needed — base64 in Firestore)
// =============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore, collection, addDoc, deleteDoc, doc,
  serverTimestamp, onSnapshot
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
const $ = (id) => document.getElementById(id);

const adminOverlay  = $("adminOverlay");
const openAdmin     = $("openAdmin");
const closeAdmin    = $("closeAdmin");
const loginView     = $("loginView");
const dashboardView = $("dashboardView");
const loginForm     = $("loginForm");
const logoutBtn     = $("logoutBtn");
const adminEmailEl  = $("adminEmail");
const teamForm      = $("teamForm");
const brandForm     = $("brandForm");
const teamGrid      = $("teamGrid");
const heroTeamCards = $("heroTeamCards");
const brandsGrid    = $("brandsGrid");
const brandCount    = $("brandCount");
const memberList    = $("memberList");
const brandList     = $("brandList");
const toastEl       = $("toast");

// Upload elements
const uploadArea        = $("uploadArea");
const uploadPlaceholder = $("uploadPlaceholder");
const uploadPreview     = $("uploadPreview");
const previewImg        = $("previewImg");
const uploadRemove      = $("uploadRemove");
const photoFileInput    = $("memberPhotoFile");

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
//  MODAL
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

// Tabs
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
  const email    = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (!cred.user.emailVerified) {
      await signOut(auth);
      toast("Please verify your email first!", true);
      return;
    }
    toast("Welcome back!");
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
//  🖼️ IMAGE COMPRESSION → BASE64  (Replaces Firebase Storage)
// =============================================================
/**
 * Reads a file, resizes + compresses it via canvas,
 * returns a base64 data URL that fits within Firestore limits.
 */
function compressImageToBase64(file, maxSize = 700, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Not an image"));
      return;
    }

    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let { width, height } = img;

        // Resize preserving aspect ratio
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Start with chosen quality
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        let tries = 0;

        // If base64 is > 700 KB, compress harder
        while (dataUrl.length > 700000 && tries < 5) {
          tries++;
          const lowerQ = Math.max(0.35, quality - tries * 0.1);
          dataUrl = canvas.toDataURL("image/jpeg", lowerQ);
        }

        // Firestore hard limit is 1,048,576 chars — keep safe
        if (dataUrl.length > 950000) {
          reject(new Error("Image too large even after compression"));
          return;
        }

        resolve(dataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// =============================================================
//  PHOTO UPLOAD STATE
// =============================================================
let selectedPhotoBase64 = null;

photoFileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    toast("Only image files allowed", true);
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    toast("Image must be under 8MB", true);
    return;
  }

  try {
    const submitBtn = teamForm.querySelector('button[type="submit"]');
    const original = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Compressing...';

    const base64 = await compressImageToBase64(file);
    selectedPhotoBase64 = base64;

    previewImg.src = base64;
    uploadPreview.classList.remove("hidden");
    uploadPlaceholder.classList.add("hidden");

    const sizeKb = Math.round(base64.length / 1024);
    toast(`Photo ready (${sizeKb} KB)`);

    submitBtn.disabled = false;
    submitBtn.innerHTML = original;
  } catch (err) {
    console.error(err);
    toast("Could not process image. Try a smaller one.", true);
    selectedPhotoBase64 = null;
  }
});

uploadArea.addEventListener("click", (e) => {
  if (e.target.closest(".upload-remove")) return;
  if (!uploadPreview.classList.contains("hidden")) return;
  photoFileInput.click();
});

uploadRemove.addEventListener("click", (e) => {
  e.stopPropagation();
  selectedPhotoBase64 = null;
  photoFileInput.value = "";
  previewImg.src = "";
  uploadPreview.classList.add("hidden");
  uploadPlaceholder.classList.remove("hidden");
});

function resetPhotoUpload() {
  selectedPhotoBase64 = null;
  photoFileInput.value = "";
  previewImg.src = "";
  uploadPreview.classList.add("hidden");
  uploadPlaceholder.classList.remove("hidden");
}

// =============================================================
//  ADD TEAM MEMBER
// =============================================================
teamForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    toast("Please log in first.", true);
    return;
  }

  const name       = $("memberName").value.trim();
  const role       = $("memberRole").value.trim();
  const fb         = $("memberFb").value.trim();
  const ig         = $("memberIg").value.trim();
  const typedPhoto = $("memberPhoto").value.trim();

  if (!name || !role) {
    toast("Name and role are required.", true);
    return;
  }

  // Priority: uploaded base64 > typed filename/URL
  const photoUrl = selectedPhotoBase64 || typedPhoto;

  if (!photoUrl) {
    toast("Please upload a photo or enter a filename/URL.", true);
    return;
  }

  const submitBtn = teamForm.querySelector('button[type="submit"]');
  const original  = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

  try {
    await addDoc(collection(db, "team"), {
      name, role,
      photo: photoUrl,
      fb, ig,
      order: Date.now(),
      createdAt: serverTimestamp()
    });

    toast("Member added successfully!");
    teamForm.reset();
    resetPhotoUpload();
  } catch (err) {
    console.error(err);
    if (err.code === "invalid-argument" || String(err).includes("longer than")) {
      toast("Image too large for database. Try a smaller photo.", true);
    } else {
      toast("Failed to add member.", true);
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = original;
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

  const name = $("brandName").value.trim();
  const tag  = $("brandTag").value.trim();
  const logo = $("brandLogo").value.trim();

  if (!name) return;

  try {
    await addDoc(collection(db, "brands"), {
      name, tag, logo,
      createdAt: serverTimestamp()
    });
    toast("Brand added successfully!");
    brandForm.reset();
  } catch (err) {
    console.error(err);
    toast("Failed to add brand.", true);
  }
});

// =============================================================
//  REALTIME TEAM
// =============================================================
function watchTeam() {
  onSnapshot(collection(db, "team"), (snap) => {
    const members = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const ta = a.createdAt?.seconds ?? a.order ?? 0;
        const tb = b.createdAt?.seconds ?? b.order ?? 0;
        return ta - tb;
      });

    if (members.length === 0) {
      heroTeamCards.innerHTML = `<div class="loading" style="color:white;"><i class="fa-solid fa-users-slash"></i>No team members yet.</div>`;
      teamGrid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-users-slash"></i>No team members yet.</div>`;
      memberList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-inbox"></i>No members yet.</div>`;
      return;
    }

    heroTeamCards.innerHTML = members.map(renderHeroMember).join("");
    teamGrid.innerHTML = members.map(renderTeamMember).join("");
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
        <button class="btn-delete" data-id="${m.id}" data-type="team">
          <i class="fa-solid fa-trash"></i> Delete
        </button>
      </div>
    `).join("");

    memberList.querySelectorAll(".btn-delete").forEach(btn => {
      btn.onclick = () => deleteItem(btn.dataset.type, btn.dataset.id);
    });
  }, (err) => {
    console.error("Team listener error:", err);
    heroTeamCards.innerHTML = `<div class="loading" style="color:white;">Error loading team.</div>`;
    teamGrid.innerHTML = `<div class="empty-state">Error loading team. Check Firestore rules.</div>`;
    memberList.innerHTML = `<div class="empty-state">Error loading team.</div>`;
  });
}

// =============================================================
//  REALTIME BRANDS
// =============================================================
function watchBrands() {
  onSnapshot(collection(db, "brands"), (snap) => {
    const brands = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));

    if (brands.length === 0) {
      brandsGrid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-building"></i>No brands yet.</div>`;
      brandCount.textContent = "0";
      brandList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-inbox"></i>No brands yet.</div>`;
      return;
    }

    brandCount.textContent = brands.length;
    brandsGrid.innerHTML = brands.map(renderBrandCard).join("");
    brandList.innerHTML = brands.map(b => `
      <div class="item-row">
        <div class="item-info">
          <h4>${escapeHtml(b.name || "")}</h4>
          <p>${escapeHtml(b.tag || "—")}</p>
        </div>
        <button class="btn-delete" data-id="${b.id}" data-type="brands">
          <i class="fa-solid fa-trash"></i> Delete
        </button>
      </div>
    `).join("");

    brandList.querySelectorAll(".btn-delete").forEach(btn => {
      btn.onclick = () => deleteItem(btn.dataset.type, btn.dataset.id);
    });
  }, (err) => {
    console.error("Brands listener error:", err);
    brandsGrid.innerHTML = `<div class="empty-state">Could not load brands.</div>`;
    brandList.innerHTML = `<div class="empty-state">Error loading brands.</div>`;
  });
}

// =============================================================
//  RENDER HELPERS
// =============================================================
function renderHeroMember(m) {
  const socials = `
    <div class="hero-member-socials">
      ${m.fb ? `<a href="${escapeHtml(m.fb)}" target="_blank" rel="noopener" title="Facebook"><i class="fa-brands fa-facebook-f"></i></a>` : ""}
      ${m.ig ? `<a href="${escapeHtml(m.ig)}" target="_blank" rel="noopener" title="Instagram"><i class="fa-brands fa-instagram"></i></a>` : ""}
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
      ${m.fb ? `<a href="${escapeHtml(m.fb)}" target="_blank" rel="noopener" title="Facebook"><i class="fa-brands fa-facebook-f"></i></a>` : ""}
      ${m.ig ? `<a href="${escapeHtml(m.ig)}" target="_blank" rel="noopener" title="Instagram"><i class="fa-brands fa-instagram"></i></a>` : ""}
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
    toast("Deleted successfully!");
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

// Safe smooth scroll
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener("click", (e) => {
    const href = a.getAttribute("href");
    if (!href || href === "#" || href.length < 2) return;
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