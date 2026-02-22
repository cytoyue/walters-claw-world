---
name: quantum-daily-digest
description: Generates and distributes a "Hardcore Quantum Tech Daily Digest". Fetches RSS feeds (ArXiv, Nature, IBM, etc.), filters for deep physics/engineering breakthroughs using an LLM, and sends the report via Telegram. Use when user asks for "quantum news", "quantum digest", "daily quantum update", or via cron schedule.
---

# Quantum Daily Digest (Hardcore Edition)

This skill automates the production of a high-quality, noise-free daily report on quantum computing and physics.

## 🚀 Capabilities

1.  **Multi-Source Fetching**: Aggregates data from 10+ configured RSS feeds (Top-tier journals & research blogs).
2.  **AI Analysis**: Uses LLM (Gemini) to score articles based on "Hardcore Criteria" (Novelty, Metrics, Physics).
3.  **Delivery**: Formats as Markdown and pushes to Telegram.

## 🛠️ Usage

### Generate & Send (Default)

To run the full pipeline:

```bash
# Ensure GEMINI_API_KEY is set
export GEMINI_API_KEY="AIzaSy..." # (Managed by Agent/Env)

# Run the TypeScript processor (uses bun)
# Arguments:
#   --hours 48   : Look back 48 hours
#   --top-n 10   : Select top 10 articles
#   --lang zh    : Output in Chinese
#   --output <file> : Save path
~/.nvm/versions/node/v24.13.1/bin/npx -y bun scripts/digest.ts --hours 48 --top-n 10 --lang zh --output /tmp/quantum_digest.md

# Send via Telegram
# Arguments: <msg_file> <chat_id>
# Default Chat ID: 462824814 (Walter)
bash scripts/send_telegram.sh /tmp/quantum_digest.md 462824814
```

## ⚙️ Configuration

- **Feeds**: Defined in `scripts/digest.ts` (const `RSS_FEEDS`).
- **Prompt**: "PhD Physicist" persona defined in `scripts/digest.ts`.
- **Telegram**: Bot token is embedded in `scripts/send_telegram.sh` (ensure it's valid).

## 🧩 Dependencies

- `bun` (Runtime)
- `python3` + `requests` (for sending script)
- `GEMINI_API_KEY` (Environment Variable)

## ⚠️ Troubleshooting

- **404 Errors**: Some feeds (Phys.org/Quanta) block crawlers. Script logs these but continues.
- **Empty Output**: If no "Hardcore" news is found, the script may exit early.
- **Telegram Failure**: Check `send_telegram.sh` token validity.
