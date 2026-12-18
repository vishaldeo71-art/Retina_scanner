require('dotenv/config');
const express = require('express');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

app.use(express.json());

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'retina-scanner',
    supabaseConfigured: Boolean(supabase),
  });
});

app.get('/health', async (_req, res) => {
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      ok: false,
      error: 'Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY',
    });
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseKey },
    });

    return res.status(response.ok ? 200 : 502).json({
      ok: response.ok,
      supabaseStatus: response.status,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err.message,
    });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Retina Scanner server listening on port ${port}`);
});
