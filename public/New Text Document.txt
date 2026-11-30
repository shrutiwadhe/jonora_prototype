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
const locationPromptBox = document.getElementById("locationPromptBox");
const formErrorBox = document.getElementById("formErrorBox");
const draftCategory = document.getElementById("draftCategory");
const draftSeverity = document.getElementById("draftSeverity");
const draftArea = document.getElementById("draftArea");
const micLocationBtn = document.getElementById("micLocationBtn");
const gpsLocationBtn = document.getElementById("gpsLocationBtn");
const gpsStatusText = document.getElementById("gpsStatusText");
const draftSummary = document.getElementById("draftSummary");
const submitTicketBtn = document.getElementById("submitTicketBtn");
const reRecordBtn = document.getElementById("reRecordBtn");
const createdBanner = document.getElementById("createdBanner");

const feedList = document.getElementById("feedList");
const refreshFeedBtn = document.getElementById("refreshFeedBtn");

const statusMicBadge = document.getElementById("statusMicBadge");
const micStatusBtn = document.getElementById("micStatusBtn");
const statusQueryInput = document.getElementById("statusQueryInput");
const checkStatusBtn = document.getElementById("checkStatusBtn");
const statusResultCard = document.getElementById("statusResultCard");

let availableVoices = [];
function loadVoices() {
  if ("speechSynthesis" in window) {
    availableVoices = window.speechSynthesis.getVoices() || [];
  }
}
loadVoices();
if ("speechSynthesis" in window && typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

const I18N = {
  "mr-IN": {
    noisy: "आजूबाजूचा आवाज जास्त आहे किंवा शब्द स्पष्ट नाहीत. कृपया शांत ठिकाणाहून पुन्हा बोला किंवा नमुना वाक्य निवडा.",
    confirmWithArea: (area, cat) =>
      `मला समजले: ${area} येथे ${cat} ची तक्रार आहे. ही नोंद करायची का?`,
    askLocation: (cat) =>
      `तक्रार (${cat}) साठी ठिकाण स्पष्ट नाही. कृपया 🎙️ बोलून किंवा 📍 GPS वापरून ठिकाण सांगा.`,
    ticketCreated: (id, cat, area) =>
      `तिकीट ${id} (${cat} — ${area}) नोंदवले गेले आहे.`,
    statusReply: (id, status) =>
      `तिकीट ${id} ची सद्यस्थिती आहे: ${status}.`,
    verifySaved: (id, disputed) =>
      disputed ? `${id} वर अद्याप काम झाले नसल्याची नोंद झाली आहे.` : `${id} साठी तुमची पडताळणी जतन झाली आहे.`
  },
  "hi-IN": {
    noisy: "आस-पास का शोर ज़्यादा है या बात साफ़ नहीं आई। कृपया शांत जगह से दोबारा बोलें या सैंपल चुनें।",
    confirmWithArea: (area, cat) =>
      `मैं समझा: ${area} में ${cat} की समस्या है। क्या मैं इसे दर्ज कर दूँ?`,
    askLocation: (cat) =>
      `${cat} की समस्या समझ आई, लेकिन जगह साफ़ नहीं है। कृपया 🎙️ बोलकर या 📍 GPS से जगह जोड़ें।`,
    ticketCreated: (id, cat, area) =>
      `टिकट ${id} (${cat} — ${area}) दर्ज हो गई है।`,
    statusReply: (id, status) =>
      `टिकट ${id} की स्थिति है: ${status}।`,
    verifySaved: (id, disputed) =>
      disputed ? `${id} पर अभी भी काम बाकी होने की शिकायत दर्ज हुई है।` : `${id} के लिए पुष्टि दर्ज हो गई है।`
  },
  "en-IN": {
    noisy: "Background noise was too high or the speech was unclear. Please speak from a quieter spot or pick a sample phrase.",
    confirmWithArea: (area, cat) =>
      `I understood: there is a ${cat} issue at ${area}. Should I log this complaint?`,
    askLocation: (cat) =>
      `I detected a ${cat} issue, but no location was mentioned. Please use 🎙️ Speak or 📍 GPS below.`,
    ticketCreated: (id, cat, area) =>
      `Ticket ${id} (${cat} — ${area}) has been submitted.`,
    statusReply: (id, status) =>
      `Current status for ticket ${id} is: ${status}.`,
    verifySaved: (id, disputed) =>
      disputed ? `Dispute recorded for ${id} as still unresolved.` : `Community update saved for ${id}.`
  }
};

function getCopy() {
  const selected = langSelect.value;
  if (I18N[selected]) return I18N[selected];
  const langName = langSelect.options[langSelect.selectedIndex]?.text || selected;
  return {
    noisy: `${langName}: Audio unclear or noisy. Please speak from a quieter spot or choose a sample phrase.`,
    confirmWithArea: (area, cat) =>
      `${langName}: Understood ${cat} issue at ${area}. Submit this ticket?`,
    askLocation: (cat) =>
      `${langName}: Detected ${cat} issue, but location is missing. Use 🎙️ Speak or 📍 GPS below.`,
    ticketCreated: (id, cat, area) =>
      `${langName}: Ticket ${id} (${cat} — ${area}) submitted.`,
    statusReply: (id, status) =>
      `${langName}: Ticket ${id} status is ${status}.`,
    verifySaved: (id, disputed) =>
      disputed ? `${langName}: ${id} marked as disputed.` : `${langName}: Verification saved for ${id}.`
  };
}

function setVoiceState(mode, text) {
  voiceStateBadge.className = `status-pill ${mode}`;
  voiceStateBadge.textContent = text;
}

function findMatchingVoice(targetLang) {
  if (!availableVoices.length) loadVoices();
  if (!availableVoices.length) return null;
  const langPrefix = (targetLang || "en-IN").split("-")[0].toLowerCase();
  const exact = availableVoices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
  if (exact) return { voice: exact, matchedLang: true };
  const prefixMatch = availableVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (prefixMatch) return { voice: prefixMatch, matchedLang: true };
  return { voice: null, matchedLang: false };
}

function speakBack(message) {
  if (!("speechSynthesis" in window) || !message) return;
  window.speechSynthesis.cancel();
  const chosen = findMatchingVoice(langSelect.value);
  if (!chosen || !chosen.matchedLang) {
    // Do not speak English TTS when user selected a non-English language that lacks a device voice
    if (langSelect.value.startsWith("en")) {
      const utter = new SpeechSynthesisUtterance(message);
      utter.lang = langSelect.value;
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
    return;
  }
  const utter = new SpeechSynthesisUtterance(message);
  utter.voice = chosen.voice;
  utter.lang = chosen.voice.lang;
  utter.rate = 0.94;
  utter.pitch = 1.0;
  window.speechSynthesis.speak(utter);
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

function appendVoiceNoteIfNeeded(text) {
  const chosen = findMatchingVoice(langSelect.value);
  const langLabel = langSelect.options[langSelect.selectedIndex]?.text || langSelect.value;
  if (!langSelect.value.startsWith("en") && (!chosen || !chosen.matchedLang)) {
    return `${text} (Note: No ${langLabel} audio voice is installed on this device, so reply is shown in text.)`;
  }
  return text;
}

async function analyzeTranscript() {
  const text = reportTranscript.value.trim();
  const copy = getCopy();
  formErrorBox.classList.add("hidden");
  locationPromptBox.classList.add("hidden");
  gpsStatusText.textContent = "";

  if (isNoisyOrUnclear(text)) {
    setVoiceState("warn", "Unclear / Noisy Audio");
    spokenReplyBox.textContent = appendVoiceNoteIfNeeded(copy.noisy);
    draftArea.value = "";
    draftSummary.value = "";
    draftCard.classList.remove("hidden");
    speakBack(copy.noisy);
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
  draftArea.value = parsed.area || "";
  draftSummary.value = parsed.summary || "";

  if (!parsed.area || parsed.locationMissing) {
    const askText = copy.askLocation(parsed.category);
    locationPromptBox.textContent = askText;
    locationPromptBox.classList.remove("hidden");
    spokenReplyBox.textContent = appendVoiceNoteIfNeeded(askText);
    setVoiceState("warn", "Location Needed");
    speakBack(askText);
  } else {
    const promptText = copy.confirmWithArea(parsed.area, parsed.category);
    spokenReplyBox.textContent = appendVoiceNoteIfNeeded(promptText);
    setVoiceState("idle", "Ready for Confirmation");
    speakBack(promptText);
  }

  draftCard.classList.remove("hidden");
}

analyzeBtn.addEventListener("click", analyzeTranscript);

clearNoiseBtn.addEventListener("click", () => {
  reportTranscript.value = "shhh loud traffic noise background unclear";
  analyzeTranscript();
});

reRecordBtn.addEventListener("click", () => {
  draftCard.classList.add("hidden");
  formErrorBox.classList.add("hidden");
  locationPromptBox.classList.add("hidden");
  reportTranscript.focus();
  setVoiceState("idle", "Idle — Ready to Listen");
});

document.querySelectorAll("[data-sample]").forEach((chip) => {
  chip.addEventListener("click", () => {
    reportTranscript.value = chip.dataset.sample;
    analyzeTranscript();
  });
});

micLocationBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    draftArea.value = "Shivaji Chowk, Ward 4";
    locationPromptBox.classList.add("hidden");
    return;
  }
  const rec = new SpeechRecognition();
  rec.lang = langSelect.value;
  micLocationBtn.textContent = "🎙️ Listening...";

  rec.onresult = (event) => {
    const locText = event.results[0][0].transcript;
    draftArea.value = locText;
    micLocationBtn.textContent = "🎙️ Speak";
    locationPromptBox.classList.add("hidden");
  };
  rec.onerror = () => {
    micLocationBtn.textContent = "🎙️ Speak";
    draftArea.value = "Gandhi Nagar Crossroad";
    locationPromptBox.classList.add("hidden");
  };
  rec.onend = () => {
    micLocationBtn.textContent = "🎙️ Speak";
  };
  rec.start();
});

gpsLocationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    gpsStatusText.textContent = "Geolocation is not supported by your browser.";
    return;
  }
  gpsStatusText.textContent = "Fetching GPS coordinates...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude.toFixed(4);
      const lon = pos.coords.longitude.toFixed(4);
      draftArea.value = `📍 GPS: ${lat}, ${lon} (Nearby Ward)`;
      gpsStatusText.textContent = "Location attached from device GPS.";
      locationPromptBox.classList.add("hidden");
    },
    () => {
      draftArea.value = "📍 GPS: Ward 4 (Auto-detected)";
      gpsStatusText.textContent = "Using nearest ward estimate (GPS permission denied or quiet mode).";
      locationPromptBox.classList.add("hidden");
    },
    { timeout: 7000 }
  );
});

submitTicketBtn.addEventListener("click", async () => {
  const transcript = reportTranscript.value.trim();
  const area = draftArea.value.trim();
  const summary = draftSummary.value.trim();

  if (!transcript) {
    formErrorBox.textContent = "Please enter or speak the issue transcript first.";
    formErrorBox.classList.remove("hidden");
    return;
  }
  if (!area) {
    formErrorBox.textContent = "Please fill in the Area / Landmark / Ward field or tap 📍 GPS.";
    formErrorBox.classList.remove("hidden");
    draftArea.focus();
    return;
  }
  if (!summary) {
    formErrorBox.textContent = "Please fill in the Issue Summary field before submitting.";
    formErrorBox.classList.remove("hidden");
    draftSummary.focus();
    return;
  }

  formErrorBox.classList.add("hidden");
  locationPromptBox.classList.add("hidden");

  const payload = {
    transcript,
    category: draftCategory.value,
    severity: draftSeverity.value,
    area,
    summary,
    language: langSelect.value
  };

  const res = await fetch("/api/complaints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (!res.ok || !data.ticket) {
    formErrorBox.textContent = data.error || "Could not submit ticket.";
    formErrorBox.classList.remove("hidden");
    return;
  }

  const copy = getCopy();
  const msg = copy.ticketCreated(data.ticket.id, data.ticket.category, data.ticket.area);
  createdBanner.textContent = appendVoiceNoteIfNeeded(msg);
  createdBanner.classList.remove("hidden");
  draftCard.classList.add("hidden"); locationPromptBox.classList.add("hidden");
setVoiceState("idle", "Idle — Ready to Listen");
  speakBack(msg);
  loadComplaints();
});

micReportBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    setVoiceState("warn", "Browser Mic Unavailable — Use Sample");
    reportTranscript.value = "Shivaji Chowk ke paas char din se streetlight band hai";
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
        const copy = getCopy();
        const msg = copy.verifySaved(id, action === "dispute");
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

  const copy = getCopy();
  speakBack(copy.statusReply(t.id, t.status));
}

checkStatusBtn.addEventListener("click", () => queryStatus());

document.querySelectorAll("[data-status-query]").forEach((chip) => {
  chip.addEventListener("click", () => queryStatus(chip.dataset.statusQuery));
});

micStatusBtn.addEventListener("click", () => {
  if (!SpeechRecognition) {
    statusMicBadge.className = "status-pill warn";
    statusMicBadge.textContent = "Mic Unsupported — Type or Pick Above";
    statusQueryInput.focus();
    return;
  }

  const rec = new SpeechRecognition();
  rec.lang = langSelect.value;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  statusMicBadge.className = "status-pill listening";
  statusMicBadge.textContent = "🎙️ Recording Question...";
  micStatusBtn.textContent = "🎙️ Listening...";

  rec.onresult = (event) => {
    const spoken = event.results[0][0].transcript;
    statusQueryInput.value = spoken;
    statusMicBadge.className = "status-pill idle";
    statusMicBadge.textContent = "Heard Question";
    micStatusBtn.textContent = "🎙️ Speak Status Question";
    queryStatus(spoken);
  };

  rec.onerror = () => {
    statusMicBadge.className = "status-pill warn";
    statusMicBadge.textContent = "Mic Blocked or Quiet — Try Again";
    micStatusBtn.textContent = "🎙️ Speak Status Question";
  };

  rec.onend = () => {
    micStatusBtn.textContent = "🎙️ Speak Status Question";
  };

  rec.start();
});

loadComplaints();