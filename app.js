
/* ==========================================
   ACADEMIXSHARE - COMPLETE FRONTEND
   ========================================== */

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://tmxnogpmzlwgmbyuodqi.supabase.co";

// Get your Publishable Key from:
// Supabase Dashboard → Project Settings → API Keys
const SUPABASE_ANON_KEY = "sb_publishable_4LTkHvzzkmmSFFrg7zKp_g_i6FcdCcp";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const BUCKET = "study-materials";

const BRANCHES = [
  "CSE", "CSE-AIML", "AIML", "CSE-DS",
  "ECE", "EEE", "MECH", "CIVIL",
  "IT", "CSBS", "Other"
];

let supabaseClient = null;
let currentUser = null;
let allMaterials = [];

const $ = id => document.getElementById(id);


// 2. CONFIGURATION CHECK

function configured() {
  return (
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("YOUR_") &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes("YOUR_")
  );
}


// 3. NOTIFICATION FUNCTIONS

function showNotice(id, message, isError = false) {
  const el = $(id);
  if (!el) return;

  el.textContent = message;
  el.classList.remove("hidden", "error");

  if (isError) el.classList.add("error");
}

function hideNotice(id) {
  const el = $(id);
  if (el) el.classList.add("hidden");
}

function toast(message) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.remove("hidden");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.add("hidden");
  }, 3500);
}


// 4. AUTHENTICATION UI

function setAuthMode(mode) {
  ["loginForm", "signupForm", "forgotForm", "resetForm"]
    .forEach(id => $(id)?.classList.add("hidden"));

  $("authTabs")?.classList.toggle(
    "hidden",
    mode === "forgot" || mode === "reset"
  );

  const formMap = {
    login: "loginForm",
    signup: "signupForm",
    forgot: "forgotForm",
    reset: "resetForm"
  };

  if (formMap[mode]) {
    $(formMap[mode])?.classList.remove("hidden");
  }

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === mode);
  });

  hideNotice("authMessage");
}


// 5. SECURITY / HTML ESCAPING

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}


// 6. FILE ICONS

function fileIcon(name = "") {
  const ext = name.split(".").pop().toLowerCase();

  return ({
    pdf: "▧",
    doc: "▤",
    docx: "▤",
    ppt: "▥",
    pptx: "▥",
    jpg: "▧",
    jpeg: "▧",
    png: "▧",
    zip: "▣",
    xls: "▦",
    xlsx: "▦"
  })[ext] || "▤";
}


// 7. DEPARTMENT FILTERS

function fillBranchChoices() {
  $("branchOptions").innerHTML =
    BRANCHES.map(branch =>
      `<option value="${branch}"></option>`
    ).join("");

  $("branchFilter").innerHTML =
    '<option value="">All departments</option>' +
    BRANCHES.map(branch =>
      `<option value="${branch}">${branch}</option>`
    ).join("");
}


// 8. STUDENT REGISTRATION

async function handleSignup(e) {
  e.preventDefault();
  hideNotice("authMessage");

  const name = $("signupName").value.trim();
  const email = $("signupEmail").value.trim();
  const password = $("signupPassword").value;

  if (!name || !email) {
    return showNotice(
      "authMessage",
      "Please enter your name and email.",
      true
    );
  }

  if (password.length < 8) {
    return showNotice(
      "authMessage",
      "Password must contain at least 8 characters.",
      true
    );
  }

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name },
      emailRedirectTo: location.origin + location.pathname
    }
  });

  if (error) {
    return showNotice("authMessage", error.message, true);
  }

  if (data.session) {
    await enterApp(data.session.user);
  } else {
    setAuthMode("login");
    showNotice(
      "authMessage",
      "Account created successfully! Please verify your email before signing in."
    );
  }
}


// 9. STUDENT LOGIN

async function handleLogin(e) {
  e.preventDefault();
  hideNotice("authMessage");

  const { data, error } =
    await supabaseClient.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });

  if (error) {
    return showNotice("authMessage", error.message, true);
  }

  await enterApp(data.user);
}


// 10. FORGOT PASSWORD

async function handleForgot(e) {
  e.preventDefault();
  hideNotice("authMessage");

  const email = $("forgotEmail").value.trim();

  const { error } =
    await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + location.pathname
    });

  if (error) {
    return showNotice("authMessage", error.message, true);
  }

  $("resetForm").dataset.email = email;

  setAuthMode("reset");

  showNotice(
    "authMessage",
    "Password recovery email sent. Check your inbox and spam folder."
  );
}


// 11. RESET PASSWORD

async function handleReset(e) {
  e.preventDefault();
  hideNotice("authMessage");

  const email =
    $("resetForm").dataset.email ||
    $("forgotEmail").value.trim();

  const token = $("resetOtp").value.trim();
  const password = $("newPassword").value;

  if (!/^\d{6}$/.test(token)) {
    return showNotice(
      "authMessage",
      "Enter the 6-digit recovery code from your email.",
      true
    );
  }

  if (password.length < 8) {
    return showNotice(
      "authMessage",
      "New password must contain at least 8 characters.",
      true
    );
  }

  const { error: verifyError } =
    await supabaseClient.auth.verifyOtp({
      email,
      token,
      type: "recovery"
    });

  if (verifyError) {
    return showNotice(
      "authMessage",
      verifyError.message,
      true
    );
  }

  const { error: updateError } =
    await supabaseClient.auth.updateUser({
      password
    });

  if (updateError) {
    return showNotice(
      "authMessage",
      updateError.message,
      true
    );
  }

  $("resetForm").reset();

  setAuthMode("login");

  showNotice(
    "authMessage",
    "Password updated successfully. You can now sign in."
  );
}


// 12. ENTER APPLICATION

async function enterApp(user) {
  currentUser = user;

  $("authView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("signOutBtn").classList.remove("hidden");

  const name =
    user.user_metadata?.full_name ||
    user.email.split("@")[0];

  $("welcomeText").textContent =
    `Welcome, ${name}. Explore resources shared by your student community.`;

  await loadMaterials();
}


// 13. SIGN OUT

async function signOut() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    return toast("Sign out failed: " + error.message);
  }

  currentUser = null;

  $("appView").classList.add("hidden");
  $("authView").classList.remove("hidden");
  $("signOutBtn").classList.add("hidden");

  setAuthMode("login");
}


// 14. LOAD STUDY MATERIALS

async function loadMaterials() {
  $("materialsGrid").innerHTML =
    '<div class="empty-state">Loading resources...</div>';

  const { data, error } = await supabaseClient
    .from("materials")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("materialsGrid").innerHTML = "";
    toast("Could not load resources: " + error.message);
    return;
  }

  allMaterials = data || [];

  $("totalCount").textContent = allMaterials.length;

  renderMaterials();
}


// 15. SEARCH AND FILTER MATERIALS

function renderMaterials() {
  const q = $("searchInput").value.trim().toLowerCase();
  const branch = $("branchFilter").value;
  const sem = $("semesterFilter").value;
  const type = $("typeFilter").value;

  const filtered = allMaterials.filter(m => {
    const hay = [
      m.title,
      m.subject,
      m.description,
      m.branch,
      m.group_name,
      m.material_type,
      m.academic_year
    ].join(" ").toLowerCase();

    return (
      (!q || hay.includes(q)) &&
      (!branch || m.branch === branch) &&
      (!sem || String(m.semester) === sem) &&
      (!type || m.material_type === type)
    );
  });

  $("resultsLabel").textContent =
    `${filtered.length} resource${filtered.length === 1 ? "" : "s"} found`;

  $("emptyState").classList.toggle(
    "hidden",
    filtered.length !== 0
  );

  $("materialsGrid").innerHTML = filtered.map(m => {
    const date = new Date(m.created_at).toLocaleDateString(
      undefined,
      {
        day: "numeric",
        month: "short",
        year: "numeric"
      }
    );

    const uploader =
      m.uploader_name || "Student contributor";

    return `
      <article class="material-card">

        <div class="material-top">
          <span class="type-pill">
            ${escapeHTML(m.material_type)}
          </span>

          <span class="file-symbol">
            ${fileIcon(m.file_name)}
          </span>
        </div>

        <h3>${escapeHTML(m.title)}</h3>

        <div class="subject">
          ${escapeHTML(m.subject)}
        </div>

        <p class="material-description">
          ${escapeHTML(
            m.description ||
            "Shared with the AcademixShare community."
          )}
        </p>

        <div class="meta-line">
          <span>${escapeHTML(m.branch)}</span>
          <span>Semester ${escapeHTML(m.semester)}</span>

          ${m.group_name
            ? `<span>${escapeHTML(m.group_name)}</span>`
            : ""}

          ${m.academic_year
            ? `<span>${escapeHTML(m.academic_year)}</span>`
            : ""}
        </div>

        <div class="material-bottom">

          <span class="uploader">
            By ${escapeHTML(uploader)} · ${date}
          </span>

          <button
            class="download-link"
            data-download="${escapeHTML(m.id)}">
            Download ↗
          </button>

        </div>

      </article>
    `;
  }).join("");

  document.querySelectorAll("[data-download]").forEach(btn => {
    btn.addEventListener("click", () => {
      downloadMaterial(btn.dataset.download);
    });
  });
}


// 16. DOWNLOAD STUDY MATERIAL

async function downloadMaterial(id) {
  const material = allMaterials.find(m => m.id === id);

  if (!material) return;

  const { data, error } = await supabaseClient
    .storage
    .from(BUCKET)
    .createSignedUrl(material.file_path, 60);

  if (error) {
    return toast(
      "Download unavailable: " + error.message
    );
  }

  const a = document.createElement("a");

  a.href = data.signedUrl;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.download = material.file_name;

  document.body.appendChild(a);
  a.click();
  a.remove();
}


// 17. UPLOAD MODAL

function openUpload() {
  $("uploadModal").classList.remove("hidden");
  $("uploadMessage").classList.add("hidden");
}

function closeUpload() {
  $("uploadModal").classList.add("hidden");
}


// 18. UPLOAD STUDY MATERIAL

async function handleUpload(e) {
  e.preventDefault();

  hideNotice("uploadMessage");

  const file = $("materialFile").files[0];

  if (!file) {
    return showNotice(
      "uploadMessage",
      "Please choose a file.",
      true
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return showNotice(
      "uploadMessage",
      "File is larger than 25 MB.",
      true
    );
  }

  if (!currentUser) {
    return showNotice(
      "uploadMessage",
      "Please sign in before uploading.",
      true
    );
  }

  const id = crypto.randomUUID();

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );

  const path = `${currentUser.id}/${id}_${safeName}`;

  const uploadBtn = $("uploadForm").querySelector(
    'button[type="submit"]'
  );

  uploadBtn.disabled = true;
  uploadBtn.textContent = "Uploading...";

  try {
    // Upload file to Supabase Storage

    const { error: storageError } =
      await supabaseClient.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: false
        });

    if (storageError) {
      throw storageError;
    }

    // Save file details in database

    const row = {
      id,
      owner_id: currentUser.id,

      title: $("materialTitle").value.trim(),

      branch: $("materialBranch").value.trim(),

      semester: Number(
        $("materialSemester").value
      ),

      group_name:
        $("materialGroup").value.trim() || null,

      subject: $("materialSubject").value.trim(),

      material_type: $("materialType").value,

      academic_year:
        $("materialYear").value.trim() || null,

      description:
        $("materialDescription").value.trim() || null,

      file_path: path,
      file_name: file.name,
      file_size: file.size,

      mime_type:
        file.type || "application/octet-stream",

      uploader_name:
        currentUser.user_metadata?.full_name ||
        currentUser.email.split("@")[0]
    };

    const { error: dbError } =
      await supabaseClient
        .from("materials")
        .insert(row);

    if (dbError) {
      await supabaseClient.storage
        .from(BUCKET)
        .remove([path]);

      throw dbError;
    }

    // Success

    $("uploadForm").reset();

    $("fileLabel").textContent =
      "Choose a file or drag it here";

    closeUpload();

    toast("Your material has been shared successfully!");

    await loadMaterials();

  } catch (error) {
    showNotice(
      "uploadMessage",
      error.message || "Upload failed.",
      true
    );

  } finally {
    uploadBtn.disabled = false;

    uploadBtn.innerHTML =
      'Upload to AcademixShare <span>→</span>';
  }
}


// 19. APPLICATION INITIALIZATION

async function init() {

  fillBranchChoices();

  // Check Supabase configuration

  if (!configured()) {
    showNotice(
      "authMessage",
      "Setup required: Add your Supabase Project URL and Publishable Key in rajeev_app.js.",
      true
    );

  } else if (!window.supabase?.createClient) {

    showNotice(
      "authMessage",
      "Supabase library not loaded. Check your HTML script imports.",
      true
    );

  } else {

    // Initialize Supabase

    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY
    );

    // Restore existing session

    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) {
      showNotice(
        "authMessage",
        error.message,
        true
      );
    } else if (data.session) {
      await enterApp(data.session.user);
    }

    // Listen for authentication changes

    supabaseClient.auth.onAuthStateChange(
      (event, session) => {

        if (
          event === "PASSWORD_RECOVERY" &&
          session
        ) {
          currentUser = session.user;
          setAuthMode("reset");
        }

      }
    );
  }


  // AUTH EVENT LISTENERS

  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
      setAuthMode(tab.dataset.mode);
    });
  });

  $("loginForm").addEventListener(
    "submit",
    handleLogin
  );

  $("signupForm").addEventListener(
    "submit",
    handleSignup
  );

  $("forgotBtn").addEventListener("click", () => {
    $("forgotEmail").value =
      $("loginEmail").value;

    setAuthMode("forgot");
  });

  $("forgotForm").addEventListener(
    "submit",
    handleForgot
  );

  $("resetForm").addEventListener(
    "submit",
    handleReset
  );

  document.querySelectorAll("[data-back]").forEach(btn => {
    btn.addEventListener("click", () => {
      setAuthMode("login");
    });
  });


  // APPLICATION EVENT LISTENERS

  $("signOutBtn").addEventListener(
    "click",
    signOut
  );

  $("openUpload").addEventListener(
    "click",
    openUpload
  );

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", closeUpload);
  });

  $("uploadForm").addEventListener(
    "submit",
    handleUpload
  );

  $("materialFile").addEventListener("change", () => {

    $("fileLabel").textContent =
      $("materialFile").files[0]?.name ||
      "Choose a file or drag it here";

  });


  // SEARCH AND FILTER LISTENERS

  ["searchInput", "branchFilter", "semesterFilter", "typeFilter"]
    .forEach(id => {

      $(id).addEventListener(
        id === "searchInput" ? "input" : "change",
        renderMaterials
      );

    });

}


// 20. START APPLICATION

document.addEventListener(
  "DOMContentLoaded",
  () => {
    init().catch(error => {
      console.error("AcademixShare initialization error:", error);

      if ($("authMessage")) {
        showNotice(
          "authMessage",
          "Application initialization failed. Check the browser console.",
          true
        );
      }
    });
  }
);
