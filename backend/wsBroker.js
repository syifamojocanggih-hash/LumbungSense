import { WebSocketServer } from 'ws';

/**
 * WebSocket Broker ringan bawaan backend LumbungSense.
 * - Jalur `/ws/firmware` (atau `/ws`): dipakai NodeMCU/ESP8266 untuk mengirim JSON telemetri
 *   dan menerima keputusan BUKA/TUTUP & LED secara dua arah (mirip broker pub/sub).
 * - Jalur `/ws/dashboard`: dipakai browser untuk menerima pembaruan data & keputusan real-time.
 */
export function attachWsBroker({ server, onTelemetry, getLatestDecision, getLocalWsUrl }) {
  const firmwareWss = new WebSocketServer({ noServer: true });
  const dashboardWss = new WebSocketServer({ noServer: true });

  const status = {
    firmwareClients: 0,
    dashboardClients: 0,
    lastMessageAt: null,
    messageCount: 0,
    error: '',
  };

  function sendJsonSafe(ws, obj) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
    }
  }

  function broadcastTo(wss, obj) {
    for (const client of wss.clients) {
      sendJsonSafe(client, obj);
    }
  }

  function syncClientCounts() {
    status.firmwareClients = firmwareWss.clients.size;
    status.dashboardClients = dashboardWss.clients.size;
  }

  firmwareWss.on('connection', (ws) => {
    ws.isAlive = true;
    syncClientCounts();

    sendJsonSafe(ws, {
      type: 'welcome',
      broker: 'lumbungsense-ws',
      subscribeTopic: 'lumbungsense/decision',
      publishTopic: 'lumbungsense/telemetry',
      decision: getLatestDecision(),
    });

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (raw) => {
      try {
        const parsed = JSON.parse(raw.toString('utf8'));
        if (parsed?.type === 'ping') {
          return sendJsonSafe(ws, { type: 'pong', time: new Date().toISOString() });
        }

        const telemetryPayload =
          parsed && typeof parsed.payload === 'object' && parsed.payload !== null
            ? parsed.payload
            : parsed;

        const result = await onTelemetry(telemetryPayload);
        status.lastMessageAt = new Date().toISOString();
        status.messageCount += 1;
        status.error = '';

        sendJsonSafe(ws, {
          type: 'decision',
          topic: 'lumbungsense/decision',
          ...result.decision,
        });
      } catch (err) {
        status.error = err.message;
        sendJsonSafe(ws, { type: 'error', error: err.message });
      }
    });

    ws.on('close', syncClientCounts);
    ws.on('error', syncClientCounts);
  });

  dashboardWss.on('connection', (ws) => {
    ws.isAlive = true;
    syncClientCounts();

    sendJsonSafe(ws, {
      type: 'connected',
      decision: getLatestDecision(),
    });

    ws.on('pong', () => {
      ws.isAlive = true;
    });
    ws.on('close', syncClientCounts);
    ws.on('error', syncClientCounts);
  });

  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname === '/ws/firmware' || pathname === '/ws') {
      firmwareWss.handleUpgrade(req, socket, head, (ws) => {
        firmwareWss.emit('connection', ws, req);
      });
      return;
    }

    if (pathname === '/ws/dashboard') {
      dashboardWss.handleUpgrade(req, socket, head, (ws) => {
        dashboardWss.emit('connection', ws, req);
      });
      return;
    }

    socket.destroy();
  });

  const heartbeat = setInterval(() => {
    for (const wss of [firmwareWss, dashboardWss]) {
      for (const ws of wss.clients) {
        if (ws.isAlive === false) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }
    syncClientCounts();
  }, 30000);
  heartbeat.unref?.();

  return {
    broadcastDecision(decision) {
      if (!decision) return;
      broadcastTo(firmwareWss, {
        type: 'decision',
        topic: 'lumbungsense/decision',
        ...decision,
      });
    },
    broadcastDashboardUpdate(payload) {
      broadcastTo(dashboardWss, {
        type: 'telemetry_update',
        ...payload,
      });
    },
    getStatus() {
      syncClientCounts();
      return {
        ...status,
        localWsUrl: getLocalWsUrl(),
      };
    },
  };
}
