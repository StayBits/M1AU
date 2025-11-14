const GeminiService = require('../services/geminiService');
const Concierto = require('../models/Concierto');
const Usuario = require('../models/Usuario');

class ChatController {
  static async handleMessage(req, res) {
    try {
      const { message, userId } = req.body; // Asume que el mensaje viene en el body, y opcional userId

      // Procesar el mensaje con Gemini
      const geminiData = await GeminiService.processMessage(message);

      // Extraer entidades usando mensaje original y datos de Gemini
      const entities = GeminiService.extractEntities(message, geminiData);

      let dbResults = [];
      const filters = {
        artist: entities.artista,
        fechaISO: entities.fechaISO,
        venue: entities.venue,
        platform: entities.platform,
      };

      const hasCustomFilters = Object.values(filters).some(Boolean);
      dbResults = await Concierto.findByFilters(hasCustomFilters ? filters : {});

      const concerts = dbResults.map((c) => {
        const dateObj = c.datehour ? new Date(c.datehour) : null;
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          genre: c.genre,
          status: c.status,
          datehour: c.datehour,
          imageUrl: c.image_url,
          formattedDate: dateObj
            ? dateObj.toLocaleString('es-PE', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : null,
          artist: {
            id: c.user_id,
            name: c.artist_name,
            username: c.artist_username,
          },
          venue: c.venue_id
            ? {
                id: c.venue_id,
                name: c.venue_name,
                address: c.venue_address,
              }
            : null,
          platform: c.platform_id
            ? {
                id: c.platform_id,
                name: c.platform_name,
              }
            : null,
        };
      });

      const usedFilters = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => Boolean(value)),
      );

      const ensureSuffix = (text) =>
        /miau miau$/i.test(text.trim()) ? text.trim() : `${text.trim()} miau miau`;

      let baseMessage = geminiData.summary
        ? geminiData.summary.replace(/miau miau$/i, '').trim()
        : '¡Hola! Aquí tienes la información que encontré.';

      if (concerts.length > 0) {
        const primary = concerts[0];
        const artistLabel = primary.artist?.name || primary.artist?.username || 'el artista anunciado';
        const dateLabel = primary.formattedDate || 'una fecha por confirmar';
        const venueLabel = primary.venue?.name ? ` en ${primary.venue.name}` : '';
        const extra =
          concerts.length === 1
            ? `Encontré 1 concierto para ${artistLabel}: ${primary.title} el ${dateLabel}${venueLabel}.`
            : `Encontré ${concerts.length} conciertos; uno de ellos es ${primary.title} de ${artistLabel} el ${dateLabel}${venueLabel}.`;
        baseMessage = `${baseMessage} ${extra}`.trim();
      }

      let messageText = ensureSuffix(baseMessage);

      if (concerts.length === 0) {
        messageText = 'Lo siento, no encontré conciertos que coincidan con tu consulta, miau miau.';
      }

      res.json({
        message: messageText,
        concerts,
        filters: usedFilters,
        meta: {
          total: concerts.length,
          hasResults: concerts.length > 0,
        },
      });
    } catch (error) {
      console.error(error);
      const friendly =
        error?.message && error.message.includes('Gemini')
          ? error.message
          : 'Ups, tuve un problema al procesar tu mensaje. Intenta nuevamente en un momento, miau miau.';

      const statusCode = error?.message?.includes('Gemini') ? 503 : 500;
      res.status(statusCode).json({ error: friendly });
    }
  }
}

module.exports = ChatController;
