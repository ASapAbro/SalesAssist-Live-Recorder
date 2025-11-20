require('dotenv').config();
const express = require('express');
import type { Request, Response } from 'express';
const http = require('http');
const { setupWebSocket } = require('./services/websocket');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3001;

app.get('/', (req: Request, res: Response) => {
  res.send('SalesAssist Live Recorder Backend is running!');
});

// Setup WebSocket server
setupWebSocket(server);

server.listen(port, () => {
  console.log(`Server is listening on port ${port}`);
});
