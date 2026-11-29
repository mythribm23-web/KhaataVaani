// KhaataVaani - Voice-First Multilingual Ledger Backend
// Built with 100% native Node.js (zero external dependencies needed)

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'transactions.json');

// Initial seed data so the judges see a rich dashboard immediately on launch
const defaultTransactions = [
  {
    id: "tx-1",
    customer: "Ramesh Kumar",
    items: "2 packets Nandini Milk, 1 kg Sugar",
    amount: 92,
    type: "credit", // udhaar
    language: "Kannada",
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    status: "pending"
  },
  {
    id: "tx-2",
    customer: "Suresh Gowda",
    items: "5 kg Sona Masoori Rice, 1L Sunflower Oil",
    amount: 380,
    type: "credit",
    language: "Kannada",
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    status: "pending"
  },
  {
    id: "tx-3",
    customer: "Priya Sharma",
    items: "Atta 5kg, Tur Dal 1kg",
    amount: 340,
    type: "paid", // cash/upi
    language: "Hindi",
    timestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
    status: "cleared"
  }
];

// Helper to load transactions from disk or seed
function loadTransactions() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading transactions.json:', err);
  }
  saveTransactions(defaultTransactions);
  return defaultTransactions;
}

// Helper to save transactions to disk
function saveTransactions(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving transactions.json:', err);
  }
}

// Content-type map for static files
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // Enable CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- API Endpoints ---
  if (pathname === '/api/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', name: 'KhaataVaani', version: '1.0.0' }));
    return;
  }

  if (pathname === '/api/transactions' && req.method === 'GET') {
    const list = loadTransactions();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, count: list.length, data: list }));
    return;
  }

  if (pathname === '/api/transactions' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        if (!payload.customer) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Customer name is required' }));
          return;
        }

        const list = loadTransactions();
        const newTx = {
          id: 'tx-' + Date.now(),
          customer: payload.customer.trim(),
          items: payload.items || 'General Purchase',
          amount: Number(payload.amount) || 0,
          type: payload.type === 'paid' ? 'paid' : 'credit',
          language: payload.language || 'Kannada',
          timestamp: new Date().toISOString(),
          status: payload.type === 'paid' ? 'cleared' : 'pending'
        };

        list.unshift(newTx);
        saveTransactions(list);

        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: newTx }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  if (pathname.startsWith('/api/transactions/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/transactions/', '');
    let list = loadTransactions();
    list = list.filter(t => t.id !== id);
    saveTransactions(list);

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, message: 'Deleted' }));
    return;
  }

  // --- Static Files Serving ---
  let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // Fallback to index.html for single page app routing
        fs.readFile(path.join(__dirname, 'public', 'index.html'), (e, indexContent) => {
          if (e) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(indexContent);
          }
        });
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`🎙️  KhaataVaani Server Running at http://localhost:${PORT}`);
  console.log(`🇮🇳  Voice-First Ledger for Bharat - Ready!`);
  console.log(`====================================================`);
});
