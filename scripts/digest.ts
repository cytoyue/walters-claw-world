import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import process from 'node:process';

// ============================================================================
// Constants
// ============================================================================

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const FEED_FETCH_TIMEOUT_MS = 15_000;
const FEED_CONCURRENCY = 10;
const GEMINI_BATCH_SIZE = 10;
const MAX_CONCURRENT_GEMINI = 2;

// QUANTUM COMPUTING RSS FEEDS (Fixed & Hardcore Focused)
const RSS_FEEDS: Array<{ name: string; xmlUrl: string; htmlUrl: string }> = [
  // Top Tier Physics
  { name: "Quanta Magazine", xmlUrl: "https://api.quantamagazine.org/feed/tag/quantum-physics", htmlUrl: "https://www.quantamagazine.org" }, 
  { name: "Phys.org (Quantum)", xmlUrl: "https://phys.org/rss-feed/quantum-physics/", htmlUrl: "https://phys.org/physics-news/quantum-physics/" },
  { name: "Nature Quantum Info", xmlUrl: "https://www.nature.com/subjects/quantum-information.rss", htmlUrl: "https://www.nature.com/subjects/quantum-information" },
  { name: "ArXiv (Quant-Ph)", xmlUrl: "http://export.arxiv.org/rss/quant-ph", htmlUrl: "https://arxiv.org/list/quant-ph/recent" },
  { name: "APS Physics (Quantum)", xmlUrl: "https://physics.aps.org/feeds/bsubject/quantum-information.xml", htmlUrl: "https://physics.aps.org" },
  
  // Top Tier Tech/Engineering
  { name: "IBM Research", xmlUrl: "https://www.ibm.com/blogs/research/category/quantum-computing/feed/", htmlUrl: "https://research.ibm.com" },
  { name: "Qiskit", xmlUrl: "https://medium.com/feed/qiskit", htmlUrl: "https://medium.com/qiskit" },
  { name: "Microsoft Quantum", xmlUrl: "https://cloudblogs.microsoft.com/quantum/feed/", htmlUrl: "https://azure.microsoft.com" },
  { name: "AWS Quantum", xmlUrl: "https://aws.amazon.com/blogs/quantum-computing/feed/", htmlUrl: "https://aws.amazon.com/blogs/quantum-computing/" },
  
  // Industry (Filtered for Technical Content)
  { name: "Quantum Computing Report", xmlUrl: "https://quantumcomputingreport.com/feed/", htmlUrl: "https://quantumcomputingreport.com" },
  { name: "The Quantum Insider", xmlUrl: "https://thequantuminsider.com/feed/", htmlUrl: "https://thequantuminsider.com" }
];

// ... (Helper functions reused) ...
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error("Error: GEMINI_API_KEY environment variable is required.");
  process.exit(1);
}

function parseRSS(xml: string): any[] {
  const items: any[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>|<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const itemContent = match[1] || match[2];
    const title = /<title.*?>(.*?)<\/title>/.exec(itemContent)?.[1]?.replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1') || "No Title";
    const link = /<link.*?>(.*?)<\/link>|<link.*?href="(.*?)".*?>/.exec(itemContent);
    const url = link ? (link[1] || link[2]) : "";
    const desc = /<description.*?>(.*?)<\/description>|<summary.*?>(.*?)<\/summary>|<content.*?>(.*?)<\/content>/.exec(itemContent);
    const summary = desc ? (desc[1] || desc[2] || desc[3])?.replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').trim() : "";
    const dateMatch = /<pubDate>(.*?)<\/pubDate>|<updated>(.*?)<\/updated>/.exec(itemContent);
    const date = dateMatch ? new Date(dateMatch[1] || dateMatch[2]) : new Date();
    
    if (url) items.push({ title, url, summary, date });
  }
  return items;
}

async function fetchFeed(feed: typeof RSS_FEEDS[0]) {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), FEED_FETCH_TIMEOUT_MS);
    // User-Agent needed for some strict feeds (like Phys.org maybe)
    const res = await fetch(feed.xmlUrl, { 
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; OpenClawBot/1.0; +http://openclaw.ai)" } 
    });
    clearTimeout(id);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const items = parseRSS(text);
    return items.map(item => ({ ...item, source: feed.name }));
  } catch (e) {
    console.error(`[digest] ✗ ${feed.name}: ${e.message}`);
    return [];
  }
}

async function callGemini(prompt: string): Promise<string> {
  const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function main() {
  console.log(`[digest] === Quantum Daily Digest (Hardcore Mode) ===`);
  
  // 1. Fetch
  console.log(`[digest] Fetching ${RSS_FEEDS.length} feeds...`);
  const allArticles = (await Promise.all(RSS_FEEDS.map(fetchFeed))).flat();
  console.log(`[digest] Fetched ${allArticles.length} articles.`);
  
  // Filter 48h
  const now = new Date();
  const recent = allArticles.filter(a => (now.getTime() - a.date.getTime()) < 48 * 60 * 60 * 1000);
  console.log(`[digest] Found ${recent.length} recent articles.`);
  
  if (recent.length === 0) {
    console.log("No new articles.");
    return;
  }

  // 2. Score & Select (Gemini)
  const toScore = recent.slice(0, 40); // Increased buffer
  
  const prompt = `
    Role: PhD Quantum Physicist & Chief Technology Officer.
    
    Task: Select the Top 5 most technically significant articles from the list below.
    
    CRITERIA FOR SELECTION (HARDCORE ONLY):
    1. ✅ **Novel Physics**: New states of matter, loophole-free Bell tests, new error correction codes (e.g., surface codes, cat codes).
    2. ✅ **Hardware Metrics**: Record coherence times (T1/T2), 99.9%+ gate fidelities, scaling milestones (1000+ qubits).
    3. ✅ **Algorithms**: Exponential speedups, new VQE/QAOA optimizations, complexity class proofs.
    4. ❌ **IGNORE**: Partnerships, "Strategic Alliances", "Ecosystem Reports", "Vision Statements", "Market Forecasts", "Policy Meetings".
    
    Articles:
    ${JSON.stringify(toScore.map((a, i) => ({ id: i, title: a.title, source: a.source, summary: a.summary.slice(0, 300) })))}
    
    Output Format (Markdown, Chinese):
    # ⚛️ 量子硬核日报 — ${new Date().toISOString().split('T')[0]}
    
    ## 🔬 物理与理论突破 (Physics & Theory)
    (Select 2-3 deep physics/theory papers)
    
    ## 🛠️ 硬件与工程进展 (Hardware & Engineering)
    (Select 2-3 hardware/experimental milestones)
    
    For each item:
    ### [Title in Chinese]
    - **Source**: [Source Name]
    - **Core Innovation**: [What specifically is new? e.g. "Achieved 99.95% 2-qubit gate fidelity using tunable couplers"]
    - **Key Metrics/Method**: [Technical details: e.g. "T1=50us", "Surface Code d=3", "Bosonic encoding"]
    - **Significance**: [Why this matters for FTQC or Physics]
    
    *Style: Dense, academic, no fluff. Use professional terminology.*
  `;
  
  const report = await callGemini(prompt);
  
  const outFile = process.argv[6] || process.argv[2] || 'quantum_digest.md';
  // Check args for --output
  let outPath = 'quantum_digest.md';
  const outIdx = process.argv.indexOf('--output');
  if (outIdx > -1) outPath = process.argv[outIdx + 1];
  
  await writeFile(outPath, report);
  console.log(`[digest] Written to ${outPath}`);
}

main().catch(console.error);
