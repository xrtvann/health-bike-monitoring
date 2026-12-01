const mqtt = require('mqtt');

const MQTT_BROKER = 'mqtt://broker.emqx.io:1883';
const MQTT_TOPIC = 'healthbike/sensor';

const client = mqtt.connect(MQTT_BROKER);

let lat = -6.2088;
let lng = 106.8456;
let battery = 100;

client.on('connect', () => {
  console.log('Simulator ESP32 terhubung ke Broker MQTT');
  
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
      buzzer: bpm > 100
    };

    client.publish(MQTT_TOPIC, JSON.stringify(payload));
    console.log('Simulator memancarkan data:', payload);
  }, 1000);
});