require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });

const express = require('express');
const mqtt = require('mqtt');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const mqttUrl = process.env.MQTT_URL;
const mqttTopicPrefix = (process.env.MQTT_TOPIC_PREFIX || 'healthbike/sensor').replace(/\/+$/, '');

if (!supabaseUrl || !supabaseKey) {
  throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (atau SUPABASE_SECRET_KEY) wajib diatur di file .env.');
}
if (!mqttUrl) {
  throw new Error('MQTT_URL wajib diatur di file .env backend.');
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const app = express();
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const server = app.listen(Number(process.env.PORT) || 3000, () => {
  console.log(`Backend berjalan pada port ${server.address().port}`);
});

const mqttOptions = {
  username: process.env.MQTT_USERNAME || undefined,
  password: process.env.MQTT_PASSWORD || undefined
};
const mqttClient = mqtt.connect(mqttUrl, mqttOptions);

mqttClient.on('connect', () => {
  mqttClient.subscribe(`${mqttTopicPrefix}/+`, (error) => {
    if (error) {
      console.error('Gagal berlangganan topik sensor MQTT:', error.message);
      return;
    }
    console.log(`Backend mendengarkan topik perangkat ${mqttTopicPrefix}/+`);
  });
});

mqttClient.on('message', async (topic, message) => {
  const topicPrefix = `${mqttTopicPrefix}/`;
  if (!topic.startsWith(topicPrefix)) return;

  const deviceId = topic.slice(topicPrefix.length);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)) {
    console.warn('Data sensor diabaikan: ID perangkat MQTT tidak valid.');
    return;
  }
  if (message.length > 16 * 1024) {
    console.warn(`Data dari perangkat ${deviceId} diabaikan: payload terlalu besar.`);
    return;
  }

  let payload;
  try {
    payload = JSON.parse(message.toString());
  } catch (error) {
    console.warn(`Data dari perangkat ${deviceId} bukan JSON valid:`, error.message);
    return;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    console.warn(`Data dari perangkat ${deviceId} diabaikan: format payload tidak valid.`);
    return;
  }

  try {
    const { data: readingId, error: insertError } = await supabase.rpc('ingest_sensor_reading', {
      p_device_id: deviceId,
      p_payload: payload
    });
    if (insertError) throw insertError;
    if (!readingId) {
      console.warn(`Data diabaikan: perangkat ${deviceId} belum terdaftar ke akun pemilik.`);
    }
  } catch (error) {
    console.error(`Gagal menyimpan data perangkat ${deviceId}:`, error.message);
  }
});

mqttClient.on('error', (error) => {
  console.error('Koneksi broker MQTT gagal:', error.message);
});
