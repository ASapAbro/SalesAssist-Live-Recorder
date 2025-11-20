require('dotenv').config();
import { createClient, LiveTranscriptionEvents } from "@deepgram/sdk";

const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;
if (!DEEPGRAM_API_KEY) {
  throw new Error("DEEPGRAM_API_KEY is not defined in the environment variables.");
}

const setupDeepgram = (
  onTranscript: (transcript: string, lang: "fr" | "en") => void,
  language: "fr" | "en"
) => {
  const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

  const connection = deepgram.listen.live({
    model: "nova-2",
    smart_format: true,
    punctuate: true,
    language: language,
  });

  connection.on(LiveTranscriptionEvents.Open, () => {
    console.log("✅ Deepgram connection opened.");
  });

  connection.on(LiveTranscriptionEvents.Close, () => {
    console.log("ℹ️ Deepgram connection closed.");
  });

  connection.on(LiveTranscriptionEvents.Error, (error) => {
    console.error("❌ Deepgram error:", error);
  });

  connection.on(LiveTranscriptionEvents.Transcript, (data) => {
    const transcript = data.channel.alternatives[0].transcript;
    if (transcript) {
      onTranscript(transcript, language);
    }
  });

  return connection;
};

export { setupDeepgram };
