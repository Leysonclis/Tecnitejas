const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool } = require('../database');

const router = express.Router();

async function logAudit(pool, usuarioId, username, accion, tabla, detalle) {
  await pool.query(
    'INSERT INTO audit_log (usuario_id, username, accion, tabla, detalle) VALUES (?, ?, ?, ?, ?)',
    [usuarioId, username, accion, tabla, detalle]
  );
}

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const pool = await getPool();
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    const [usuarios] = await pool.query(
      'SELECT id, username, password, rol, nombre FROM usuarios WHERE username = ?',
      [username]
    );

    if (usuarios.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario = usuarios[0];
    const validPassword = await bcrypt.compare(password, usuario.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: usuario.id, username: usuario.username, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    await logAudit(pool, usuario.id, usuario.username, 'login', 'usuarios', 'Inicio de sesión');

    res.json({
      token,
      usuario: {
        id: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
        nombre: usuario.nombre
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/verify', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'No autorizado' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const pool = await getPool();

    const [usuarios] = await pool.query(
      'SELECT id, username, rol, nombre FROM usuarios WHERE id = ?',
      [decoded.id]
    );

    if (usuarios.length === 0) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    res.json({ usuario: usuarios[0] });
  } catch (error) {
    res.status(401).json({ error: 'Token inválido' });
  }
});

module.exports = router;