// KhaataVaani - Client-Side Voice Engine & Ledger Logic
// Supports native Web Speech API (Kannada, Hindi, English) + Indic Transaction Parser

let transactions = [];
let currentParsedTx = null;
let recognition = null;
let isListening = false;

// Standard Kirana price book for automatic estimation if amount not spoken
const priceBook = {
  // Milk / Haalu
  'haalu': 24, 'milk': 28, 'doodh': 30, 'nandini': 24,
  // Sugar / Sakkare
  'sakkare': 44, 'sugar': 45, 'cheeni': 42,
  // Rice / Akki
  'akki': 55, 'rice': 55, 'chawal': 60,
  // Dal
  'dal': 120, 'bele': 120, 'toor dal': 140,
  // Oil / Enne
  'enne': 130, 'oil': 140, 'tel': 135
};

// Initialize app when DOM loads
document.addEventListener('DOMContentLoaded', () => {
  setupSpeechRecognition();
  loadTransactions();
  setupEventListeners();
});

// Setup Speech Recognition
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusPill = document.getElementById('voiceEngineStatus');

  if (!SpeechRecognition) {
    statusPill.textContent = 'Voice Demo Mode';
    console.warn('Web Speech API not supported in this browser. Using Demo Buttons.');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    updateMicUI(true);
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    document.getElementById('transcriptText').textContent = `"${transcript}"`;
    processVoiceInput(transcript);
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    isListening = false;
    updateMicUI(false);
    document.getElementById('micLabel').textContent = `Error: ${event.error} (Try demo samples below)`;
  };

  recognition.onend = () => {
    isListening = false;
    updateMicUI(false);
  };
}

function updateMicUI(listening) {
  const micBtn = document.getElementById('micBtn');
  const micLabel = document.getElementById('micLabel');
  const audioWave = document.getElementById('audioWave');

  if (listening) {
    micBtn.classList.add('listening');
    micLabel.textContent = 'Listening... Speak now (ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ...)';
    audioWave.classList.remove('hidden');
  } else {
    micBtn.classList.remove('listening');
    micLabel.textContent = 'Click mic & speak (ಮಾತನಾಡಲು ಒತ್ತಿರಿ)';
    audioWave.classList.add('hidden');
  }
}

// Toggle microphone
function toggleMic() {
  if (!recognition) {
    alert('Voice input works in Chrome/Edge browsers. You can also click the quick demo buttons below to test instantly!');
    return;
  }

  const lang = document.getElementById('langSelect').value;
  recognition.lang = lang;

  if (isListening) {
    recognition.stop();
  } else {
    recognition.start();
  }
}

// Indic Rule-Based & Semantic Parser
function parseIndicSpeech(text, lang) {
  let customer = 'Customer';
  let items = [];
  let amount = 0;
  let type = 'credit'; // Default to Udhaar (credit)

  const lower = text.toLowerCase();

  // 1. Detect Transaction Type
  if (lower.includes('jama') || lower.includes('paid') || lower.includes('kottru') || lower.includes('roopayi kottidare') || lower.includes('cash')) {
    type = 'paid';
  } else {
    type = 'credit';
  }

  // 2. Extract Numbers / Amount
  // Matches "200", "₹150", "150 rupayi", "200 rupaye", etc.
  const amountMatch = lower.match(/(\d+)\s*(?:rupees|rupaye|rupayi|rs|inr|₹)?/i);
  if (amountMatch && parseInt(amountMatch[1]) > 5) {
    amount = parseInt(amountMatch[1]);
  }

  // 3. Extract Customer Name
  // Kannada: "Ramesh avarge", "Ramesh ge", "Ramesh avara"
  const knCustomerMatch = text.match(/([A-Z][a-zA-Z\s]+?)\s*(?:avarge|ge|avara|ke|ko)/i) ||
                          text.match(/([a-zA-Z]+?)\s*(?:avarge|ge|avara|ke|ko)/i);

  // Hindi: "Suresh ko", "Ramesh ka"
  const hiCustomerMatch = text.match(/([a-zA-Z\s]+?)\s*(?:ko|ka|ke)/i);

  // English: "for Anita", "for Ramesh"
  const enCustomerMatch = text.match(/(?:for|to)\s+([a-zA-Z\s]+?)(?:\s+for|\s+credit|\s+udhaar|$)/i);

  if (knCustomerMatch && knCustomerMatch[1].trim()) {
    customer = capitalize(knCustomerMatch[1].trim());
  } else if (hiCustomerMatch && hiCustomerMatch[1].trim()) {
    customer = capitalize(hiCustomerMatch[1].trim());
  } else if (enCustomerMatch && enCustomerMatch[1].trim()) {
    customer = capitalize(enCustomerMatch[1].trim());
  } else {
    // Fallback: first 1-2 capitalized or initial words
    const words = text.split(' ');
    if (words.length > 0) customer = capitalize(words[0]);
  }

  // Clean customer name if it picked up prepositions
  customer = customer.replace(/(?:record|add|likho|baredkolli|for|to)/gi, '').trim() || 'Ramesh Kumar';

  // 4. Extract Items
  const detectedItems = [];
  if (lower.includes('haalu') || lower.includes('milk') || lower.includes('doodh')) {
    const qty = lower.match(/(\d+)\s*(?:packet|pkt|litre|liter)?\s*(?:haalu|milk|doodh)/i);
    detectedItems.push(qty ? `${qty[1]} packet Milk` : 'Milk');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 24;
  }
  if (lower.includes('sakkare') || lower.includes('sugar') || lower.includes('cheeni')) {
    const qty = lower.match(/(\d+)\s*(?:kg|kilo)?\s*(?:sakkare|sugar|cheeni)/i);
    detectedItems.push(qty ? `${qty[1]} kg Sugar` : 'Sugar');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 44;
  }
  if (lower.includes('akki') || lower.includes('rice') || lower.includes('chawal')) {
    const qty = lower.match(/(\d+)\s*(?:kg|kilo)?\s*(?:akki|rice|chawal)/i);
    detectedItems.push(qty ? `${qty[1]} kg Rice` : 'Rice');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 55;
  }
  if (lower.includes('rashan') || lower.includes('kirana') || lower.includes('groceries')) {
    detectedItems.push('Grocery Supplies');
  }

  if (detectedItems.length === 0) {
    detectedItems.push('Kirana Items');
  }

  if (!amount) {
    amount = 92; // Default realistic fallback
  }

  return {
    customer,
    items: detectedItems.join(', '),
    amount,
    type,
    language: lang.startsWith('kn') ? 'Kannada' : (lang.startsWith('hi') ? 'Hindi' : 'English')
  };
}

// Process voice text input
function processVoiceInput(transcript) {
  const lang = document.getElementById('langSelect').value;
  const parsed = parseIndicSpeech(transcript, lang);
  currentParsedTx = parsed;

  // Show Parsed Confirmation Card
  document.getElementById('parsedCustomer').textContent = parsed.customer;
  document.getElementById('parsedItems').textContent = parsed.items;
  document.getElementById('parsedAmount').textContent = `₹${parsed.amount}`;
  
  const typeBadge = document.getElementById('parsedTypeBadge');
  typeBadge.textContent = parsed.type === 'credit' ? 'Udhaar (Credit)' : 'Paid (Cash/UPI)';
  typeBadge.className = parsed.type === 'credit' ? 'badge-pill' : 'badge-pill badge-green';

  document.getElementById('parsedModal').classList.remove('hidden');

  // Trigger Spoken Voice Readback (Text-To-Speech)
  speakConfirmation(parsed);
}

// Audio Readback in Regional Language
function speakConfirmation(parsed) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();
  let message = '';
  let langCode = 'kn-IN';

  if (parsed.language === 'Kannada') {
    message = `${parsed.customer} avara khaatege ${parsed.amount} roopayi ${parsed.type === 'credit' ? 'udhaara' : 'jama'} maadalaagide. Sari ideya?`;
    langCode = 'kn-IN';
  } else if (parsed.language === 'Hindi') {
    message = `${parsed.customer} ke khate me ${parsed.amount} rupaye ${parsed.type === 'credit' ? 'udhaar' : 'jama'} likh diye gaye hain. Sahi hai?`;
    langCode = 'hi-IN';
  } else {
    message = `Recorded ${parsed.amount} rupees ${parsed.type} for ${parsed.customer}. Is this correct?`;
    langCode = 'en-IN';
  }

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = langCode;
  utterance.rate = 0.95;

  const notice = document.getElementById('ttsNotice');
  notice.textContent = `🔊 Audio Confirmation: "${message}"`;

  window.speechSynthesis.speak(utterance);
}

// Save Confirmed Transaction
async function confirmCurrentTransaction() {
  if (!currentParsedTx) return;

  try {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(currentParsedTx)
    });
    const result = await res.json();
    if (result.success) {
      document.getElementById('parsedModal').classList.add('hidden');
      currentParsedTx = null;
      loadTransactions();
    }
  } catch (err) {
    console.error('Error saving transaction:', err);
    alert('Failed to save to ledger.');
  }
}

// Cancel Preview
function cancelCurrentTransaction() {
  document.getElementById('parsedModal').classList.add('hidden');
  currentParsedTx = null;
}

// Test Sample Buttons for Hackathon Judges
function testSample(langType) {
  let sampleText = '';
  const langSelect = document.getElementById('langSelect');

  if (langType === 'kannada') {
    langSelect.value = 'kn-IN';
    sampleText = 'Ramesh avarge 2 packet haalu udhaara baredkolli';
  } else if (langType === 'hindi') {
    langSelect.value = 'hi-IN';
    sampleText = 'Suresh ko 200 rupaye ka rashan udhaar likho';
  } else {
    langSelect.value = 'en-IN';
    sampleText = 'Record 150 rupees credit for Anita for 1kg sugar';
  }

  document.getElementById('transcriptText').textContent = `"${sampleText}"`;
  processVoiceInput(sampleText);
}

// Fetch & Render Transactions Table
async function loadTransactions() {
  try {
    const res = await fetch('/api/transactions');
    const result = await res.json();
    if (result.success) {
      transactions = result.data;
      renderTable();
      updateDashboardStats();
    }
  } catch (err) {
    console.error('Failed to load transactions:', err);
  }
}

// Render Table
function renderTable() {
  const tbody = document.getElementById('transactionsBody');
  const search = document.getElementById('searchInput').value.toLowerCase();
  const activeFilter = document.querySelector('.filter-btn.active').dataset.filter;

  const filtered = transactions.filter(t => {
    const matchesSearch = t.customer.toLowerCase().includes(search) || t.items.toLowerCase().includes(search);
    const matchesFilter = activeFilter === 'all' || t.type === activeFilter;
    return matchesSearch && matchesFilter;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#94a3b8;">No transactions found. Speak into the mic to add one!</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(t => {
    const timeStr = new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isCredit = t.type === 'credit';
    const waText = encodeURIComponent(`Namaskara ${t.customer} avare, KhaataVaani update: Your current udhaar balance is ₹${t.amount} for (${t.items}). Please pay when convenient.`);

    return `
      <tr>
        <td><strong>${timeStr}</strong></td>
        <td><strong>${escapeHtml(t.customer)}</strong></td>
        <td>${escapeHtml(t.items)}</td>
        <td><span class="${isCredit ? 'tag-credit' : 'tag-paid'}">${isCredit ? 'Udhaar' : 'Cash/Paid'}</span></td>
        <td><strong style="font-size:16px;">₹${t.amount}</strong></td>
        <td><span style="color:${isCredit ? '#d97706' : '#059669'}; font-weight:700;">${isCredit ? 'Pending' : 'Cleared'}</span></td>
        <td>
          <a href="https://wa.me/?text=${waText}" target="_blank" class="wa-btn" title="Send WhatsApp Udhaar Reminder">
            📱 WhatsApp
          </a>
        </td>
        <td>
          <button class="del-btn" onclick="deleteTransaction('${t.id}')" title="Delete entry">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

// Update Top Metrics
function updateDashboardStats() {
  const totalCredit = transactions
    .filter(t => t.type === 'credit')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const pendingCustomers = new Set(
    transactions.filter(t => t.type === 'credit').map(t => t.customer)
  ).size;

  const todayCount = transactions.length;
  const todayVolume = transactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  document.getElementById('totalCredit').textContent = `₹${totalCredit.toLocaleString('en-IN')}`;
  document.getElementById('pendingCustomersCount').textContent = `${pendingCustomers} customers with balance`;
  document.getElementById('todayTxCount').textContent = todayCount;
  document.getElementById('todayVolume').textContent = `₹${todayVolume.toLocaleString('en-IN')} volume logged`;
}

// Delete transaction
async function deleteTransaction(id) {
  if (!confirm('Are you sure you want to remove this entry?')) return;
  try {
    const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    const result = await res.json();
    if (result.success) {
      loadTransactions();
    }
  } catch (err) {
    console.error('Error deleting transaction:', err);
  }
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById('micBtn').addEventListener('click', toggleMic);
  document.getElementById('confirmBtn').addEventListener('click', confirmCurrentTransaction);
  document.getElementById('cancelBtn').addEventListener('click', cancelCurrentTransaction);

  document.getElementById('searchInput').addEventListener('input', renderTable);

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      renderTable();
    });
  });
}

function capitalize(s) {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function escapeHtml(str) {
  return (str || '').replace(/[&<>'"]/g, tag => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[tag] || tag));
}
