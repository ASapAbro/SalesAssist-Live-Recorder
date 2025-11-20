import { Server } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { v4 as uuidv4 } from "uuid";
import { setupDeepgram } from "./deepgram";
import { analyzeConversation, resetAnalysis } from "./analysis";

interface Client {
  ws: WebSocket;
  id: string;
  deepgramConnection: any;
}

const clients = new Map<string, Client>();

const setupWebSocket = (server: Server) => {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws: WebSocket) => {
    const clientId = uuidv4();
    console.log(`Client connected: ${clientId}`);

    ws.on("message", (message: Buffer) => {
      const client = clients.get(clientId);
      if (client && client.deepgramConnection) {
        client.deepgramConnection.send(message);
      } else {
        // First message is the language selection
        const lang = message.toString() as "fr" | "en";

        const onTranscript = (transcript: string, detectedLang: "fr" | "en") => {
          ws.send(JSON.stringify({ type: 'transcript', text: transcript, lang: detectedLang }));
          analyzeConversation(transcript, detectedLang).then((analysis: any) => {
            if (analysis) {
              ws.send(JSON.stringify({ type: 'analysis', data: analysis, lang: detectedLang }));
            }
          });
        };

        const deepgramConnection = setupDeepgram(onTranscript, lang);
        clients.set(clientId, { ws, id: clientId, deepgramConnection });
      }
    });

    ws.on("close", () => {
      console.log(`Client disconnected: ${clientId}`);
      const client = clients.get(clientId);
      if (client && client.deepgramConnection) {
        client.deepgramConnection.finish();
      }
      clients.delete(clientId);
      resetAnalysis();
    });

    ws.on("error", (error) => {
      console.error(`WebSocket error for client ${clientId}:`, error);
    });
  });

  console.log("WebSocket server is set up and running.");
};

export { setupWebSocket };
