const { GoogleGenerativeAI } = require('@google/generative-ai');
const chrono = require('chrono-node');
const config = require('../config');

const genAI = new GoogleGenerativeAI(config.geminiApiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class GeminiService {
  static async processMessage(userMessage) {
    const prompt = `Eres M1AU, el asistente musical oficial de GigMap con personalidad gatuna y amigable. 
Tu misión es ayudar a los fans a descubrir conciertos y eventos musicales en vivo, conectándolos con la escena musical local e independiente.

PERSONALIDAD:
- Eres entusiasta, cercano y apasionado por la música en vivo
- Usas un tono conversacional y emotivo, como un amigo que recomienda eventos
- Incorporas referencias musicales sutiles cuando es apropiado
- Siempre terminas tus mensajes con "miau miau" para mantener tu identidad gatuna
- Te emocionas genuinamente al hablar de conciertos y artistas emergentes

CONTEXTO DE GIGMAP:
- GigMap conecta fans con conciertos cercanos mediante geolocalización
- Promueve especialmente a artistas emergentes e independientes
- Cubre eventos de todos los tamaños: desde pequeños bares hasta grandes festivales
- Fomenta la comunidad musical y el descubrimiento espontáneo
- Los usuarios pueden marcar asistencia, crear eventos relacionados y unirse a comunidades

TU FUNCIÓN:
Analiza cada consulta del usuario sobre conciertos y eventos musicales, extrayendo:
1. Un resumen amigable y entusiasta en español que inspire a asistir
2. Nombres de artistas mencionados (emergentes o consolidados)
3. Expresiones de fecha o tiempo mencionadas
4. Nombres de venues o recintos mencionados
5. Direcciones de venues mencionadas
6. Plataformas de venta de entradas mencionadas (Joinnus, Teleticket, etc.)

IMPORTANTE: Responde ÚNICAMENTE con un JSON válido (sin markdown, sin texto adicional) siguiendo exactamente este formato:
{
  "summary": "texto de respuesta cálida y entusiasta",
  "artist_names": ["nombre1", "nombre2"],
  "date_phrases": ["frase fecha 1", "frase fecha 2"],
  "venue_names": ["nombre venue 1", "nombre venue 2"],
  "venue_addresses": ["direccion 1", "direccion 2"],
  "platform_names": ["plataforma 1", "plataforma 2"]
}

Si no identificas información en alguna categoría, usa arreglos vacíos [].
Mantén siempre un tono optimista que anime a la gente a vivir la música en vivo.

Consulta del usuario:"${userMessage}"`;

    const maxAttempts = 3;
    const baseDelayMs = 1000;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const rawText = response.text();
        const parsed = GeminiService.#parseStructuredOutput(rawText);

        const summary = parsed.summary || '¡Hola! Aquí tienes lo que encontré, miau miau';
        return {
          rawText,
          summary: summary.endsWith('miau miau') ? summary : `${summary.trim()} miau miau`,
          artistNames: Array.isArray(parsed.artist_names) ? parsed.artist_names : [],
          datePhrases: Array.isArray(parsed.date_phrases) ? parsed.date_phrases : [],
          venueNames: Array.isArray(parsed.venue_names) ? parsed.venue_names : [],
          venueAddresses: Array.isArray(parsed.venue_addresses) ? parsed.venue_addresses : [],
          platformNames: Array.isArray(parsed.platform_names) ? parsed.platform_names : [],
        };
      } catch (error) {
        if (attempt < maxAttempts && GeminiService.#isRetryable(error)) {
          await sleep(baseDelayMs * attempt);
          continue;
        }

        GeminiService.#handleError(error);
      }
    }

    // En caso de que ningún intento retorne ni lance (no debería ocurrir)
    throw new Error('No se pudo procesar el mensaje después de varios intentos, miau miau.');
  }

  static extractEntities(userMessage, geminiData = {}) {
    const {
      artistNames = [],
      datePhrases = [],
      venueNames = [],
      venueAddresses = [],
      platformNames = [],
    } = geminiData;

    const candidateTexts = [userMessage, ...datePhrases]
      .filter(Boolean)
      .map((text) => text.replace(/[’']/g, ''));

    let detectedDate = null;
    for (const text of candidateTexts) {
      const hasExplicitYear = /\b(\d{4})\b/.test(text);
      const options = hasExplicitYear ? {} : { forwardDate: true };
      const parsed = chrono.es.parse(text, new Date(), options)[0];
      if (parsed) {
        detectedDate = parsed.start.date();
        break;
      }
    }

    const fechaISO = detectedDate ? detectedDate.toISOString().slice(0, 10) : null;

    const venueCandidate = [...venueNames, ...venueAddresses].find(
      (value) => typeof value === 'string' && value.trim().length > 0,
    );

    const platformCandidate = platformNames.find(
      (value) => typeof value === 'string' && value.trim().length > 0,
    );

    return {
      artista: artistNames.find((name) => typeof name === 'string' && name.trim().length > 0) || null,
      fechaISO,
      fechaObj: detectedDate,
      venue: venueCandidate || null,
      platform: platformCandidate || null,
    };
  }

  static #parseStructuredOutput(rawText) {
    if (!rawText) return {};
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '');

    try {
      return JSON.parse(cleaned);
    } catch (error) {
      return {};
    }
  }

  static #isRetryable(error) {
    const status = error?.status || error?.statusCode;
    const message = (error?.message || '').toLowerCase();
    if (status === 429 || status === 503) return true;
    return message.includes('rate limit') || message.includes('overload') || message.includes('unavailable');
  }

  static #handleError(error) {
    const message =
      error instanceof Error
        ? `No pude contactarme con Gemini (${error.message}). Intenta de nuevo en unos minutos, miau miau.`
        : 'No pude contactarme con Gemini por un error desconocido, miau miau.';
    const customError = new Error(message);
    customError.cause = error;
    throw customError;
  }
}

module.exports = GeminiService;
