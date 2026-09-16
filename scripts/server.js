/**
 * Backup receiver server
 *
 * Receives backup tarballs sent by scripts/backup.sh and stores them in
 * /mnt/vps-backups (configurable via DEST).
 *
 * ── Setup as a systemd service ──────────────────────────────────
 *
 *   File: /etc/systemd/system/backup-receiver.service
 *
 *   [Unit]
 *   Description=Backup Receiver
 *   After=network.target
 *
 *   [Service]
 *   ExecStart=/usr/bin/node /home/luisrlp/projects/backup-receiver/server.js
 *   Restart=always
 *   User=luisrlp
 *
 *   [Install]
 *   WantedBy=multi-user.target
 *
 *   Then:
 *     sudo systemctl daemon-reload
 *     sudo systemctl enable --now backup-receiver
 *     sudo systemctl status backup-receiver
 *
 * ── Logs ────────────────────────────────────────────────────────
 *   sudo journalctl -u backup-receiver -f
 *
 * ── Expected sender (scripts/backup.sh) ─────────────────────────
 *   POST /gs-<timestamp>.tar.gz
 *   Headers: Content-Type: application/gzip
 *            x-checksum: <sha256 of body>
 *   Body: gzipped tar archive
 *
 *   Responds with 200 + sha256 on success, 400 on checksum mismatch,
 *   500 on write/request errors.
 */

import http from 'http';

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const PORT = parseInt(process.env.PORT, 10) || 3200;
const DEST = process.env.DEST || '/mnt/vps-backups';

if (!fs.existsSync(DEST)) fs.mkdirSync(DEST, { recursive: true });

http.createServer((req, res) => {
  if (req.method !== 'POST') {
    res.writeHead(405);
    return res.end('Method not allowed');
  }

  const match = req.url.match(/^\/(.+)\.tar\.gz$/);
  if (!match) {
    res.writeHead(404);
    return res.end('Not found');
  }

  const filename = path.basename(match[0]);
  const filepath = path.join(DEST, filename);
  const expectedHash = req.headers['x-checksum'];
  const hash = crypto.createHash('sha256');

  const stream = fs.createWriteStream(filepath);

  req.on('data', chunk => hash.update(chunk));
  req.pipe(stream);

  stream.on('close', () => {
    const receivedHash = hash.digest('hex');
    if (expectedHash && receivedHash !== expectedHash) {
      fs.unlink(filepath, () => {});
      res.writeHead(400);
      return res.end('Checksum mismatch');
    }
    res.writeHead(200);
    res.end(receivedHash);
  });

  stream.on('error', err => {
    fs.unlink(filepath, () => {});
    res.writeHead(500);
    res.end('Write error');
  });

  req.on('error', err => {
    fs.unlink(filepath, () => {});
    res.writeHead(500);
    res.end('Request error');
  });
}).listen(PORT, () => console.log(`Backup receiver on :${PORT}`));
