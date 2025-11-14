const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool(config.db);

class Usuario {
  static async findById(id) {
    const query = 'SELECT * FROM usuarios WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findAll() {
    const query = 'SELECT * FROM usuarios';
    const result = await pool.query(query);
    return result.rows;
  }

  // Otros métodos según necesidad
}

module.exports = Usuario;
