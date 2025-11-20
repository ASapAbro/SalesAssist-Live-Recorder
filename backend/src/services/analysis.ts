require('dotenv').config();
const axios = require('axios');

const OLLAMA_API_URL = 'http://localhost:11434/api/generate';
const OLLAMA_MODEL = 'phi3';

const prompts = {
  en: {
    system: `You are SalesAssist, an expert AI. Analyze the following sales conversation transcript.
Extract ONLY the information present in the text. Do not invent or generalize. Be concise.
Respond ONLY with a valid JSON object in this format:
{
  "keywords": ["list", "of", "key", "terms", "mentioned"],
  "clientNeeds": ["list", "of", "explicitly", "stated", "client", "needs"],
  "constraints": ["list", "of", "budgetary,", "technical,", "or", "time", "constraints", "mentioned"],
  "questionsToAsk": ["list", "of", "specific,", "relevant", "questions", "to", "ask", "next", "based", "on", "the", "transcript"]
}
If a category is empty, return an empty array [].`,
    user: (transcript: string) => `Analyze this transcript:\n"${transcript}"`
  },
  fr: {
    system: `Vous êtes SalesAssist, un expert IA. Analysez la transcription de la conversation de vente suivante.
Extrayez UNIQUEMENT les informations présentes dans le texte. N'inventez rien et ne généralisez pas. Soyez concis.
Répondez UNIQUEMENT avec un objet JSON valide dans ce format :
{
  "motsCles": ["liste", "des", "termes", "clés", "mentionnés"],
  "besoinsClient": ["liste", "des", "besoins", "explicites", "du", "client"],
  "contraintes": ["liste", "des", "contraintes", "budgétaires,", "techniques,", "ou", "de", "temps", "mentionnées"],
  "questionsAPoser": ["liste", "de", "questions", "spécifiques", "et", "pertinentes", "à", "poser", "ensuite", "basées", "sur", "la", "transcription"]
}
Si une catégorie est vide, retournez un tableau vide [].`,
    user: (transcript: string) => `Analysez cette transcription :\n"${transcript}"`
  }
};

let fullTranscript = '';

async function analyzeConversation(textFragment: string, lang: 'fr' | 'en' = 'fr'): Promise<any> {
  fullTranscript += textFragment + ' ';
  
  const selectedPrompt = prompts[lang] || prompts['fr'];
  const prompt = `${selectedPrompt.system}\n${selectedPrompt.user(fullTranscript)}`;

  try {
    const response = await axios.post(
      OLLAMA_API_URL,
      {
        model: OLLAMA_MODEL,
        prompt: prompt,
        stream: false,
        format: 'json',
      }
    );

    const jsonString = response.data.response;
    if (jsonString) {
      try {
        // Find the start and end of the JSON object to handle malformed responses
        const startIndex = jsonString.indexOf('{');
        const endIndex = jsonString.lastIndexOf('}');
        
        if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
          const cleanedJsonString = jsonString.substring(startIndex, endIndex + 1);
          const parsedJson = JSON.parse(cleanedJsonString);
          return parsedJson;
        } else {
          console.warn('⚠️ Could not find a valid JSON object in the Ollama response.', jsonString);
          return null;
        }
      } catch (e) {
        console.warn('⚠️ Failed to parse JSON from Ollama analysis result.', jsonString);
        return null;
      }
    } else {
      console.warn('⚠️ Ollama analysis result was empty.');
      return null;
    }
  } catch (error: any) {
    if (error.code === 'ECONNREFUSED') {
        console.error('❌ Ollama connection refused. Please make sure Ollama is running on your machine.');
    } else {
        console.error('❌ Error with Ollama analysis:', error.response?.data || error.message);
    }
    return null;
  }
};

const resetAnalysis = () => {
    fullTranscript = '';
}

export { analyzeConversation, resetAnalysis };
