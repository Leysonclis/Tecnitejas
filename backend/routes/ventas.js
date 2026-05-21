const express = require('express');
const { getPool } = require('../database');
const jwt = require('jsonwebtoken');
const PDFDocument = require('pdfkit');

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

async function getNextNumeroFactura(pool) {
  const year = new Date().getFullYear();
  const [result] = await pool.query(
    "SELECT COUNT(*) as count FROM ventas WHERE YEAR(fecha) = ?",
    [year]
  );
  const num = (result[0].count + 1).toString().padStart(5, '0');
  return `FAC-${year}-${num}`;
}

router.post('/espera', authenticateToken, async (req, res) => {
  const pool = await getPool();
  try {
    const { items, metodoPago } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Items requeridos' });
    }
    const itemsSinPrecio = items.filter(item => !item.precio_unitario || item.precio_unitario <= 0);
    if (itemsSinPrecio.length > 0) {
      return res.status(400).json({ error: 'Todos los productos deben tener un precio mayor a 0' });
    }
    const subtotal = items.reduce((sum, item) => sum + (item.precio_unitario * item.cantidad), 0);
    const numeroEspera = `ESP-${Date.now()}`;
    const metodo = metodoPago || 'efectivo';
    
    const [result] = await pool.query(
      'INSERT INTO ventas (numero_factura, subtotal, impuestos, total, estado, metodo_pago, usuario_id) VALUES (?, ?, 0, ?, ?, ?, ?)',
      [numeroEspera, subtotal, subtotal, 'espera', metodo, req.usuario.id]
    );
    const ventaId = result.insertId;
    for (const item of items) {
      await pool.query(
        'INSERT INTO venta_items (venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal) VALUES (?, ?, ?, ?, ?, ?)',
        [ventaId, item.producto_id || null, item.producto_nombre, item.precio_unitario, item.cantidad, item.precio_unitario * item.cantidad]
      );
    }
    res.status(201).json({ message: 'Venta guardada en espera', ventaId });
  } catch (error) {
    console.error('Error al guardar venta en espera:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const { fechaInicio, fechaFin } = req.query;
    console.log('GET /ventas - fechaInicio:', fechaInicio, 'fechaFin:', fechaFin);
    
    let query = `
      SELECT v.*, u.username as usuario_nombre 
      FROM ventas v 
      JOIN usuarios u ON v.usuario_id = u.id
      WHERE v.estado = 'confirmada'
    `;
    let params = [];

    if (fechaInicio && fechaFin) {
      query += ' AND DATE(v.fecha) BETWEEN ? AND ?';
      params = [fechaInicio, fechaFin];
    } else if (fechaInicio) {
      query += ' AND DATE(v.fecha) = ?';
      params = [fechaInicio];
    }

    const [ventas] = await pool.query(query + ' ORDER BY v.fecha DESC', params);
    res.json(ventas);
  } catch (error) {
    console.error('Error al obtener ventas:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/pendientes', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const [ventas] = await pool.query(`
      SELECT v.*, u.username as usuario_nombre 
      FROM ventas v 
      JOIN usuarios u ON v.usuario_id = u.id
      WHERE v.estado = 'espera'
      ORDER BY v.fecha DESC
    `);
    res.json(ventas);
  } catch (error) {
    console.error('Error al obtener ventas pendientes:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/pendientes/contar', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const [result] = await pool.query("SELECT COUNT(*) as total FROM ventas WHERE estado = 'espera'");
    res.json({ total: result[0].total });
  } catch (error) {
    console.error('Error al contar pendientes:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.put('/:id/confirmar', authenticateToken, async (req, res) => {
  const pool = await getPool();
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;
    console.log('Confirmando venta:', id)
    
    await connection.beginTransaction();
    
    const [items] = await connection.query('SELECT * FROM venta_items WHERE venta_id = ?', [id]);
    console.log('Items encontrados:', items.length)
    
    for (const item of items) {
      console.log('Descontando stock: producto_id=', item.producto_id, 'cantidad=', item.cantidad)
      if (item.producto_id) {
        await connection.query(
          'UPDATE productos SET stock = stock - ? WHERE id = ?',
          [item.cantidad, item.producto_id]
        );
      }
    }
    
    await connection.query('UPDATE ventas SET estado = ? WHERE id = ?', ['confirmada', id]);
    
    await connection.commit();
    
    const [venta] = await pool.query('SELECT * FROM ventas WHERE id = ?', [id]);
    res.json(venta[0]);
  } catch (error) {
    await connection.rollback();
    console.error('Error al confirmar venta:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const { id } = req.params;
    
    await pool.query('DELETE FROM venta_items WHERE venta_id = ?', [id]);
    await pool.query('DELETE FROM ventas WHERE id = ?', [id]);
    
    res.json({ message: 'Venta eliminada' });
  } catch (error) {
    console.error('Error al eliminar venta:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const [ventas] = await pool.query(
      `SELECT v.*, u.username as usuario_nombre 
       FROM ventas v 
       JOIN usuarios u ON v.usuario_id = u.id 
       WHERE v.id = ?`,
      [req.params.id]
    );

    if (ventas.length === 0) {
      return res.status(404).json({ error: 'Venta no encontrada' });
    }

    const [items] = await pool.query(
      'SELECT * FROM venta_items WHERE venta_id = ?',
      [req.params.id]
    );

    res.json({ ...ventas[0], items });
  } catch (error) {
    console.error('Error al obtener venta:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  const pool = await getPool();
  const connection = await pool.getConnection();
  try {
    const { items, estado, metodoPago } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Items requeridos' });
    }

    const itemsSinPrecio = items.filter(item => !item.precio_unitario || item.precio_unitario <= 0);
    if (itemsSinPrecio.length > 0) {
      return res.status(400).json({ error: 'Todos los productos deben tener un precio mayor a 0' });
    }

    await connection.beginTransaction();

    const subtotal = items.reduce((sum, item) => sum + (item.precio_unitario * item.cantidad), 0);
    const total = subtotal;
    const numeroFactura = await getNextNumeroFactura(pool);
    const metodo = metodoPago || 'efectivo';

    const [result] = await connection.query(
      'INSERT INTO ventas (numero_factura, subtotal, impuestos, total, estado, metodo_pago, usuario_id) VALUES (?, ?, 0, ?, ?, ?, ?)',
      [numeroFactura, subtotal, total, estado || 'confirmada', metodo, req.usuario.id]
    );

    const ventaId = result.insertId;

    for (const item of items) {
      console.log('Procesando item:', item)
      await connection.query(
        'INSERT INTO venta_items (venta_id, producto_id, producto_nombre, precio_unitario, cantidad, subtotal) VALUES (?, ?, ?, ?, ?, ?)',
        [ventaId, item.producto_id || null, item.producto_nombre, item.precio_unitario, item.cantidad, item.precio_unitario * item.cantidad]
      );
      
      if ((estado || 'confirmada') === 'confirmada' && item.producto_id) {
        console.log('Descontando stock: producto_id=', item.producto_id, 'cantidad=', item.cantidad)
        await connection.query(
          'UPDATE productos SET stock = stock - ? WHERE id = ?',
          [item.cantidad, item.producto_id]
        );
      } else {
        console.log('NO se descontó stock. Estado:', estado, 'producto_id:', item.producto_id)
      }
    }

    await connection.commit();

    const [venta] = await pool.query('SELECT * FROM ventas WHERE id = ?', [ventaId]);
    res.status(201).json(venta[0]);
  } catch (error) {
    await connection.rollback();
    console.error('Error al crear venta:', error);
    res.status(500).json({ error: 'Error del servidor' });
  } finally {
    connection.release();
  }
});

router.get('/informe/ultimos-dias', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    
    const [ventas] = await pool.query(`
      SELECT DATE(fecha) as fecha, SUM(total) as total
      FROM ventas
      WHERE estado = 'confirmada' AND fecha >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(fecha)
      ORDER BY fecha ASC
    `);

    const ultimos8Dias = [];
    for (let i = 7; i >= 0; i--) {
      const fecha = new Date();
      fecha.setDate(fecha.getDate() - i);
      const fechaLocal = fecha.toLocaleDateString('en-CA');
      const ventaDelDia = ventas.find(v => {
        const vFecha = v.fecha instanceof Date ? v.fecha.toISOString().split('T')[0] : new Date(v.fecha).toISOString().split('T')[0];
        return vFecha === fechaLocal;
      });
      
      ultimos8Dias.push({
        fecha: fecha.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }),
        total: ventaDelDia ? parseFloat(ventaDelDia.total) : 0
      });
    }
    
    console.log('Informe ultimos dias:', ultimos8Dias);
    res.json(ultimos8Dias);
  } catch (error) {
    console.error('Error al obtener informe:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

router.get('/export/pdf', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const { fecha } = req.query;
    let query = `
      SELECT v.*, u.username as usuario_nombre 
      FROM ventas v 
      JOIN usuarios u ON v.usuario_id = u.id
      WHERE v.estado = 'confirmada'
    `;
    let params = [];

    const fechaActual = fecha || new Date().toLocaleDateString('en-CA');
    
    if (fecha) {
      query += ' AND DATE(v.fecha) = ?';
      params = [fecha];
    } else {
      query += ' AND DATE(v.fecha) = ?';
      params = [fechaActual];
    }

    query += ' ORDER BY v.fecha DESC';

    const [ventas] = await pool.query(query, params);

    const doc = new PDFDocument({ margin: 50, size: 'A4', info: { Title: 'Reporte de Ventas' } });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=ventas_${fecha || 'hoy'}.pdf`);

    doc.pipe(res);

    const horaActual = new Date().toLocaleTimeString();

    doc.image('C:/Users/leyso/OneDrive/Desktop/Tecnitejas/logopdf.jpeg', 200, 50, { width: 150 });
    doc.moveDown(2);

    doc.fontSize(12).fillColor('black');
    doc.text(`Fecha: ${fechaActual}`);
    doc.text(`Hora: ${horaActual}`);
    doc.moveDown(2);

    doc.moveTo(50, doc.y).lineTo(530, doc.y).stroke('#333');
    doc.moveDown(2);

    doc.fontSize(14).fillColor('black').text('Ventas del día');
    doc.moveDown(2);

    let ventasTarjeta = 0;
    let ventasEfectivo = 0;

    for (const venta of ventas) {
      const total = parseFloat(venta.total);
      if (venta.metodo_pago === 'tarjeta') {
        ventasTarjeta += total;
      } else {
        ventasEfectivo += total;
      }
    }

    const totalDia = ventasTarjeta + ventasEfectivo;

    const tableTop = doc.y;
    const tableWidth = 300;
    const rowHeight = 25;
    const centerX = (595 - tableWidth) / 2;
    const col1X = centerX;
    const col2X = centerX + 185;

    doc.fontSize(10).fillColor('black');
    doc.rect(centerX, tableTop, tableWidth, rowHeight).stroke('#333');
    doc.text('Ventas en efectivo', centerX + 5, tableTop + 8);
    doc.text(`$${ventasEfectivo.toFixed(2)}`, centerX + 185, tableTop + 8);
    
    doc.rect(centerX, tableTop + rowHeight, tableWidth, rowHeight).stroke('#333');
    doc.text('Ventas con tarjeta', centerX + 5, tableTop + rowHeight + 8);
    doc.text(`$${ventasTarjeta.toFixed(2)}`, centerX + 185, tableTop + rowHeight + 8);
    
    doc.rect(centerX, tableTop + rowHeight * 2, tableWidth, rowHeight).stroke('#333');
    doc.fontSize(11).text('Total', centerX + 5, tableTop + rowHeight * 2 + 7);
    doc.text(`$${totalDia.toFixed(2)}`, centerX + 185, tableTop + rowHeight * 2 + 7);

    doc.moveDown(3);

    doc.fontSize(8).fillColor('gray').text('Documento generado por el sistema de punto de venta Tecnitejas', centerX, doc.y, { align: 'center', width: tableWidth });

    doc.end();
  } catch (error) {
    console.error('Error al generar PDF:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

module.exports = router;