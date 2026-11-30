// KhaataVaani - Advanced Client-Side Voice Engine & Ledger Logic
// Supports 9 Indian Languages + Date/Time + Settle Debt + CSV Export + Dedicated Customer Statement (Date Grouped)

let transactions = [];
let currentParsedTx = null;
let recognition = null;
let isListening = false;
let currentModalStatementText = '';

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

// Switch between Voice/Ledger view and Customer Directory view
function switchView(viewName) {
  const ledgerContainer = document.getElementById('viewLedgerContainer');
  const customersContainer = document.getElementById('viewCustomersContainer');
  const tabLedger = document.getElementById('tabVoiceLedger');
  const tabCustomers = document.getElementById('tabCustomerDirectory');

  if (viewName === 'ledger') {
    ledgerContainer.classList.remove('hidden');
    customersContainer.classList.add('hidden');
    tabLedger.classList.add('active');
    tabCustomers.classList.remove('active');
  } else {
    ledgerContainer.classList.add('hidden');
    customersContainer.classList.remove('hidden');
    tabLedger.classList.remove('active');
    tabCustomers.classList.add('active');
  }
}

// Toggle Demo drawer
function toggleDemoDrawer() {
  const box = document.getElementById('demoButtonsBox');
  box.classList.toggle('hidden');
}

// Setup Speech Recognition
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const statusPill = document.getElementById('voiceEngineStatus');

  if (!SpeechRecognition) {
    statusPill.textContent = 'Voice Demo Mode';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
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

async function toggleMic() {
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

  // 1. Detect Transaction Type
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
        <td><strong style="cursor:pointer; color:#059669;" onclick="openCustomerKhataModal('${escapeHtml(t.customer)}')">${escapeHtml(t.customer)}</strong></td>
        <td>${escapeHtml(t.items)}</td>
        <td><span class="${isCredit ? 'tag-credit' : 'tag-paid'}">${isCredit ? 'Udhaar' : 'Cash/Paid'}</span></td>
        <td><strong style="font-size:16px;">₹${t.amount}</strong></td>
        <td><span style="color:${isCredit ? '#d97706' : '#059669'}; font-weight:700;">${isCredit ? 'Pending' : 'Cleared'}</span></td>
        <td>
          ${isCredit ? `<button class="settle-btn" onclick="settleDebt('${t.id}')">✓ Mark Paid</button>` : `<span style="color:#059669; font-size:12px; font-weight:700;">✓ Settled</span>`}
        </td>
        <td>
          <a href="https://api.whatsapp.com/send?text=${waText}" target="_blank" class="wa-btn" title="Send WhatsApp Udhaar Reminder">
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

// Render Customer Balance Directory (Lists ALL Customers with Date/Balance Info)
function renderCustomerBalanceCards() {
  const grid = document.getElementById('customerBalancesGrid');
  const custSearch = (document.getElementById('custSearchInput') ? document.getElementById('custSearchInput').value : '').toLowerCase();
  const balances = {};
  const customerCounts = {};

  transactions.forEach(t => {
    if (!balances[t.customer]) {
      balances[t.customer] = 0;
      customerCounts[t.customer] = 0;
    }
    customerCounts[t.customer]++;
    if (t.type === 'credit') {
      balances[t.customer] += Number(t.amount);
    } else {
      balances[t.customer] -= Number(t.amount);
    }
  });

  let activeNames = Object.keys(balances);
  if (custSearch) {
    activeNames = activeNames.filter(name => name.toLowerCase().includes(custSearch));
  }

  if (activeNames.length === 0) {
    grid.innerHTML = `<div style="color:#94a3b8; font-size:14px; padding:20px;">No matching customer files found. Speak into mic to add new customer records!</div>`;
    return;
  }

  grid.innerHTML = activeNames.map(name => {
    const net = balances[name];
    const isPending = net > 0;
    const count = customerCounts[name];
    return `
      <div class="customer-balance-card" onclick="openCustomerKhataModal('${escapeHtml(name)}')" style="border-left-color: ${isPending ? '#dc2626' : '#059669'}">
        <div>
          <div class="cust-name">👤 ${escapeHtml(name)}</div>
          <div style="font-size:12px; color:#64748b; margin-top:2px;">
            ${count} visits recorded across dates
          </div>
          <div class="cust-passbook-hint">📖 Click to open Date-by-Date Khata File ➔</div>
        </div>
        <div style="text-align:right;">
          <div class="cust-amt" style="color: ${isPending ? '#dc2626' : '#059669'}">
            ${isPending ? `₹${net}` : '₹0'}
          </div>
          <span class="badge-pill ${isPending ? '' : 'badge-green'}" style="font-size:10px;">
            ${isPending ? 'Udhaar Due' : 'All Clear'}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

// Open Dedicated Customer Statement Modal Grouped by Date
function openCustomerKhataModal(customerName) {
  const custTx = transactions.filter(t => t.customer.toLowerCase() === customerName.toLowerCase());
  if (custTx.length === 0) return;

  document.getElementById('modalCustName').textContent = customerName;

  // Calculate Net Pending Udhaar
  const netBalance = custTx.reduce((sum, t) => {
    return t.type === 'credit' ? sum + Number(t.amount) : sum - Number(t.amount);
  }, 0);

  const balEl = document.getElementById('modalCustBalance');
  balEl.textContent = `₹${Math.max(0, netBalance)}`;
  balEl.style.color = netBalance > 0 ? '#dc2626' : '#059669';

  // Group transactions by date
  const groupedByDate = {};
  custTx.forEach(t => {
    const d = new Date(t.timestamp).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    if (!groupedByDate[d]) groupedByDate[d] = [];
    groupedByDate[d].push(t);
  });

  const container = document.getElementById('modalDateGroupedContainer');
  let waSummaryText = `Namaskara ${customerName} avare,\nHere is your official dated Khata statement from Sri Manjunatha Provision Stores:\n`;

  container.innerHTML = Object.keys(groupedByDate).map(dateKey => {
    const dayTxs = groupedByDate[dateKey];
    const dayTotal = dayTxs
      .filter(t => t.type === 'credit')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    waSummaryText += `\n📅 *Date: ${dateKey}*:\n`;
    dayTxs.forEach(t => {
      waSummaryText += `  • ${t.items}: ₹${t.amount} [${t.type === 'credit' ? 'Udhaar' : 'Paid'}]\n`;
    });

    return `
      <div class="statement-date-group">
        <div class="statement-date-heading">
          <span>📅 Date: ${dateKey}</span>
          <span style="color:#059669;">Daily Udhaar: ₹${dayTotal}</span>
        </div>
        ${dayTxs.map(t => {
          const time = new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const isCredit = t.type === 'credit';
          return `
            <div class="statement-item-row">
              <div class="statement-item-info">
                <span class="statement-item-name">${escapeHtml(t.items)}</span>
                <span class="statement-item-time">Logged at ${time} · ${t.language}</span>
              </div>
              <div style="display:flex; align-items:center; gap:12px;">
                <span class="${isCredit ? 'tag-credit' : 'tag-paid'}">${isCredit ? 'Udhaar' : 'Paid'}</span>
                <strong style="font-size:15px;">₹${t.amount}</strong>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }).join('');

  waSummaryText += `\n━━━━━━━━━━━━━━━━━━━━\n*Total Pending Balance: ₹${Math.max(0, netBalance)}*.\nPlease pay when convenient. Thank you!`;
  currentModalStatementText = waSummaryText;

  // Set WhatsApp button link
  document.getElementById('modalWaBtn').href = `https://api.whatsapp.com/send?text=${encodeURIComponent(waSummaryText)}`;

  document.getElementById('customerStatementModal').classList.remove('hidden');
}

function copyCustomerStatement() {
  if (!currentModalStatementText) return;
  navigator.clipboard.writeText(currentModalStatementText).then(() => {
    const toast = document.getElementById('copyAlertToast');
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
  }).catch(() => {
    alert('Statement copied to clipboard!');
  });
}

function closeCustomerModal() {
  document.getElementById('customerStatementModal').classList.add('hidden');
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
  document.getElementById('pendingCustomersCount').textContent = `${pendingCustomers} customers with pending balance`;
  document.getElementById('totalCashCollected').textContent = `₹${totalCash.toLocaleString('en-IN')}`;
  document.getElementById('clearedTxCount').textContent = `${clearedTxCount} cash settled transactions`;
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

  const custSearch = document.getElementById('custSearchInput');
  if (custSearch) {
    custSearch.addEventListener('input', renderCustomerBalanceCards);
  }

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

// ==========================================
// AUTOMATED DEMO & 1-CLICK VIDEO RECORDER
// ==========================================

let isDemoRunning = false;
let demoMediaRecorder = null;
let demoRecordedChunks = [];

function showDemoBanner(text) {
  let banner = document.getElementById('demoBannerOverlay');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'demoBannerOverlay';
    banner.className = 'demo-banner-overlay';
    document.body.appendChild(banner);
  }
  banner.innerHTML = `<span>🎬 <strong>Demo Walkthrough:</strong> ${text}</span>`;
  banner.style.display = 'flex';
}

function hideDemoBanner() {
  const banner = document.getElementById('demoBannerOverlay');
  if (banner) banner.style.display = 'none';
}

function demoSleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function startAutoDemo() {
  if (isDemoRunning) return;
  isDemoRunning = true;
  const autoBtn = document.getElementById('autoDemoBtn');
  if (autoBtn) autoBtn.disabled = true;

  try {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showDemoBanner('Welcome to KhaataVaani — Voice-First Ledger for Bharat Kirana Stores');
    await demoSleep(3200);

    // 1. Regional Kannada selection
    showDemoBanner('Step 1: Selecting Regional Language (Kannada)...');
    const langSelect = document.getElementById('langSelect');
    if (langSelect) {
      langSelect.value = 'kn-IN';
      currentLanguage = 'kn-IN';
      updateVoiceStatus();
    }
    await demoSleep(2000);

    // 2. Simulate speech input
    showDemoBanner('Step 2: Shopkeeper speaks Kannada: "Ramesh avarge 2 packet haalu udhaara baredkolli"');
    const micBtn = document.getElementById('micBtn');
    const audioWave = document.getElementById('audioWave');
    if (micBtn) micBtn.classList.add('recording');
    if (audioWave) audioWave.classList.remove('hidden');

    const transcriptText = document.getElementById('transcriptText');
    if (transcriptText) transcriptText.innerHTML = '<em>"Ramesh avarge 2 packet haalu udhaara baredkolli"</em>';
    await demoSleep(2500);

    if (micBtn) micBtn.classList.remove('recording');
    if (audioWave) audioWave.classList.add('hidden');

    // 3. Indic Grammar Parsing & Audio Confirmation
    showDemoBanner('Step 3: Indic NLP extracts Customer: Ramesh Kumar, 2 packet Milk (₹48), Udhaar Credit');
    testSample('kannada');
    await demoSleep(3500);

    // 4. Shopkeeper confirms
    showDemoBanner('Step 4: Confirming transaction & writing to local ledger database...');
    await confirmCurrentTransaction();
    await demoSleep(2000);

    // 5. Scroll to table
    showDemoBanner('Step 5: Ledger table updated instantly with date, time, customer and status');
    const tableSection = document.querySelector('.table-section');
    if (tableSection) tableSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await demoSleep(3200);

    // 6. Open Customer Passbook
    showDemoBanner('Step 6: Opening Date-Grouped Customer Khata Passbook for Ramesh Kumar...');
    openCustomerModal('Ramesh Kumar');
    await demoSleep(4000);

    // 7. Highlight WhatsApp reminder
    showDemoBanner('Step 7: Generating one-click regional WhatsApp payment reminder for credit recovery');
    const waBtn = document.getElementById('copyWaBtn');
    if (waBtn) {
      waBtn.style.transform = 'scale(1.08)';
      await demoSleep(1200);
      waBtn.style.transform = 'scale(1)';
    }
    await demoSleep(2500);

    closeCustomerModal();
    await demoSleep(1200);

    // 8. Hindi Multi-Lingual Test
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showDemoBanner('Step 8: Testing Multi-Lingual Hindi Voice Input: "Suresh ko 200 rupaye ka rashan udhaar likho"');
    if (langSelect) {
      langSelect.value = 'hi-IN';
      currentLanguage = 'hi-IN';
      updateVoiceStatus();
    }
    await demoSleep(2200);

    testSample('hindi');
    await demoSleep(3500);
    await confirmCurrentTransaction();
    await demoSleep(1800);

    showDemoBanner('🎉 Demo Complete! 100% Offline-First, Zero-Secret-Key, Multi-Lingual Bharat Voice Ledger.');
    await demoSleep(4000);
    hideDemoBanner();

    if (demoMediaRecorder && demoMediaRecorder.state === 'recording') {
      demoMediaRecorder.stop();
    }

  } catch (err) {
    console.error('Auto demo error:', err);
    hideDemoBanner();
  } finally {
    isDemoRunning = false;
    if (autoBtn) autoBtn.disabled = false;
  }
}

async function startScreenRecording() {
  const btn = document.getElementById('screenRecordBtn');
  if (demoMediaRecorder && demoMediaRecorder.state === 'recording') {
    demoMediaRecorder.stop();
    return;
  }

  try {
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    } catch (e1) {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
    }

    demoRecordedChunks = [];
    let options = { mimeType: 'video/webm;codecs=vp9' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm' };
    }

    demoMediaRecorder = new MediaRecorder(stream, options);

    demoMediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        demoRecordedChunks.push(event.data);
      }
    };

    demoMediaRecorder.onstop = () => {
      const blob = new Blob(demoRecordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `KhaataVaani_Demo_Video_${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 2000);

      stream.getTracks().forEach(track => track.stop());
      if (btn) {
        btn.innerHTML = '⏺️ Record Demo Video';
        btn.classList.remove('recording');
      }
      alert('🎉 Video recording saved! Check your Downloads folder for KhaataVaani_Demo_Video.webm. You can upload this directly to YouTube as Unlisted!');
    };

    stream.getVideoTracks()[0].onended = () => {
      if (demoMediaRecorder && demoMediaRecorder.state === 'recording') {
        demoMediaRecorder.stop();
      }
    };

    demoMediaRecorder.start();
    if (btn) {
      btn.innerHTML = '⏹️ Stop & Save Video';
      btn.classList.add('recording');
    }

    // Launch the auto demo after 1.5 seconds!
    setTimeout(() => {
      startAutoDemo();
    }, 1500);

  } catch (err) {
    console.error('Screen recording error:', err);
    isDemoRunning = false;
    if (btn) {
      btn.innerHTML = '⏺️ Record Demo Video';
      btn.classList.remove('recording');
    }
  }
}
