const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
const langSelect = document.getElementById("langSelect");

const voiceStateBadge = document.getElementById("voiceStateBadge");
const micReportBtn = document.getElementById("micReportBtn");
const micReportLabel = document.getElementById("micReportLabel");
const reportTranscript = document.getElementById("reportTranscript");
const analyzeBtn = document.getElementById("analyzeBtn");
const clearNoiseBtn = document.getElementById("clearNoiseBtn");

const draftCard = document.getElementById("draftCard");
const spokenReplyBox = document.getElementById("spokenReplyBox");
const draftCategory = document.getElementById("draftCategory");
const draftSeverity = document.getElementById("draftSeverity");
const draftArea = document.getElementById("draftArea");
const draftSummary = document.getElementById("draftSummary");
const submitTicketBtn = document.getElementById("submitTicketBtn");
const reRecordBtn = document.getElementById("reRecordBtn");
const createdBanner = document.getElementById("createdBanner");

const feedList = document.getElementById("feedList");
const refreshFeedBtn = document.getElementById("refreshFeedBtn");

const micStatusBtn = document.getElementById("micStatusBtn");
const statusQueryInput = document.getElementById("statusQueryInput");
const checkStatusBtn = document.getElementById("checkStatusBtn");
const statusResultCard = document.getElementById("statusResultCard");

function setVoiceState(mode, text) {
  voiceStateBadge.className = `status-pill ${mode}`;
  voiceStateBadge.textContent = text;
}

function speakBack(message) {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(message);
    utter.lang = langSelect.value;
    window.speechSynthesis.speak(utter);
  }
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("active"));
    tabPanels.forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "verifyTab") {
      loadComplaints();
    }
  });
});

function isNoisyOrUnclear(text) {
  const clean = (text || "").trim().toLowerCase();
  return !clean || clean.length < 4 || /(shhh|noise|unclear|mumble|xxxx)/.test(clean);
}

async function analyzeTranscript() {
  const text = reportTranscript.value.trim();
  if (isNoisyOrUnclear(text)) {
    setVoiceState("warn", "Unclear / Noisy Audio");
    const fallbackMsg =
      "Aas-paas ka shor zyada hai ya baat saaf nahi aayi. Kripya thoda shant jagah se dobara bolein ya sample phrase chunein.";
    spokenReplyBox.textContent = fallbackMsg;
    draftCard.classList.remove("hidden");
    speakBack(fallbackMsg);
    return;
  }

  setVoiceState("idle", "Analyzing Speech...");
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript: text, language: langSelect.value })
  });
  const parsed = await res.json();

  draftCategory.value = parsed.category;
  draftSeverity.value = parsed.severity;
  draftArea.value = parsed.area;
  draftSummary.value = parsed.summary;

  const confirmPrompt = `Maine samjha: ${parsed.area} mein ${parsed.category} ki samasya hai. Kya main ise darj kar doon?`;
  spokenReplyBox.textContent = confirmPrompt;
  draftCard.classList.remove("hidden");
  setVoiceState("idle", "Ready for Confirmation");
  speakBack(confirmPrompt);
}

analyzeBtn.addEventListener("click", analyzeTranscript);

clearNoiseBtn.addEventListener("click", () => {
  reportTranscript.value = "shhh loud traffic noise background unclear";
  analyzeTranscript();
});

reRecordBtn.addEventListener("click", () => {
  draftCard.classList.add("hidden");
  reportTranscript.focus();
  setVoiceState("idle", "Idle — Ready to Listen");
});

document.querySelectorAll("[data-sample]").forEach((chip) => {
  chip.addEventListener("click", () => {
    reportTranscript.value = chip.dataset.sample;
    analyzeTranscript();
  });
});

submitTicketBtn.addEventListener("click", async () => {
  const payload = {
    transcript: reportTranscript.value.trim(),
    category: draftCategory.value,
    severity: draftSeverity.value,
    area: draftArea.value.trim(),
    summary: draftSummary.value.trim(),
    language: langSelect.value
  };

  const res = await fetch("/api/complaints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (data.ticket) {
    const msg = `Ticket ${data.ticket.id} (${data.ticket.category} — ${data.ticket.area}) darj ho gayi hai.`;
    createdBanner.textContent = msg;
    createdBanner.classList.remove("hidden");
    draftCard.classList.add("hidden");
    speakBack(msg);
    loadComplaints();
  }
});

micReportBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    setVoiceState("warn", "Browser Mic Unavailable — Use Sample");
    reportTranscript.value = "Ward 4 mein do din se kachra nahi utha hai, chowk ke paas";
    analyzeTranscript();
    return;
  }

  const rec = new SpeechRecognition();
  rec.lang = langSelect.value;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  setVoiceState("listening", "Listening... Speak Now");
  micReportLabel.textContent = "Listening...";

  rec.onresult = (event) => {
    const spoken = event.results[0][0].transcript;
    reportTranscript.value = spoken;
    micReportLabel.textContent = "Tap to Speak Issue";
    analyzeTranscript();
  };

  rec.onerror = () => {
    micReportLabel.textContent = "Tap to Speak Issue";
    setVoiceState("warn", "Mic Blocked or Quiet — Fallback Active");
    reportTranscript.value = "shhh loud traffic noise background unclear";
    analyzeTranscript();
  };

  rec.onend = () => {
    micReportLabel.textContent = "Tap to Speak Issue";
  };

  rec.start();
});

async function loadComplaints() {
  const res = await fetch("/api/complaints");
  const data = await res.json();
  renderFeed(data.complaints || []);
}

function renderFeed(items) {
  feedList.innerHTML = "";
  items.forEach((item) => {
    const div = document.createElement("div");
    div.className = "ticket-item";
    div.innerHTML = `
      <div class="ticket-top">
        <span>${item.id} · ${item.category}</span>
        <span>${item.status}</span>
      </div>
      <div class="ticket-meta">${item.area} · Severity: ${item.severity} · Updated: ${item.updatedAt}</div>
      <p>${item.summary}</p>
      <div class="ticket-meta">
        Neighbors confirmed: <strong>${item.confirmations}</strong> · Still-broken / disputes: <strong>${item.disputes}</strong>
      </div>
      <div class="btn-row">
        <button class="btn small secondary" data-action="confirm" data-id="${item.id}">Confirm Issue</button>
        <button class="btn small secondary" data-action="resolved" data-id="${item.id}">Mark Resolved</button>
        <button class="btn small ghost" data-action="dispute" data-id="${item.id}">Still Broken / Dispute</button>
      </div>
    `;
    feedList.appendChild(div);
  });

  feedList.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      const res = await fetch(`/api/complaints/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      const updated = await res.json();
      if (updated.ticket) {
        const msg =
          action === "dispute"
            ? `${id} par still broken / dispute darj ho gaya hai.`
            : `${id} ke liye community update save ho gaya hai.`;
        speakBack(msg);
        loadComplaints();
      }
    });
  });
}

refreshFeedBtn.addEventListener("click", loadComplaints);

async function queryStatus(text) {
  const q = (text || statusQueryInput.value || "").trim();
  if (!q) return;
  statusQueryInput.value = q;

  const res = await fetch("/api/status-query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: q })
  });
  const data = await res.json();
  const t = data.ticket;
  if (!t) return;

  const stages = ["Submitted", "Assigned to Ward", "In Progress", "Verified Resolved"];
  const isDisputed = t.status.toLowerCase().includes("disputed");

  statusResultCard.classList.remove("hidden");
  statusResultCard.innerHTML = `
    <strong>${t.id} — ${t.category} (${t.area})</strong>
    <p>Current Status: <strong>${t.status}</strong></p>
    <p class="hint">${t.summary}</p>
    <div class="timeline">
      ${stages
        .map((st, idx) => {
          const active =
            (!isDisputed && idx <= 2) ||
            (t.status === "Verified Resolved" && idx <= 3) ||
            (isDisputed && idx <= 2);
          return `<span class="step-tag ${active ? "active-step" : ""}">${st}</span>`;
        })
        .join("")}
      ${isDisputed ? `<span class="step-tag active-step">Disputed / Needs Re-check</span>` : ""}
    </div>
  `;

  speakBack(`Ticket ${t.id} ka status hai: ${t.status}.`);
}

checkStatusBtn.addEventListener("click", () => queryStatus());

document.querySelectorAll("[data-status-query]").forEach((chip) => {
  chip.addEventListener("click", () => queryStatus(chip.dataset.statusQuery));
});

micStatusBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    queryStatus("Mera streetlight wala complaint ka kya hua?");
    return;
  }
  const rec = new SpeechRecognition();
  rec.lang = langSelect.value;
  rec.onresult = (event) => {
    queryStatus(event.results[0][0].transcript);
  };
  rec.onerror = () => {
    queryStatus("Mera streetlight wala complaint ka kya hua?");
  };
  rec.start();
});

loadComplaints();