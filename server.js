const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const HAS_OPTIONAL_KEY = Boolean(process.env.OPTIONAL_AI_KEY && process.env.OPTIONAL_AI_KEY.trim());

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

let nextIdNumber = 105;

const complaints = [
  {
    id: "JN-101",
    category: "Streetlight",
    area: "Shivaji Chowk, Ward 4",
    severity: "Urgent",
    status: "In Progress",
    summary: "Streetlight poles near Shivaji Chowk have been dark for four nights.",
    originalTranscript: "Shivaji Chowk ke paas char din se streetlight band hai, raat mein andhera rehta hai.",
    language: "hi-IN",
    confirmations: 9,
    disputes: 0,
    resolutionClaimed: false,
    updatedAt: "Today, 07:40 PM"
  },
  {
    id: "JN-102",
    category: "Garbage & Waste",
    area: "Main Market Lane, Ward 2",
    severity: "High",
    status: "Marked Resolved — Needs Check",
    summary: "Overflowing waste collection point near Main Market Lane.",
    originalTranscript: "Main Market Lane madhe kachra khup jamla ahe, pan portal var resolved dakhavtay.",
    language: "mr-IN",
    confirmations: 12,
    disputes: 3,
    resolutionClaimed: true,
    updatedAt: "Today, 02:15 PM"
  },
  {
    id: "JN-103",
    category: "Drainage & Water",
    area: "Station Road Culvert, Ward 7",
    severity: "High",
    status: "Assigned to Ward",
    summary: "Clogged drainage channel causing dirty water pooling near Station Road.",
    originalTranscript: "Station Road ke paas nala jam hai aur ganda pani road par aa raha hai.",
    language: "hi-IN",
    confirmations: 6,
    disputes: 0,
    resolutionClaimed: false,
    updatedAt: "Yesterday"
  },
  {
    id: "JN-104",
    category: "Pothole & Road",
    area: " Gandhi Nagar Crossroad, Ward 5",
    severity: "Moderate",
    status: "Submitted",
    summary: "Deep pothole near Gandhi Nagar crossroad risking two-wheelers.",
    originalTranscript: "Gandhi Nagar crossroad par bada gaddha hai, bike walon ko dikkat hoti hai.",
    language: "hi-IN",
    confirmations: 4,
    disputes: 0,
    resolutionClaimed: false,
    updatedAt: "Yesterday"
  }
];

function classifyComplaint(transcript, language = "hi-IN") {
  const text = (transcript || "").toLowerCase();

  let category = "Garbage & Waste";
  if (/(streetlight|light|andhera|bulb|pole|diva|batti|lamp)/.test(text)) {
    category = "Streetlight";
  } else if (/(pothole|gaddha|khadda|road|sadak|rasta|bike|damage)/.test(text)) {
    category = "Pothole & Road";
  } else if (/(drain|nala|pani|water|waterlog|sewage|gutter|flood)/.test(text)) {
    category = "Drainage & Water";
  } else if (/(garbage|kachra|kacra|bin|trash|badboo|smell|safai|waste)/.test(text)) {
    category = "Garbage & Waste";
  }

  let area = "Local Ward Area";
  const wardMatch = text.match(/ward\s*\d+/i);
  const landmarkPatterns = [
    "shivaji chowk",
    "station road",
    "main market",
    "gandhi nagar",
    "bus stand",
    "school road",
    "hospital chowk"
  ];
  const matchedLandmark = landmarkPatterns.find((item) => text.includes(item));

  if (matchedLandmark && wardMatch) {
    area = `${toTitleCase(matchedLandmark)}, ${toTitleCase(wardMatch[0])}`;
  } else if (matchedLandmark) {
    area = toTitleCase(matchedLandmark);
  } else if (wardMatch) {
    area = toTitleCase(wardMatch[0]);
  }

  let severity = "Moderate";
  if (/(urgent|turant|bahut|bohot|khup|dangerous|khatra|flood|overflow|3 din|do din|char din|four days)/.test(text)) {
    severity = "Urgent";
  }

  const summary = buildSimpleSummary(category, area, transcript);

  return {
    category,
    area,
    severity,
    summary,
    language,
    aiMode: HAS_OPTIONAL_KEY ? "optional-key-ready" : "local-rule-engine"
  };
}

function toTitleCase(str) {
  return str.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function buildSimpleSummary(category, area, transcript) {
  const clean = (transcript || "").trim();
  if (!clean) {
    return `${category} issue reported in ${area}.`;
  }
  return `${category} issue near ${area}: "${clean.slice(0, 95)}${clean.length > 95 ? "..." : ""}"`;
}

function matchStatusQuery(queryText) {
  const q = (queryText || "").toLowerCase();
  const idMatch = q.match(/jn-\d+/i);
  if (idMatch) {
    const found = complaints.find((c) => c.id.toLowerCase() === idMatch[0].toLowerCase());
    if (found) return found;
  }

  if (/(light|streetlight|batti|andhera|shivaji)/.test(q)) {
    return complaints.find((c) => c.category === "Streetlight") || complaints[0];
  }
  if (/(kachra|garbage|kacra|market|bin|safai)/.test(q)) {
    return complaints.find((c) => c.category === "Garbage & Waste") || complaints[1];
  }
  if (/(nala|drain|pani|water|station)/.test(q)) {
    return complaints.find((c) => c.category === "Drainage & Water") || complaints[2];
  }
  if (/(gaddha|pothole|road|sadak|gandhi)/.test(q)) {
    return complaints.find((c) => c.category === "Pothole & Road") || complaints[3];
  }

  return complaints[0];
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk.toString("utf8");
      if (raw.length > 1e6) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  const fullPath = path.join(__dirname, "public", path.normalize(safePath));

  if (!fullPath.startsWith(path.join(__dirname, "public"))) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, {
      status: "ok",
      app: "Janora",
      requiresSecretKey: false,
      optionalKeyConfigured: HAS_OPTIONAL_KEY
    });
  }

  if (req.method === "GET" && url.pathname === "/api/complaints") {
    return sendJson(res, 200, { complaints });
  }

  if (req.method === "POST" && url.pathname === "/api/analyze") {
    try {
      const body = await parseBody(req);
      const parsed = classifyComplaint(body.transcript, body.language);
      return sendJson(res, 200, parsed);
    } catch (err) {
      return sendJson(res, 400, { error: "Could not analyze speech input." });
    }
  }

  if (req.method === "POST" && url.pathname === "/api/complaints") {
    try {
      const body = await parseBody(req);
      const transcript = (body.transcript || "").trim();
      if (!transcript) {
        return sendJson(res, 400, { error: "Please speak or enter an issue first." });
      }
      const parsed = classifyComplaint(transcript, body.language || "hi-IN");
      const newTicket = {
        id: `JN-${nextIdNumber++}`,
        category: body.category || parsed.category,
        area: body.area || parsed.area,
        severity: body.severity || parsed.severity,
        status: "Submitted",
        summary: body.summary || parsed.summary,
        originalTranscript: transcript,
        language: body.language || "hi-IN",
        confirmations: 1,
        disputes: 0,
        resolutionClaimed: false,
        updatedAt: "Just now"
      };
      complaints.unshift(newTicket);
      return sendJson(res, 201, { ticket: newTicket });
    } catch (err) {
      return sendJson(res, 400, { error: "Invalid request payload." });
    }
  }

  if (req.method === "POST" && /^\/api\/complaints\/[^/]+\/verify$/.test(url.pathname)) {
    try {
      const id = url.pathname.split("/")[3];
      const item = complaints.find((c) => c.id === id);
      if (!item) {
        return sendJson(res, 404, { error: "Ticket not found." });
      }
      const body = await parseBody(req);
      const action = body.action;

      if (action === "confirm") {
        item.confirmations += 1;
        item.updatedAt = "Just now";
      } else if (action === "resolved") {
        item.resolutionClaimed = true;
        item.status = "Verified Resolved";
        item.updatedAt = "Just now";
      } else if (action === "dispute") {
        item.disputes += 1;
        item.confirmations += 1;
        item.status = "Disputed — Re-check Needed";
        item.updatedAt = "Just now";
      } else {
        return sendJson(res, 400, { error: "Unknown verification action." });
      }

      return sendJson(res, 200, { ticket: item });
    } catch (err) {
      return sendJson(res, 400, { error: "Could not update verification." });
    }
  }

  if (req.method === "POST" && url.pathname === "/api/status-query") {
    try {
      const body = await parseBody(req);
      const ticket = matchStatusQuery(body.query);
      return sendJson(res, 200, { ticket });
    } catch (err) {
      return sendJson(res, 400, { error: "Could not look up ticket status." });
    }
  }

  return serveStaticFile(url.pathname, res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Janora prototype running at http://0.0.0.0:${PORT}`);
});