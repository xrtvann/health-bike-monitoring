const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mqtt = require('mqtt');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

const MQTT_BROKER = 'mqtt://broker.emqx.io:1883';
const MQTT_TOPIC = 'healthbike/sensor';

const mqttClient = mqtt.connect(MQTT_BROKER);

mqttClient.on('connect', () => {
  console.log('Terhubung ke Broker MQTT EMQX');
  mqttClient.subscribe(MQTT_TOPIC, (err) => {
    if (!err) console.log(`Subscribed ke topik: ${MQTT_TOPIC}`);
  });
});

mqttClient.on('message', (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    console.log('Data diterima dari MQTT:', data);
    io.emit('sensor-data', data);
  } catch (err) {
    console.error('Format data MQTT bukan JSON valid:', err.message);
  }
});

io.on('connection', (socket) => {
  console.log('Client WebSocket terhubung ID:', socket.id);
  socket.on('disconnect', () => console.log('Client terputus'));
});

server.listen(3000, () => {
  console.log('Server Backend berjalan di http://localhost:3000');
});