const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool(config.db);

const baseSelect = `
  SELECT
    c.id,
    c.title,
    c.description,
    c.genre,
    c.status,
    c.datehour,
    c.image_url,
    c.platform_id,
    c.venue_id,
    c.user_id,
    c.created_at,
    c.updated_at,
    u.name AS artist_name,
    u.username AS artist_username,
    v.name AS venue_name,
    v.direccion AS venue_address,
    p.name AS platform_name
  FROM concerts c
  JOIN users u ON u.id = c.user_id
  LEFT JOIN venues v ON v.id = c.venue_id
  LEFT JOIN platforms p ON p.id = c.platform_id
`;

class Concierto {
  static async findByArtista(artista) {
    return this.findByFilters({ artist: artista });
  }

  static async findByFecha(fechaISO) {
    return this.findByFilters({ fechaISO });
  }

  static async findByArtistaYFecha(artista, fechaISO) {
    return this.findByFilters({ artist: artista, fechaISO });
  }

  static async findByFilters({ artist, fechaISO, venue, platform } = {}) {
    const { query, values } = this.#buildFilterQuery({ artist, fechaISO, venue, platform });
    const result = await pool.query(query, values);
    return result.rows;
  }

  static #buildFilterQuery({ artist, fechaISO, venue, platform } = {}) {
    const conditions = [`u.role = 'ARTIST'`];
    const values = [];
    let index = 1;

    if (artist) {
      conditions.push(`((u.name IS NOT NULL AND u.name ILIKE $${index}) OR u.username ILIKE $${index})`);
      values.push(`%${artist}%`);
      index += 1;
    }

    if (fechaISO) {
      conditions.push(`DATE(c.datehour) = $${index}`);
      values.push(fechaISO);
      index += 1;
    }

    if (venue) {
      conditions.push(`((v.name IS NOT NULL AND v.name ILIKE $${index}) OR (v.direccion IS NOT NULL AND v.direccion ILIKE $${index}))`);
      values.push(`%${venue}%`);
      index += 1;
    }

    if (platform) {
      conditions.push(`p.name ILIKE $${index}`);
      values.push(`%${platform}%`);
      index += 1;
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `${baseSelect}
    ${whereClause}
    ORDER BY c.datehour ASC`;

    return { query, values };
  }

  // Método general para consultas complejas (placeholder)
  static async search(queryText) {
    return this.findByFilters({});
  }
}

module.exports = Concierto;
