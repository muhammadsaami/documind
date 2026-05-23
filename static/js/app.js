/**
 * DocuMind — Frontend App
 * Calls Python FastAPI backend at /api/analyze and /api/chat
 */

let currentMode = "comprehensive";
let currentDocContent = "";
let chatActive = false;

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  initFileInput();
  checkApiHealth();
});

async function checkApiHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    if (data.status === "ok") {
      const pill = document.getElementById("apiStatus");
      if (pill) pill.innerHTML = `<span class="live-dot"></span> API Ready`;
    }
  } catch {
    const pill = document.getElementById("apiStatus");
    if (pill) pill.innerHTML = `<span class="live-dot" style="background:var(--d-red)"></span> API Offline`;
  }
}

// ── File Handling ─────────────────────────────────────────────────────────────

function initFileInput() {
  const input = document.getElementById("fileInput");
  const zone = document.getElementById("uploadZone");

  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      currentDocContent = ev.target.result;
      const preview = currentDocContent.slice(0, 400) + (currentDocContent.length > 400 ? "..." : "");
      document.getElementById("docText").value = preview;
      document.getElementById("fileName").textContent = file.name;
      document.getElementById("fileIndicator").style.display = "flex";
      showToast(`✓ File loaded: ${file.name}`);
    };
    reader.onerror = () => showToast("⚠ Failed to read file");
    reader.readAsText(file);
  });

  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("drag-over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault(); zone.classList.remove("drag-over");
    const file = e.dataTransfer.files[0];
    if (file) { input.files = e.dataTransfer.files; input.dispatchEvent(new Event("change")); }
  });
}

function clearFile() {
  document.getElementById("fileInput").value = "";
  document.getElementById("fileIndicator").style.display = "none";
  currentDocContent = "";
}

function setMode(btn) {
  document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  currentMode = btn.dataset.mode;
}

// ── Analyze ───────────────────────────────────────────────────────────────────

async function analyzeDoc() {
  const textArea = document.getElementById("docText").value.trim();
  const content = currentDocContent || textArea;

  if (!content) {
    showToast("⚠ Please add a document or paste text first");
    return;
  }

  const btn = document.getElementById("analyzeBtn");
  btn.disabled = true;
  btn.innerHTML = `<div class="spinner"></div><span>Analyzing...</span>`;
  showLoadingState();

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, mode: currentMode }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || `Server error ${response.status}`);
    }

    const result = await response.json();
    currentDocContent = content;
    renderResult(result);
    document.getElementById("copyBtn").style.display = "block";
    activateChat();
    showToast("✓ Analysis complete");
  } catch (err) {
    showErrorState(err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="btn-text">Analyze Document</span><span class="btn-arrow">→</span>`;
  }
}

function showLoadingState() {
  document.getElementById("outputPanel").innerHTML = `
    <div class="loading-state">
      <div class="loader-bars"><span></span><span></span><span></span><span></span><span></span></div>
      <p>Analyzing your document...</p>
    </div>`;
}

function showErrorState(message) {
  document.getElementById("outputPanel").innerHTML = `
    <div class="empty-state">
      <div class="empty-icon" style="font-size:2.5rem;opacity:.5">⚠️</div>
      <p style="color:var(--d-red)">Analysis failed.<br/>
      <span style="font-size:11px;color:var(--d-hint)">${message}</span></p>
    </div>`;
}

// ── Render Result ─────────────────────────────────────────────────────────────

function renderResult(r) {
  const sentClass = {
    Positive: "",
    Negative: "sent-neg",
    Neutral: "sent-neu",
    Mixed: "sent-mix"
  }[r.sentiment] || "sent-neu";

  const scoreColor = { sentimentScore: "var(--d-green)", readabilityScore: "var(--d-blue)", complexityScore: "var(--d-amber)" };

  let html = `
    <div style="padding:0">
      <div class="r-head">
        <span class="r-doctype">${r.documentType || "Document"}</span>
        <span class="sent-badge ${sentClass}">${r.sentiment}</span>
      </div>
      <div class="r-title">${r.title}</div>
      <div class="r-summary">${r.summary}</div>

      <div class="score-row">
        <div class="score-chip">
          <div class="score-v" style="color:var(--d-green)">${r.sentimentScore}<span>%</span></div>
          <div class="score-l">Sentiment</div>
        </div>
        <div class="score-chip">
          <div class="score-v" style="color:var(--d-blue)">${r.readabilityScore}<span>%</span></div>
          <div class="score-l">Readability</div>
        </div>
        <div class="score-chip">
          <div class="score-v" style="color:var(--d-amber)">${r.complexityScore}<span>%</span></div>
          <div class="score-l">Complexity</div>
        </div>
      </div>`;

  if (r.keyInsights?.length) {
    html += `<div class="section-divider">Key Insights</div>`;
    html += r.keyInsights.map(i => `
      <div class="insight-item"><div class="idot"></div><span>${i}</span></div>`).join("");
  }

  if (r.topics?.length) {
    html += `<div class="section-divider">Topics</div>
    <div class="tags-wrap">${r.topics.map(t => `<span class="tag tag-solid">${t}</span>`).join("")}</div>`;
  }

  if (r.keyEntities?.length) {
    html += `<div class="section-divider">Entities</div>
    <div class="tags-wrap">${r.keyEntities.map(e => `<span class="tag tag-green">${e}</span>`).join("")}</div>`;
  }

  if (r.actionItems?.length) {
    html += `<div class="section-divider">Action Items</div>`;
    html += r.actionItems.map((a, i) => `
      <div class="insight-item">
        <div class="action-num">${i + 1}</div>
        <span>${a}</span>
      </div>`).join("");
  }

  html += `</div>`;
  document.getElementById("outputPanel").innerHTML = html;
}

function copyResults() {
  const text = document.getElementById("outputPanel").innerText;
  navigator.clipboard.writeText(text).then(() => showToast("✓ Copied to clipboard"));
}

// ── Chat ──────────────────────────────────────────────────────────────────────

function activateChat() {
  chatActive = true;
  const dot = document.getElementById("chatDot");
  const hint = document.getElementById("chatHint");
  if (dot) dot.classList.add("active");
  if (hint) hint.textContent = "Active — ask anything";
}

async function sendChat() {
  if (!chatActive) { showToast("⚠ Analyze a document first"); return; }

  const input = document.getElementById("chatInput");
  const question = input.value.trim();
  if (!question) return;

  input.value = "";
  const msgs = document.getElementById("chatMessages");
  msgs.innerHTML += `<div class="msg msg-user">${escHtml(question)}</div>`;

  const typingId = "typing-" + Date.now();
  msgs.innerHTML += `<div class="msg msg-ai typing" id="${typingId}"><span></span><span></span><span></span></div>`;
  msgs.scrollTop = msgs.scrollHeight;
  document.getElementById("chatSend").disabled = true;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, document_context: currentDocContent }),
    });

    if (!response.ok) throw new Error(`Server error ${response.status}`);
    const data = await response.json();

    document.getElementById(typingId)?.remove();
    msgs.innerHTML += `<div class="msg msg-ai">${escHtml(data.answer)}</div>`;
  } catch (err) {
    document.getElementById(typingId)?.remove();
    msgs.innerHTML += `<div class="msg msg-ai" style="color:var(--d-red)">Failed to get response. Check server.</div>`;
  } finally {
    document.getElementById("chatSend").disabled = false;
    msgs.scrollTop = msgs.scrollHeight;
  }
}

// ── Utils ─────────────────────────────────────────────────────────────────────

function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}
