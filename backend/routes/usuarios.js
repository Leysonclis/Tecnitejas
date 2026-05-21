const express = require('express');
const bcrypt = require('bcryptjs');
const { getPool } = require('../database');
const jwt = require('jsonwebtoken');

const router = express.Router();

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

async function logAudit(pool, usuarioId, username, accion, tabla, detalle) {
  await pool.query(
    'INSERT INTO audit_log (usuario_id, username, accion, tabla, detalle) VALUES (?, ?, ?, ?, ?)',
    [usuarioId, username, accion, tabla, detalle]
  );
}

router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const [usuarios] = await pool.query(
      'SELECT id, username, rol, fecha_creacion FROM usuarios ORDER BY fecha_creacion DESC'
    );
    res.json(usuarios);
  } catch (error) {
    console.error('Error al obtener usuarios:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const { username, password, rol } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    const [existente] = await pool.query('SELECT id FROM usuarios WHERE username = ?', [username]);
    if (existente.length > 0) {
      return res.status(400).json({ error: 'El usuario ya existe' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      'INSERT INTO usuarios (username, password, rol, nombre) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, rol || 'usuario', username]
    );

    await logAudit(pool, req.usuario.id, req.usuario.username, 'crear', 'usuarios', `Creó usuario: ${username}`);

    res.status(201).json({ message: 'Usuario creado', id: result.insertId });
  } catch (error) {
    console.error('Error al crear usuario:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const { username, rol, password } = req.body;
    const { id } = req.params;
    console.log('PUT /usuarios/:id - body:', req.body);

    if (username) {
      const [existente] = await pool.query('SELECT id FROM usuarios WHERE username = ? AND id != ?', [username, id]);
      if (existente.length > 0) {
        return res.status(400).json({ error: 'El usuario ya existe' });
      }
    }

    if (password) {
      console.log('Actualizando contraseña para usuario:', id);
      const hashedPassword = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE usuarios SET username = ?, rol = ?, password = ? WHERE id = ?',
        [username, rol, hashedPassword, id]
      );
      await logAudit(pool, req.usuario.id, req.usuario.username, 'actualizar', 'usuarios', `Cambió contraseña usuario ID: ${id}`);
    } else {
      await pool.query(
        'UPDATE usuarios SET username = ?, rol = ? WHERE id = ?',
        [username, rol, id]
      );
      await logAudit(pool, req.usuario.id, req.usuario.username, 'actualizar', 'usuarios', `Editó usuario ID: ${id}`);
    }

    res.json({ message: 'Usuario actualizado' });
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;

    if (parseInt(id) === req.usuario.id) {
      return res.status(400).json({ error: 'No puedes eliminarte a ti mismo' });
    }

    const [usuarioEliminado] = await pool.query('SELECT username FROM usuarios WHERE id = ?', [id]);

    await connection.beginTransaction();
    
    await connection.query('DELETE FROM venta_items WHERE venta_id IN (SELECT id FROM ventas WHERE usuario_id = ?)', [id]);
    await connection.query('DELETE FROM ventas WHERE usuario_id = ?', [id]);
    await connection.query('DELETE FROM usuarios WHERE id = ?', [id]);
    
    await connection.commit();

    await logAudit(pool, req.usuario.id, req.usuario.username, 'eliminar', 'usuarios', `Eliminó usuario: ${usuarioEliminado[0]?.username}`);

    res.json({ message: 'Usuario eliminado' });
  } catch (error) {
    await connection.rollback();
    console.error('Error al eliminar usuario:', error);
    res.status(500).json({ error: 'Error del servidor' });
  } finally {
    connection.release();
  }
});

router.get('/audit', authenticateToken, requireAdmin, async (req, res) => {
  const pool = await getPool();
  try {
    const limite = parseInt(req.query.limite) || 100;
    const [logs] = await pool.query(
      `SELECT * FROM audit_log ORDER BY fecha DESC LIMIT ${limite}`
    );
    res.json(logs);
  } catch (error) {
    console.error('Error al obtener audit:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;