#!/bin/bash
BOT_TOKEN="8593815175:AAENir3-aisuSZf1urRy188J5JUFGiC723U"
MSG_FILE="$1"
TARGET_ID="$2"

if [ -z "$MSG_FILE" ]; then
  echo "Usage: $0 <message_file> <target_chat_id>"
  exit 1
fi

if [ -z "$TARGET_ID" ]; then
  # Default to User DM if not specified
  TARGET_ID="462824814"
fi

python3.11 -c "
import sys
import requests
import time
import os

bot_token = sys.argv[1]
msg_file = sys.argv[2]
chat_id = sys.argv[3]

if not os.path.exists(msg_file):
    print(f'Error: File {msg_file} not found.')
    sys.exit(1)

with open(msg_file, 'r', encoding='utf-8') as f:
    text = f.read()

# Chunk logic (Telegram max 4096)
CHUNK_SIZE = 4000
chunks = [text[i:i+CHUNK_SIZE] for i in range(0, len(text), CHUNK_SIZE)]

print(f'Sending {len(chunks)} chunks to {chat_id}...')

url = f'https://api.telegram.org/bot{bot_token}/sendMessage'

for i, chunk in enumerate(chunks):
    payload = {
        'chat_id': chat_id,
        'text': chunk,
        'parse_mode': 'Markdown'
    }
    
    try:
        response = requests.post(url, json=payload, timeout=10)
        resp_json = response.json()
        
        if not resp_json.get('ok'):
            # If Markdown fails, try sending as plain text
            print(f'Chunk {i+1} failed with Markdown: {resp_json}. Retrying as plain text...')
            payload.pop('parse_mode')
            response = requests.post(url, json=payload, timeout=10)
            print(f'Retry result: {response.status_code} {response.text}')
        else:
            print(f'Chunk {i+1} sent successfully.')
            
        time.sleep(1) 
    except Exception as e:
        print(f'Error sending chunk {i+1}: {e}')
" "$BOT_TOKEN" "$MSG_FILE" "$TARGET_ID"
