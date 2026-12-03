import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { prismaRouter } from './routes/api.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.use('/api', prismaRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, error: { message: 'API endpoint not found.' } });
});

app.listen(PORT, () => {
  console.log(`Flight Management MySQL/Prisma Backend running on http://localhost:${PORT}`);
});
