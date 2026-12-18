import mqtt from 'mqtt';

/**
 * Mengelola koneksi MQTT (EMQX Publik, EMQX Cloud, atau Broker Lokal Mosquitto)
 * untuk menerima telemetri sensor dan mengirim keputusan BUKA/TUTUP & LED.
 */
export function createMqttBridge({ onTelemetry }) {
  let client = null;
  let activeKey = '';

  const status = {
    enabled: false,
    state: 'idle', // 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'
    brokerUrl: 'mqtt://broker.emqx.io:1883',
    telemetryTopic: 'lumbungsense/telemetry',
    decisionTopic: 'lumbungsense/decision',
    lastMessageAt: null,
    messageCount: 0,
    error: '',
  };

  function disconnect() {
    if (client) {
      try {
        client.removeAllListeners();
        client.end(true);
      } catch {
        // abaikan error penutupan
      }
      client = null;
    }
    activeKey = '';
    status.enabled = false;
    status.state = 'idle';
  }

  function connect(config) {
    const enabled = config?.connectionMode === 'mqtt';
    const brokerUrl = String(config?.mqttBrokerUrl || 'mqtt://broker.emqx.io:1883').trim();
    const telemetryTopic = String(config?.mqttTelemetryTopic || 'lumbungsense/telemetry').trim();
    const decisionTopic = String(config?.mqttDecisionTopic || 'lumbungsense/decision').trim();
    const username = String(config?.mqttUsername || '').trim();
    const password = String(config?.mqttPassword || '');

    status.brokerUrl = brokerUrl;
    status.telemetryTopic = telemetryTopic;
    status.decisionTopic = decisionTopic;

    if (!enabled) {
      disconnect();
      status.error = '';
      return;
    }

    if (!brokerUrl) {
      disconnect();
      status.enabled = true;
      status.state = 'error';
      status.error = 'URL broker MQTT belum diisi.';
      return;
    }

    const nextKey = `${brokerUrl}|${telemetryTopic}|${decisionTopic}|${username}|${password}`;
    if (client && activeKey === nextKey) {
      return;
    }

    disconnect();
    activeKey = nextKey;
    status.enabled = true;
    status.state = 'connecting';
    status.error = '';

    const options = {
      clientId: `lumbungsense-api-${Math.random().toString(16).slice(2, 8)}`,
      reconnectPeriod: 5000,
      connectTimeout: 8000,
      ...(username ? { username } : {}),
      ...(password ? { password } : {}),
    };

    try {
      client = mqtt.connect(brokerUrl, options);
    } catch (err) {
      status.state = 'error';
      status.error = err.message;
      return;
    }

    client.on('connect', () => {
      status.state = 'connected';
      status.error = '';
      client.subscribe(telemetryTopic, { qos: 1 }, (err) => {
        if (err) {
          status.state = 'error';
          status.error = `Gagal subscribe ${telemetryTopic}: ${err.message}`;
        }
      });
    });

    client.on('reconnect', () => {
      status.state = 'connecting';
    });

    client.on('close', () => {
      if (status.enabled && status.state !== 'error') {
        status.state = 'disconnected';
      }
    });

    client.on('error', (err) => {
      status.state = 'error';
      status.error = err.message || 'Koneksi MQTT gagal.';
    });

    client.on('message', async (topic, rawBuffer) => {
      if (topic !== telemetryTopic) return;
      try {
        const parsed = JSON.parse(rawBuffer.toString('utf8'));
        const result = await onTelemetry(parsed);
        status.lastMessageAt = new Date().toISOString();
        status.messageCount += 1;
        status.error = '';
        if (result?.decision) {
          publishDecision(result.decision);
        }
      } catch (err) {
        status.error = `Payload MQTT tidak valid: ${err.message}`;
      }
    });
  }

  function publishDecision(decision) {
    if (!client || !client.connected || !decision) return false;
    const payload = JSON.stringify({
      wadah: decision.wadah || 'B',
      status: decision.status,
      ledOn: Boolean(decision.ledOn),
      servoOpen: Boolean(decision.servoOpen),
      command: decision.command || (decision.status === 'BUKA' ? 'OPEN' : 'CLOSE'),
      alasan: decision.alasan,
      rhB: decision.rhB,
      rhAmbang: decision.rhAmbang,
      evaluatedAt: decision.evaluatedAt,
    });
    client.publish(status.decisionTopic, payload, { qos: 1, retain: true });
    return true;
  }

  function publishTestTelemetry(samplePayload) {
    return new Promise((resolve, reject) => {
      if (!status.enabled) {
        return reject(new Error('Mode MQTT belum diaktifkan. Pilih jalur MQTT dan simpan dulu.'));
      }
      if (!client || !client.connected) {
        return reject(new Error(`Broker MQTT belum terhubung (${status.error || status.state}).`));
      }
      client.publish(status.telemetryTopic, JSON.stringify(samplePayload), { qos: 1 }, (err) => {
        if (err) return reject(err);
        resolve(true);
      });
    });
  }

  return {
    syncConfig: connect,
    publishDecision,
    publishTestTelemetry,
    getStatus: () => ({ ...status }),
    disconnect,
  };
}
