const firebaseConfig = {
  apiKey: "AIzaSyBEhtrcnJRe_s28pKf9MHD6DpnY2c-uAYo",
  authDomain: "web-pemilihan.firebaseapp.com",
  projectId: "web-pemilihan",
  storageBucket: "web-pemilihan.firebasestorage.app",
  messagingSenderId: "757386318465",
  appId: "1:757386318465:web:9e1fa1ac3c49059a9d7380",
  databaseURL:
    "https://web-pemilihan-default-rtdb.firebaseio.com/",
};

firebase.initializeApp(firebaseConfig);
let db = firebase.database();
let firebaseConnected = false;

db.ref(".info/connected").on("value", (snapshot) => {
  if (snapshot.val() === true) {
    firebaseConnected = true;
    console.log("✅ Firebase Realtime Database berhasil terhubung");
  } else {
    firebaseConnected = false;
    console.log("⚠️ Firebase Realtime Database terputus");
  }
});

db.ref("votes")
  .once("value")
  .then(() => {
    console.log("✅ Permission check: Can read /votes");
  })
  .catch((err) => {
    console.error("❌ Permission denied untuk /votes:", err.message);
    showToast("⚠️ Masalah permission Firebase - hubungi admin", "error");
  });

const CANDIDATES = [
  {
    id: 1,
    name: "Nama 01",
    title: "Kandidat No. 1",
    desc: "VISI",
    photo: "Asset/cagm/ava.jpg",
  },
  {
    id: 2,
    name: "Nama 02",
    title: "Kandidat No. 2",
    desc: "VISI",
    photo: "Asset/cagm/ava.jpg",
  },
  {
    id: 3,
    name: "Nama 03",
    title: "Kandidat No. 3",
    desc: "VISI",
    photo: "Asset/cagm/ava.jpg",
  },
];

function buildCredentials() {
  const users = {};
  users["admin"] = { password: "adminreor", role: "admin" };
  for (let i = 1; i <= 100; i++) {
    users[`crew${i}`] = { password: "crew26", role: "voter" };
  }
  for (let i = 1; i <= 100; i++) {
    users[`cacrew${i}`] = { password: "crew27", role: "voter" };
  }
  return users;
}
const CREDENTIALS = buildCredentials();

let currentUser = null;
let selectedCandidate = null;
let chartBarInst = null,
  chartPieInst = null;
let adminChartBarInst = null,
  adminChartPieInst = null;
let unsubscribeVotes = null;

function saveSession(user) {
  sessionStorage.setItem("vote_user", JSON.stringify(user));
}
function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem("vote_user"));
  } catch {
    return null;
  }
}
function clearSession() {
  sessionStorage.removeItem("vote_user");
}

function showPage(id) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

document.getElementById("login-password").addEventListener("keydown", (e) => {
  if (e.key === "Enter") doLogin();
});
document.getElementById("login-username").addEventListener("keydown", (e) => {
  if (e.key === "Enter") doLogin();
});

async function doLogin() {
  const username = document
    .getElementById("login-username")
    .value.trim()
    .toLowerCase();
  const password = document.getElementById("login-password").value;
  const errEl = document.getElementById("login-error");
  errEl.classList.remove("show");

  if (!username || !password) {
    showError("Username dan password harus diisi.");
    return;
  }

  const cred = CREDENTIALS[username];
  if (!cred || cred.password !== password) {
    showError("Username atau password salah. Silakan coba lagi.");
    document.getElementById("login-password").value = "";
    return;
  }

  if (cred.role === "admin") {
    currentUser = { username, role: "admin" };
    saveSession(currentUser);
    loadAdminPage();
    return;
  }

  try {
    if (firebaseConnected && db) {
      const snapshot = await db.ref(`votes/${username}`).get();
      if (snapshot.exists()) {
        showError("Anda sudah melakukan pemilihan sebelumnya.");
        return;
      }
    } else {
      const localVote = localStorage.getItem(`vote_${username}`);
      if (localVote) {
        showError("Anda sudah melakukan pemilihan sebelumnya.");
        return;
      }
    }
  } catch (e) {
    console.warn("Tidak bisa cek voting history:", e.message);
  }

  currentUser = { username, role: "voter" };
  saveSession(currentUser);
  loadVotePage();
}

function showError(msg) {
  const el = document.getElementById("login-error");
  el.textContent = msg;
  el.classList.add("show");
}

function doLogout() {
  console.log("🚪 Logging out...");
  if (unsubscribeVotes) {
    unsubscribeVotes();
    unsubscribeVotes = null;
    console.log("✅ Firebase listener stopped");
  }
  clearSession();
  currentUser = null;
  selectedCandidate = null;
  document.getElementById("login-username").value = "";
  document.getElementById("login-password").value = "";
  document.getElementById("login-error").classList.remove("show");
  showPage("page-login");
}

function loadVotePage() {
  showPage("page-vote");
  document.getElementById("vote-user-badge").textContent = currentUser.username;
  renderCandidates();
}

function renderCandidates() {
  const grid = document.getElementById("candidates-grid");
  grid.innerHTML = CANDIDATES.map(
    (c) => `
    <div class="candidate-card" id="card-${c.id}" onclick="selectCandidate(${
      c.id
    })">
      <div class="photo-wrapper">
        <img class="candidate-photo" src="${c.photo}" alt="${
      c.name
    }" onerror="this.src='https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
      c.name
    )}'">
        <div class="photo-ring"></div>
        <div class="card-check">✓</div>
      </div>
      <div class="candidate-name">${c.name}</div>
      <div class="candidate-title">${c.title}</div>
      <div class="candidate-desc">${c.desc}</div>
    </div>
  `
  ).join("");
}

function selectCandidate(id) {
  selectedCandidate = id;
  document
    .querySelectorAll(".candidate-card")
    .forEach((c) => c.classList.remove("selected"));
  document.getElementById(`card-${id}`).classList.add("selected");
  document.getElementById("btn-submit-vote").disabled = false;
  const cand = CANDIDATES.find((c) => c.id === id);
  document.getElementById(
    "select-hint"
  ).textContent = `Anda memilih: ${cand.name}`;
}

function showVoteModal() {
  if (!selectedCandidate) return;
  const cand = CANDIDATES.find((c) => c.id === selectedCandidate);
  document.getElementById("modal-candidate-name").textContent = cand.name;
  showModal("modal-vote");
}

async function submitVote() {
  hideModal("modal-vote");
  if (!selectedCandidate || !currentUser) return;

  const voteData = {
    username: currentUser.username,
    candidateId: selectedCandidate,
    candidateName: CANDIDATES.find((c) => c.id === selectedCandidate).name,
    timestamp: new Date().getTime(),
    timestampLocal: new Date().toISOString(),
  };

  try {
    if (!firebaseConnected || !db) {
      throw new Error("Firebase tidak tersedia");
    }

    await db.ref(`votes/${currentUser.username}`).set(voteData);
    console.log("✅ Suara berhasil disimpan ke Realtime Database");

    localStorage.setItem(
      `vote_${currentUser.username}`,
      JSON.stringify(voteData)
    );

    showToast("Pilihan Anda berhasil disimpan!", "success");
  } catch (e) {
    console.warn("Firebase error, menggunakan mode lokal:", e.message);

    try {
      localStorage.setItem(
        `vote_${currentUser.username}`,
        JSON.stringify(voteData)
      );
      showToast("Pilihan disimpan secara lokal (offline mode)", "success");
      console.log("✅ Suara disimpan ke localStorage");
    } catch (storageErr) {
      showToast("Terjadi kesalahan saat menyimpan pilihan", "error");
      console.error("Storage error:", storageErr.message);
      return;
    }
  }

  currentUser.voted = true;
  currentUser.votedFor = selectedCandidate;
  saveSession(currentUser);

  setTimeout(() => loadThankyouPageAndRefresh(), 100);
}

function loadThankyouPageAndRefresh() {
  console.log("✅ Loading Thankyou Page (After Vote Submit)...");
  currentUser.onThankyouPage = true;
  saveSession(currentUser);
  showPage("page-thankyou");
}

function loadResultPageAndRefresh() {
  console.log("✅ Loading Result Page (After Vote Submit)...");
  showPage("page-result");
  document.getElementById("result-user-badge").textContent =
    currentUser.username;
  listenVotes("result");
}

function loadResultPage() {
  console.log("✅ Loading Result Page (Session Restore)...");
  showPage("page-result");
  document.getElementById("result-user-badge").textContent =
    currentUser.username;
  listenVotes("result");
}

function listenVotes(context) {
  if (unsubscribeVotes) {
    unsubscribeVotes();
    unsubscribeVotes = null;
  }

  console.log(
    `🔍 listenVotes context="${context}", firebaseConnected=${firebaseConnected}`
  );

  if (db) {
    try {
      const votesRef = db.ref("votes");
      votesRef.on(
        "value",
        (snapshot) => {
          try {
            const data = snapshot.val() || {};
            const votes = Object.values(data);
            console.log(
              `✅ Firebase data received for ${context}: ${votes.length} votes`
            );
            updateResultUI(votes, context);
          } catch (e) {
            console.error("❌ Error updating UI from Firebase:", e.message);
          }
        },
        (error) => {
          console.error("❌ Firebase listener error:", error.message);
          console.log("⚠️ Fallback to localStorage after Firebase error");
          loadVotesFromLocal(context);
        }
      );

      unsubscribeVotes = () => {
        console.log(`🔌 Stopping Firebase listener for ${context}`);
        votesRef.off("value");
      };
      console.log(`✅ Firebase realtime listener aktif untuk: ${context}`);
    } catch (e) {
      console.error("❌ Error setting up Firebase listener:", e.message);
      loadVotesFromLocal(context);
    }
  } else {
    console.warn("⚠️ Database object not initialized. Using localStorage.");
    loadVotesFromLocal(context);
  }
}

function loadVotesFromLocal(context) {
  const votes = [];
  for (let i = 1; i <= 100; i++) {
    const crewVote = localStorage.getItem(`vote_crew${i}`);
    const cacrewVote = localStorage.getItem(`vote_cacrew${i}`);

    if (crewVote) votes.push(JSON.parse(crewVote));
    if (cacrewVote) votes.push(JSON.parse(cacrewVote));
  }

  updateResultUI(votes, context);
}

function renderWinner(counts, total) {
  const maxCount = Math.max(...Object.values(counts));
  const leadingCands = CANDIDATES.filter((c) => counts[c.id] === maxCount);

  if (total > 0) {
    if (leadingCands.length > 1) {
      document.getElementById("winner-name").textContent = leadingCands
        .map((c) => c.name)
        .join(" & ");
      document.getElementById("winner-detail").textContent = leadingCands
        .map(
          (c) =>
            `${c.name}: ${counts[c.id]} suara (${(
              (counts[c.id] / total) *
              100
            ).toFixed(1)}%)`
        )
        .join(" | ");
    } else {
      const leadCand = leadingCands[0];
      document.getElementById("winner-name").textContent = leadCand.name;
      document.getElementById("winner-detail").textContent = `${
        counts[leadCand.id]
      } suara (${((counts[leadCand.id] / total) * 100).toFixed(1)}%)`;
    }
    document.getElementById("winner-banner").style.display = "flex";
  }

  return leadingCands;
}

function updateResultUI(votes, context) {
  const counts = { 1: 0, 2: 0, 3: 0 };
  votes.forEach((v) => {
    if (counts[v.candidateId] !== undefined) counts[v.candidateId]++;
  });
  const total = votes.length;

  if (context === "result") {
    document.getElementById("stat-total").textContent = total;
    const leadingCands = renderWinner(counts, total);
    document.getElementById("stat-leading").textContent = leadingCands
      .map((c) => c.name)
      .join(" & ");
    renderBarList("bar-list", counts, total);
    renderCharts("chart-bar", "chart-pie", counts);
  } else if (context === "admin") {
    document.getElementById("admin-total").textContent = total;
    document.getElementById("admin-c1").textContent = counts[1];
    document.getElementById("admin-c2").textContent = counts[2];
    document.getElementById("admin-c3").textContent = counts[3];

    renderWinner(counts, total);
    renderVotersTable(votes);
    renderBarList("admin-bar-list", counts, total);
    renderCharts("admin-chart-bar", "admin-chart-pie", counts);
  }
}

function renderBarList(containerId, counts, total) {
  const colors = ["#4F46E5", "#059669", "#D97706"];
  const el = document.getElementById(containerId);
  el.innerHTML = CANDIDATES.map((c, i) => {
    const pct = total > 0 ? ((counts[c.id] / total) * 100).toFixed(1) : 0;
    return `
      <div class="bar-item">
        <div class="bar-info">
          <span class="name">${c.name}</span>
          <span class="pct">${counts[c.id]} suara · ${pct}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%;background:${
      colors[i]
    }"></div>
        </div>
      </div>
    `;
  }).join("");
}

function renderCharts(barId, pieId, counts) {
  const labels = CANDIDATES.map((c) => c.name);
  const data = CANDIDATES.map((c) => counts[c.id]);
  const colors = ["#4F46E5", "#059669", "#D97706"];

  const barCtx = document.getElementById(barId).getContext("2d");
  if (barId === "chart-bar" && chartBarInst) chartBarInst.destroy();
  if (barId === "admin-chart-bar" && adminChartBarInst)
    adminChartBarInst.destroy();
  const barInst = new Chart(barCtx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors,
          borderRadius: 8,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
    },
  });
  if (barId === "chart-bar") chartBarInst = barInst;
  else adminChartBarInst = barInst;

  const pieCtx = document.getElementById(pieId).getContext("2d");
  if (pieId === "chart-pie" && chartPieInst) chartPieInst.destroy();
  if (pieId === "admin-chart-pie" && adminChartPieInst)
    adminChartPieInst.destroy();
  const pieInst = new Chart(pieCtx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        { data, backgroundColor: colors, borderWidth: 2, borderColor: "#fff" },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
          labels: { padding: 16, usePointStyle: true },
        },
      },
    },
  });
  if (pieId === "chart-pie") chartPieInst = pieInst;
  else adminChartPieInst = pieInst;
}

function loadAdminPage() {
  showPage("page-admin");
  listenVotes("admin");
}

function renderVotersTable(votes) {
  const tbody = document.getElementById("voters-tbody");
  if (!votes.length) {
    tbody.innerHTML = `<tr><td colspan="3"><div class="empty-state"><div class="icon">📭</div><p>Belum ada pemilih</p></div></td></tr>`;
    return;
  }
  const sorted = [...votes].sort((a, b) => {
    const ta = a.timestampLocal || a.timestamp || "";
    const tb = b.timestampLocal || b.timestamp || "";
    const aTime = typeof ta === "number" ? ta : new Date(ta).getTime();
    const bTime = typeof tb === "number" ? tb : new Date(tb).getTime();
    return bTime - aTime;
  });
  tbody.innerHTML = sorted
    .map((v, i) => {
      let ts = "-";
      if (v.timestampLocal) {
        ts = new Date(v.timestampLocal).toLocaleString("id-ID");
      } else if (v.timestamp) {
        ts = new Date(v.timestamp).toLocaleString("id-ID");
      }
      return `
      <tr>
        <td style="color:var(--text-muted)">${i + 1}</td>
        <td><strong>${v.username}</strong></td>
        <td style="color:var(--text-muted);font-size:.8rem">${ts}</td>
      </tr>
    `;
    })
    .join("");
}

function switchTab(tabId) {
  document
    .querySelectorAll(".admin-tab-content")
    .forEach((t) => t.classList.remove("active"));
  document
    .querySelectorAll(".tab-btn")
    .forEach((t) => t.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  event.target.classList.add("active");
}

function downloadCSV() {
  if (firebaseConnected && db) {
    try {
      db.ref("votes")
        .get()
        .then((snapshot) => {
          const data = snapshot.val() || {};
          const votes = Object.values(data);
          generateCSV(votes);
        })
        .catch((err) => {
          console.warn("Error fetch votes:", err.message);
          downloadCSVFromLocal();
        });
    } catch (e) {
      downloadCSVFromLocal();
    }
  } else {
    downloadCSVFromLocal();
  }
}

function downloadCSVFromLocal() {
  const votes = [];
  for (let i = 1; i <= 100; i++) {
    const crewVote = localStorage.getItem(`vote_crew${i}`);
    const cacrewVote = localStorage.getItem(`vote_cacrew${i}`);

    if (crewVote) votes.push(JSON.parse(crewVote));
    if (cacrewVote) votes.push(JSON.parse(cacrewVote));
  }
  generateCSV(votes);
}

function generateCSV(votes) {
  const counts = { 1: 0, 2: 0, 3: 0 };
  votes.forEach((v) => {
    if (v.candidateId && counts.hasOwnProperty(v.candidateId)) {
      counts[v.candidateId]++;
    }
  });

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const rows = [["Kandidat", "Jumlah Suara", "Persentase"]];

  CANDIDATES.forEach((c) => {
    const count = counts[c.id] || 0;
    const pct = total > 0 ? ((count / total) * 100).toFixed(2) : 0;
    rows.push([c.name, count, pct + "%"]);
  });

  rows.push(["TOTAL", total, "100%"]);

  const csv = rows
    .map((r) => r.map((cell) => `"${cell}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hasil_pemilihan_${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("File CSV hasil pemilihan berhasil diunduh", "success");
}

function showModal(id) {
  document.getElementById(id).classList.add("show");
}
function hideModal(id) {
  document.getElementById(id).classList.remove("show");
}
let toastTimer;
function showToast(msg, type = "") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

window.addEventListener("load", () => {
  if (unsubscribeVotes) {
    unsubscribeVotes();
    unsubscribeVotes = null;
  }

  const session = loadSession();

  if (!session) {
    console.log("⚠️ No session found - returning to login");
    showPage("page-login");
    return;
  }

  currentUser = session;

  if (session.role === "admin") {
    console.log("✅ Loading Admin Page (Session Restore)...");
    loadAdminPage();
  } else if (session.onThankyouPage) {
    console.log("✅ Loading Thankyou Page (Session Restore)...");
    showPage("page-thankyou");
  } else if (session.voted) {
    console.log("✅ Loading Thankyou Page (Session Restore)...");
    showPage("page-thankyou");
  } else {
    console.log("✅ Loading Vote Page (Session Restore)...");
    loadVotePage();
  }
});