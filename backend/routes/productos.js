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

router.get('/', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const { busqueda, categoria_id, pagina = 1, limite = 12 } = req.query;
    const offset = (pagina - 1) * limite;

    console.log('=== API GET /productos ===');
    console.log('categoria_id received:', categoria_id);
    
    let conditions = [];
    let params = [];

    if (busqueda) {
      conditions.push('(p.nombre LIKE ? OR c.nombre LIKE ?)');
      params.push(`%${busqueda}%`, `%${busqueda}%`);
    }

    if (categoria_id) {
      conditions.push('p.categoria_id = ?');
      console.log('Adding condition: p.categoria_id = ? with param:', categoria_id);
      params.push(categoria_id);
    }

    let whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
    console.log('whereClause:', whereClause);
    console.log('params:', params);
    
    const countQuery = `SELECT COUNT(*) as total FROM productos p LEFT JOIN categorias c ON p.categoria_id = c.id ${whereClause}`;
    console.log('countQuery:', countQuery);
    const [countResult] = await pool.query(countQuery, params);
    console.log('total productos:', countResult[0].total);

    let query = `
      SELECT p.*, c.nombre as categoria_nombre 
      FROM productos p 
      LEFT JOIN categorias c ON p.categoria_id = c.id
      ${whereClause}
      ORDER BY p.fecha_creacion DESC
      LIMIT ? OFFSET ?
    `;

    const [productos] = await pool.query(query, [...params, parseInt(limite), parseInt(offset)]);
    console.log('productos returned:', productos.length);
    
    res.json({ productos, total: countResult[0].total, pagina: parseInt(pagina), limite: parseInt(limite) });
  } catch (error) {
    console.error('Error al obtener productos:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const [productos] = await pool.query(
      `SELECT p.*, c.nombre as categoria_nombre 
       FROM productos p 
       LEFT JOIN categorias c ON p.categoria_id = c.id
       WHERE p.id = ?`, 
      [req.params.id]
    );
    if (productos.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }
    res.json(productos[0]);
  } catch (error) {
    console.error('Error al obtener producto:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  try {
    if (req.usuario.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo admins pueden crear productos' });
    }
    const pool = await getPool();
    const { nombre, categoria_id, stock } = req.body;

    if (!nombre) {
      return res.status(400).json({ error: 'Nombre requerido' });
    }

    if (!categoria_id) {
      return res.status(400).json({ error: 'Categoría requerida' });
    }

    const [result] = await pool.query(
      'INSERT INTO productos (nombre, categoria_id, stock) VALUES (?, ?, ?)',
      [nombre, categoria_id, stock || 0]
    );

    await logAudit(pool, req.usuario.id, req.usuario.username, 'crear', 'productos', `Creó producto: ${nombre}`);

    const [productos] = await pool.query('SELECT * FROM productos WHERE id = ?', [result.insertId]);
    res.status(201).json(productos[0]);
  } catch (error) {
    console.error('Error al crear producto:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.put('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.usuario.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo admins pueden editar productos' });
    }
    const pool = await getPool();
    const { nombre, categoria_id, stock } = req.body;
    const { id } = req.params;

    console.log('PUT productos/:id - body:', req.body);
    console.log('categoria_id type:', typeof categoria_id, 'value:', categoria_id);

    if (!nombre) {
      return res.status(400).json({ error: 'Nombre requerido' });
    }

    if (!categoria_id) {
      return res.status(400).json({ error: 'Categoría requerida' });
    }

    const categoriaIdNum = parseInt(categoria_id);
    console.log('categoriaIdNum:', categoriaIdNum);

    // Obtener nombre actual antes de actualizar
    const [productoActual] = await pool.query('SELECT nombre FROM productos WHERE id = ?', [id]);

    await pool.query(
      'UPDATE productos SET nombre = ?, categoria_id = ?, stock = ? WHERE id = ?',
      [nombre, categoriaIdNum, stock, id]
    );

    await logAudit(pool, req.usuario.id, req.usuario.username, 'actualizar', 'productos', `Editó producto: ${productoActual[0]?.nombre || 'ID ' + id}`);

    const [productos] = await pool.query(
      `SELECT p.*, c.nombre as categoria_nombre 
       FROM productos p 
       LEFT JOIN categorias c ON p.categoria_id = c.id
       WHERE p.id = ?`, 
      [id]
    );
    res.json(productos[0]);
  } catch (error) {
    console.error('Error al actualizar producto:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.usuario.rol !== 'admin') {
      return res.status(403).json({ error: 'Solo admins pueden eliminar productos' });
    }
    const pool = await getPool();
    const [producto] = await pool.query('SELECT nombre FROM productos WHERE id = ?', [req.params.id]);
    await pool.query('DELETE FROM productos WHERE id = ?', [req.params.id]);
    await logAudit(pool, req.usuario.id, req.usuario.username, 'eliminar', 'productos', `Eliminó producto: ${producto[0]?.nombre || 'ID ' + req.params.id}`);
    res.json({ message: 'Producto eliminado' });
  } catch (error) {
    console.error('Error al eliminar producto:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;