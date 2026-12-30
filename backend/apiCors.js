function registerApiCors(app, frontendOrigin) {
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const origin = req.get('origin');
    if (origin === frontendOrigin) {
      res.set('Access-Control-Allow-Origin', frontendOrigin);
      res.set('Access-Control-Allow-Credentials', 'true');
      res.vary('Origin');
    }

    if (req.method === 'OPTIONS') {
      if (origin && origin !== frontendOrigin) return res.sendStatus(403);
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type');
      res.set('Access-Control-Allow-Credentials', 'true');
      return res.sendStatus(204);
    }

    return next();
  });
}

module.exports = { registerApiCors };
