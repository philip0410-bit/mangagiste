const { app, BrowserWindow, protocol, net, shell, Menu, session } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// L'app web est servie via un protocole interne "app://" plutôt que file:// :
// ça donne une origine stable (la connexion et la copie locale sont conservées
// d'un lancement à l'autre) et les chemins absolus du site fonctionnent.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

const DIST = path.join(__dirname, 'dist');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 600,
    title: 'Mangagiste',
    backgroundColor: '#0d0e17',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  win.loadURL('app://mangagiste/index.html');

  // Les liens externes s'ouvrent dans le navigateur, pas dans l'app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    // Aladin n'envoie pas d'autorisation CORS : on l'ajoute pour son API et ses images
    session.defaultSession.webRequest.onHeadersReceived(
      { urls: ['https://www.aladin.co.kr/*', 'https://image.aladin.co.kr/*'] },
      (details, callback) => {
        const headers = { ...details.responseHeaders };
        Object.keys(headers).forEach((k) => {
          if (k.toLowerCase().startsWith('access-control-allow-')) delete headers[k];
        });
        headers['Access-Control-Allow-Origin'] = ['*'];
        callback({ responseHeaders: headers });
      }
    );

    protocol.handle('app', (request) => {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/' || rel === '') rel = '/index.html';
      const filePath = path.normalize(path.join(DIST, rel));
      if (!filePath.startsWith(DIST)) return new Response('Forbidden', { status: 403 });
      return net.fetch(pathToFileURL(filePath).toString()).catch(() => new Response('Not found', { status: 404 }));
    });

    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
