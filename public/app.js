// KhaataVaani - Advanced Client-Side Voice Engine & Ledger Logic
// Supports 9 Indian Languages + Date/Time + Settle Debt + CSV Export + Auto-Mic Permission Helper

let transactions = [];
let currentParsedTx = null;
let recognition = null;
let isListening = false;

// Standard Kirana price book for automatic estimation if amount not spoken
const priceBook = {
  'haalu': 24, 'milk': 28, 'doodh': 30, 'paalu': 26, 'nandini': 24,
  'sakkare': 44, 'sugar': 45, 'cheeni': 42, 'panchadara': 44,
  'akki': 55, 'rice': 55, 'chawal': 60, 'biyyam': 56,
  'dal': 120, 'bele': 120, 'toor dal': 140, 'pappu': 125,
  'enne': 130, 'oil': 140, 'tel': 135, 'nune': 135
};

document.addEventListener('DOMContentLoaded', () => {
  checkProtocol();
  setupSpeechRecognition();
  loadTransactions();
  setupEventListeners();
});

// Check if running via file:// or http://
function checkProtocol() {
  if (window.location.protocol === 'file:') {
    const statusPill = document.getElementById('voiceEngineStatus');
    statusPill.textContent = '⚠️ Opened as local file';
    statusPill.style.background = '#fef2f2';
    statusPill.style.color = '#dc2626';

    const micLabel = document.getElementById('micLabel');
    micLabel.innerHTML = `⚠️ <span style="color:#dc2626; font-weight:700;">Chrome requires http://localhost:3000 to enable mic! Run <code>node server.js</code> and open <a href="http://localhost:3000">http://localhost:3000</a>.</span>`;
  }
}

// Setup Speech Recognition
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusPill = document.getElementById('voiceEngineStatus');

  if (!SpeechRecognition) {
    statusPill.textContent = 'Voice Demo Mode';
    console.warn('Web Speech API not supported in this browser. Using Demo Mode.');
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true; // Show interim words as you speak!
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    isListening = true;
    updateMicUI(true);
    document.getElementById('transcriptText').textContent = 'Listening... Speak now into your mic!';
  };

  recognition.onspeechstart = () => {
    document.getElementById('micLabel').textContent = 'Hearing speech... (ಮಾತು ಕೇಳಿಸುತ್ತಿದೆ...)';
  };

  recognition.onresult = (event) => {
    let interim = '';
    let final = '';

    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        final += event.results[i][0].transcript;
      } else {
        interim += event.results[i][0].transcript;
      }
    }

    const currentText = final || interim;
    document.getElementById('transcriptText').textContent = `"${currentText}"`;

    if (final) {
      processVoiceInput(final);
    }
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    isListening = false;
    updateMicUI(false);
    
    if (event.error === 'not-allowed') {
      alert('Microphone permission was denied. Please click the lock icon 🔒 next to the URL in your browser and set Microphone to "Allow", then refresh.');
      document.getElementById('micLabel').innerHTML = `<span style="color:#dc2626;">⚠️ Microphone permission blocked. Click the lock 🔒 icon in address bar to Allow.</span>`;
    } else if (event.error === 'no-speech') {
      document.getElementById('micLabel').textContent = 'No speech detected. Click mic and try speaking closer to the mic.';
    } else {
      document.getElementById('micLabel').textContent = `Error: ${event.error}. (Try quick demo buttons below)`;
    }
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

// Request permission and toggle mic
async function toggleMic() {
  // If browser supports getUserMedia, explicitly ask for permission first
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      console.warn('Microphone permission prompt result:', err);
    }
  }

  if (!recognition) {
    alert('Voice input works in Chrome/Edge browsers on http://localhost:3000. You can also click the quick demo buttons below to test instantly!');
    return;
  }

  const lang = document.getElementById('langSelect').value;
  recognition.lang = lang;

  if (isListening) {
    recognition.stop();
  } else {
    try {
      recognition.start();
    } catch (e) {
      console.warn('Recognition start issue, restarting...', e);
      recognition.stop();
      setTimeout(() => recognition.start(), 200);
    }
  }
}

// Multilingual Indic Parser (Kannada, Hindi, Telugu, Tamil, Marathi, English, etc.)
function parseIndicSpeech(text, lang) {
  let customer = 'Customer';
  let items = [];
  let amount = 0;
  let type = 'credit';

  const lower = text.toLowerCase();

  // 1. Detect Transaction Type (Credit vs Paid)
  if (lower.includes('jama') || lower.includes('paid') || lower.includes('kottru') || 
      lower.includes('cash') || lower.includes('iccharu') || lower.includes('settled')) {
    type = 'paid';
  } else {
    type = 'credit';
  }

  // 2. Extract Numbers / Amount
  const amountMatch = lower.match(/(\d+)\s*(?:rupees|rupaye|rupayi|rupayala|rs|inr|₹)?/i);
  if (amountMatch && parseInt(amountMatch[1]) > 5) {
    amount = parseInt(amountMatch[1]);
  }

  // 3. Extract Customer Name
  const knCustomerMatch = text.match(/([a-zA-Z\s]+?)\s*(?:avarge|ge|avara|ke|ko|ki)/i);
  const enCustomerMatch = text.match(/(?:for|to)\s+([a-zA-Z\s]+?)(?:\s+for|\s+credit|\s+udhaar|$)/i);

  if (knCustomerMatch && knCustomerMatch[1].trim()) {
    customer = capitalize(knCustomerMatch[1].trim());
  } else if (enCustomerMatch && enCustomerMatch[1].trim()) {
    customer = capitalize(enCustomerMatch[1].trim());
  } else {
    const words = text.split(' ');
    if (words.length > 0) customer = capitalize(words[0]);
  }

  customer = customer.replace(/(?:record|add|likho|baredkolli|rayandi|for|to)/gi, '').trim() || 'Ramesh Kumar';

  // 4. Extract Items
  const detectedItems = [];
  if (lower.includes('haalu') || lower.includes('milk') || lower.includes('doodh') || lower.includes('paalu')) {
    const qty = lower.match(/(\d+)\s*(?:packet|pkt|litre)?/i);
    detectedItems.push(qty ? `${qty[1]} packet Milk` : 'Milk');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 24;
  }
  if (lower.includes('sakkare') || lower.includes('sugar') || lower.includes('cheeni') || lower.includes('panchadara')) {
    const qty = lower.match(/(\d+)\s*(?:kg|kilo)?/i);
    detectedItems.push(qty ? `${qty[1]} kg Sugar` : 'Sugar');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 44;
  }
  if (lower.includes('akki') || lower.includes('rice') || lower.includes('chawal') || lower.includes('biyyam')) {
    const qty = lower.match(/(\d+)\s*(?:kg|kilo)?/i);
    detectedItems.push(qty ? `${qty[1]} kg Rice` : 'Rice');
    if (!amount) amount += (qty ? parseInt(qty[1]) : 1) * 55;
  }
  if (lower.includes('rashan') || lower.includes('kirana') || lower.includes('groceries') || lower.includes('samanu')) {
    detectedItems.push('Grocery Supplies');
  }

  if (detectedItems.length === 0) {
    detectedItems.push('Kirana Supplies');
  }

  if (!amount) {
    amount = 92;
  }

  return {
    customer,
    items: detectedItems.join(', '),
    amount,
    type,
    language: getLanguageName(lang)
  };
}

function getLanguageName(code) {
  if (code.startsWith('kn')) return 'Kannada';
  if (code.startsWith('hi')) return 'Hindi';
  if (code.startsWith('te')) return 'Telugu';
  if (code.startsWith('ta')) return 'Tamil';
  if (code.startsWith('ml')) return 'Malayalam';
  if (code.startsWith('mr')) return 'Marathi';
  if (code.startsWith('bn')) return 'Bengali';
  if (code.startsWith('gu')) return 'Gujarati';
  return 'English';
}

function processVoiceInput(transcript) {
  const lang = document.getElementById('langSelect').value;
  const parsed = parseIndicSpeech(transcript, lang);
  currentParsedTx = parsed;

  document.getElementById('parsedCustomer').textContent = parsed.customer;
  document.getElementById('parsedItems').textContent = parsed.items;
  document.getElementById('parsedAmount').textContent = `₹${parsed.amount}`;
  
  const typeBadge = document.getElementById('parsedTypeBadge');
  typeBadge.textContent = parsed.type === 'credit' ? 'Udhaar (Credit)' : 'Paid (Cash/UPI)';
  typeBadge.className = parsed.type === 'credit' ? 'badge-pill' : 'badge-pill badge-green';

  document.getElementById('parsedModal').classList.remove('hidden');

  speakConfirmation(parsed);
}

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
  } else if (parsed.language === 'Telugu') {
    message = `${parsed.customer} khata lo ${parsed.amount} rupayalu ${parsed.type === 'credit' ? 'udharu' : 'jama'} rayadam jarigindi. Saripoyinda?`;
    langCode = 'te-IN';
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

function cancelCurrentTransaction() {
  document.getElementById('parsedModal').classList.add('hidden');
  currentParsedTx = null;
}

function testSample(langType) {
  let sampleText = '';
  const langSelect = document.getElementById('langSelect');

  if (langType === 'kannada') {
    langSelect.value = 'kn-IN';
    sampleText = 'Ramesh avarge 2 packet haalu udhaara baredkolli';
  } else if (langType === 'hindi') {
    langSelect.value = 'hi-IN';
    sampleText = 'Suresh ko 200 rupaye ka rashan udhaar likho';
  } else if (langType === 'telugu') {
    langSelect.value = 'te-IN';
    sampleText = 'Suresh ki 150 rupayala udharu rayandi';
  } else {
    langSelect.value = 'en-IN';
    sampleText = 'Record 150 rupees credit for Anita for 1kg sugar';
  }

  document.getElementById('transcriptText').textContent = `"${sampleText}"`;
  processVoiceInput(sampleText);
}

async function loadTransactions() {
  try {
    const res = await fetch('/api/transactions');
    const result = await res.json();
    if (result.success) {
      transactions = result.data;
      renderTable();
      renderCustomerBalanceCards();
      updateDashboardStats();
    }
  } catch (err) {
    console.error('Failed to load transactions:', err);
  }
}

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
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:30px; color:#94a3b8;">No transactions found. Speak into the mic to add one!</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(t => {
    const txDate = new Date(t.timestamp);
    const dateFormatted = txDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeFormatted = txDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isCredit = t.type === 'credit';
    const waText = encodeURIComponent(`Namaskara ${t.customer} avare, KhaataVaani update: Your current udhaar balance is ₹${t.amount} on (${dateFormatted}) for (${t.items}). Please pay when convenient.`);

    return `
      <tr>
        <td>
          <div class="datetime-cell">
            <span class="datetime-date">${dateFormatted}</span>
            <span class="datetime-time">${timeFormatted}</span>
          </div>
        </td>
        <td><strong>${escapeHtml(t.customer)}</strong></td>
        <td>${escapeHtml(t.items)}</td>
        <td><span class="${isCredit ? 'tag-credit' : 'tag-paid'}">${isCredit ? 'Udhaar' : 'Cash/Paid'}</span></td>
        <td><strong style="font-size:16px;">₹${t.amount}</strong></td>
        <td><span style="color:${isCredit ? '#d97706' : '#059669'}; font-weight:700;">${isCredit ? 'Pending' : 'Cleared'}</span></td>
        <td>
          ${isCredit ? `<button class="settle-btn" onclick="settleDebt('${t.id}')">✓ Mark Paid</button>` : `<span style="color:#059669; font-size:12px; font-weight:700;">✓ Settled</span>`}
        </td>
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

function renderCustomerBalanceCards() {
  const grid = document.getElementById('customerBalancesGrid');
  const balances = {};

  transactions.forEach(t => {
    if (!balances[t.customer]) balances[t.customer] = 0;
    if (t.type === 'credit') {
      balances[t.customer] += Number(t.amount);
    } else {
      balances[t.customer] -= Number(t.amount);
    }
  });

  const activeNames = Object.keys(balances);
  document.getElementById('totalActiveCustomers').textContent = `${activeNames.length} Active Customers`;

  if (activeNames.length === 0) {
    grid.innerHTML = `<div style="color:#94a3b8; font-size:13px;">No active customer balances.</div>`;
    return;
  }

  grid.innerHTML = activeNames.map(name => {
    const net = balances[name];
    const isPending = net > 0;
    return `
      <div class="customer-balance-card" style="border-left-color: ${isPending ? '#dc2626' : '#059669'}">
        <div>
          <div class="cust-name">${escapeHtml(name)}</div>
          <div style="font-size:11px; color:#64748b;">${isPending ? 'Udhaar Balance' : 'Cleared'}</div>
        </div>
        <div class="cust-amt" style="color: ${isPending ? '#dc2626' : '#059669'}">
          ${isPending ? `₹${net}` : '₹0'}
        </div>
      </div>
    `;
  }).join('');
}

async function settleDebt(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;

  if (!confirm(`Mark ${tx.customer}'s payment of ₹${tx.amount} as Paid/Cleared?`)) return;

  const settledTx = {
    customer: tx.customer,
    items: `Payment settled for ${tx.items}`,
    amount: tx.amount,
    type: 'paid',
    language: tx.language
  };

  try {
    await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settledTx)
    });
    loadTransactions();
  } catch (err) {
    console.error('Error settling debt:', err);
  }
}

function updateDashboardStats() {
  const totalCredit = transactions
    .filter(t => t.type === 'credit')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const totalCash = transactions
    .filter(t => t.type === 'paid')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const pendingCustomers = new Set(
    transactions.filter(t => t.type === 'credit').map(t => t.customer)
  ).size;

  const clearedTxCount = transactions.filter(t => t.type === 'paid').length;

  document.getElementById('totalCredit').textContent = `₹${totalCredit.toLocaleString('en-IN')}`;
  document.getElementById('pendingCustomersCount').textContent = `${pendingCustomers} customers with balance`;
  document.getElementById('totalCashCollected').textContent = `₹${totalCash.toLocaleString('en-IN')}`;
  document.getElementById('clearedTxCount').textContent = `${clearedTxCount} cleared entries`;
}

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

function exportLedgerToCsv() {
  if (transactions.length === 0) {
    alert('No transactions to export.');
    return;
  }

  const headers = ['Date', 'Time', 'Customer Name', 'Items', 'Type', 'Amount (INR)', 'Status'];
  const rows = transactions.map(t => {
    const d = new Date(t.timestamp);
    return [
      `"${d.toLocaleDateString('en-IN')}"`,
      `"${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}"`,
      `"${t.customer}"`,
      `"${t.items}"`,
      `"${t.type}"`,
      t.amount,
      `"${t.status}"`
    ];
  });

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `KhaataVaani_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function setupEventListeners() {
  document.getElementById('micBtn').addEventListener('click', toggleMic);
  document.getElementById('confirmBtn').addEventListener('click', confirmCurrentTransaction);
  document.getElementById('cancelBtn').addEventListener('click', cancelCurrentTransaction);
  document.getElementById('exportCsvBtn').addEventListener('click', exportLedgerToCsv);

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
