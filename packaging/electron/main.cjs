const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { app, BrowserWindow, dialog } = require('electron');

let mainWindow = null;
let serverProcess = null;

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const net = require('net');
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 15000) {
  const http = require('http');
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start >= timeoutMs) {
          reject(new Error('Le serveur local n’a pas démarré à temps.'));
        } else {
          setTimeout(attempt, 250);
        }
      });
    };
    attempt();
  });
}

async function createApp() {
  const appRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'app-backend')
    : path.resolve(__dirname, '../..');

  const userDataDir = path.join(app.getPath('userData'), 'data');
  fs.mkdirSync(userDataDir, { recursive: true });

  const port = await findAvailablePort();
  const tsxBin = path.join(
    appRoot,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
  );

  const serverEntry = path.join(appRoot, 'server.ts');

  serverProcess = spawn(tsxBin, [serverEntry], {
    cwd: appRoot,
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATA_DIR: userDataDir,
    },
    stdio: 'pipe',
  });

  const targetUrl = `http://127.0.0.1:${port}`;
  try {
    await waitForServer(targetUrl);
  } catch (err) {
    dialog.showErrorBox('RelevéScan', err.message || 'Erreur de démarrage');
    app.quit();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'RelevéScan',
    icon: path.join(appRoot, 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await mainWindow.loadURL(targetUrl);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createApp);

app.on('before-quit', () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
