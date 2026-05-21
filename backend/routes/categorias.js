const express = require('express');
const { getPool } = require('../database');
const jwt = require('jsonwebtoken');

const router = express.Router();

async function logAudit(pool, usuarioId, username, accion, tabla, detalle) {
  await pool.query(
    'INSERT INTO audit_log (usuario_id, username, accion, tabla, detalle) VALUES (?, ?, ?, ?, ?)',
    [usuarioId, username, accion, tabla, detalle]
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No autorizado' });
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
}

function requireAdmin(req, res, next) {
  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }
  next();
}

router.get('/', authenticateToken, async (req, res) => {
  const pool = await getPool();
  try {
    const [categorias] = await pool.query('SELECT * FROM categorias ORDER BY nombre');
    res.json(categorias);
  } catch (error) {
    console.error('Error al obtener categorías:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const { nombre } = req.body;
    if (!nombre) {
      return res.status(400).json({ error: 'Nombre requerido' });
    }

    const [existente] = await pool.query('SELECT id FROM categorias WHERE nombre = ?', [nombre]);
    if (existente.length > 0) {
      return res.status(400).json({ error: 'La categoría ya existe' });
    }

    const [result] = await pool.query('INSERT INTO categorias (nombre) VALUES (?)', [nombre]);
    await logAudit(pool, req.usuario.id, req.usuario.username, 'crear', 'categorias', `Creó categoría: ${nombre}`);
    res.status(201).json({ id: result.insertId, nombre });
  } catch (error) {
    console.error('Error al crear categoría:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const { nombre } = req.body;
    const { id } = req.params;

    if (!nombre) {
      return res.status(400).json({ error: 'Nombre requerido' });
    }

    const [existente] = await pool.query('SELECT id FROM categorias WHERE nombre = ? AND id != ?', [nombre, id]);
    if (existente.length > 0) {
      return res.status(400).json({ error: 'La categoría ya existe' });
    }

    await pool.query('UPDATE categorias SET nombre = ? WHERE id = ?', [nombre, id]);
    await logAudit(pool, req.usuario.id, req.usuario.username, 'actualizar', 'categorias', `Editó categoría ID: ${id}`);
    res.json({ message: 'Categoría actualizada' });
  } catch (error) {
    console.error('Error al actualizar categoría:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const { id } = req.params;

    const [categoria] = await pool.query('SELECT nombre FROM categorias WHERE id = ?', [id]);
    await pool.query('UPDATE productos SET categoria_id = NULL WHERE categoria_id = ?', [id]);
    await pool.query('DELETE FROM categorias WHERE id = ?', [id]);
    await logAudit(pool, req.usuario.id, req.usuario.username, 'eliminar', 'categorias', `Eliminó categoría: ${categoria[0]?.nombre || 'ID ' + id}`);
    res.json({ message: 'Categoría eliminada' });
  } catch (error) {
    console.error('Error al eliminar categoría:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;