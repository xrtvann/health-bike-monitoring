const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env.device') });

const mqtt = require('mqtt');
const { isBuzzerActive, parseBpmThreshold } = require('./backend/buzzerRule');

const mqttUrl = process.env.MQTT_URL;
const deviceId = process.env.HEALTHBIKE_DEVICE_ID;
const topicPrefix = (process.env.MQTT_TOPIC_PREFIX || 'healthbike/sensor').replace(/\/+$/, '');
const bpmThreshold = parseBpmThreshold(process.env.HEALTHBIKE_BPM_THRESHOLD);

if (!mqttUrl || !deviceId || !/^[A-Za-z0-9_-]{1,64}$/.test(deviceId)) {
  throw new Error('MQTT_URL dan HEALTHBIKE_DEVICE_ID yang valid wajib diatur untuk simulator.');
}

const client = mqtt.connect(mqttUrl, {
  username: process.env.MQTT_USERNAME || undefined,
  password: process.env.MQTT_PASSWORD || undefined
});
const topic = `${topicPrefix}/${deviceId}`;

let lat = -6.2088;
let lng = 106.8456;
let battery = 100;

client.on('connect', () => {
  console.log('Simulator ESP32 terhubung ke Broker MQTT');
  console.log(`Ambang buzzer: ${bpmThreshold} BPM`);
  
  setInterval(() => {
    const bpm = Math.floor(Math.random() * (115 - 65 + 1)) + 65;
    lat += (Math.random() - 0.5) * 0.0001;
    lng += (Math.random() - 0.5) * 0.0001;
    battery = battery > 15 ? battery - 0.05 : 100;

    const payload = {
      bpm: bpm,
      lat: parseFloat(lat.toFixed(6)),
      lng: parseFloat(lng.toFixed(6)),
      battery: Math.round(battery),
      buzzer: isBuzzerActive(bpm, bpmThreshold),
      recorded_at: new Date().toISOString()
    };

    client.publish(topic, JSON.stringify(payload), (error) => {
      if (error) console.error('Gagal mengirim data sensor:', error.message);
    });
  }, 1000);
});

client.on('error', (error) => {
  console.error('Koneksi MQTT simulator gagal:', error.message);
});