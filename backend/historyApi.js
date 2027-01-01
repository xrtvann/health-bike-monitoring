const { getSessionUser } = require('./authApi');

function registerHistoryApi(app, sensorHistory, authStore) {
  app.get('/api/history', (req, res) => {
    const user = getSessionUser(req, authStore);
    if (!user) {
      return res.status(401).json({ error: 'Sesi login tidak valid.' });
    }
    const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
    const cursor = req.query.cursor === undefined ? undefined : Number(req.query.cursor);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ error: 'Parameter limit harus berupa bilangan antara 1 dan 100.' });
    }
    if (cursor !== undefined && (!Number.isSafeInteger(cursor) || cursor < 1)) {
      return res.status(400).json({ error: 'Parameter cursor tidak valid.' });
    }

    try {
      return res.json(sensorHistory.listReadings({ cursor, limit }));
    } catch (error) {
      console.error('Gagal membaca riwayat sensor:', error.message);
      return res.status(500).json({ error: 'Riwayat sensor gagal dimuat.' });
    }
  });
}

module.exports = { registerHistoryApi };
