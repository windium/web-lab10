import express from 'express';
import cors from 'cors';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

// Only the client's exact origin may call the API from a browser.
app.use(cors({ origin: CLIENT_ORIGIN }));

// Must come before the routes, otherwise req.body is undefined.
app.use(express.json());

app.get('/api/health', async (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Reading List API on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
});
