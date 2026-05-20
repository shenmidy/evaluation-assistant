const fs = require('fs');
const path = require('path');

let apiKey = null;
let apiBaseUrl = null;

function loadConfig() {
  if (apiKey) return;
  const keyPath = path.join(__dirname, '..', 'api-key.txt');
  try {
    apiKey = fs.readFileSync(keyPath, 'utf-8').trim();
  } catch {
    apiKey = process.env.AI_API_KEY || '';
  }
  apiBaseUrl = process.env.AI_API_BASE_URL || 'https://api.deepseek.com/v1';
}

/**
 * Call the AI chat completions API.
 * @param {object[]} messages
 * @returns {Promise<string>} AI response text
 */
async function callAI(messages) {
  loadConfig();
  if (!apiKey) {
    throw new Error('AI_API_KEY not configured');
  }

  const res = await fetch(`${apiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages,
      temperature: 0.7,
      max_tokens: 2000
    })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`AI API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

/**
 * Parse JSON from AI response, handling markdown code blocks.
 */
function parseAIJson(text) {
  // Remove markdown code block if present
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/```(?:json)?\n?/g, '').trim();
  }
  return JSON.parse(cleaned);
}

module.exports = { callAI, parseAIJson };
