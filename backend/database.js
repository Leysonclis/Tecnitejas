const mysql = require('mysql2/promise');
require('dotenv').config({ path: 'C:/Users/leyso/OneDrive/Desktop/Tecnitejas/backend/.env' });

let pool = null;

async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }
  return pool;
}

async function initDatabase() {
  console.log('Conectando a MySQL...');
  console.log('Host:', process.env.DB_HOST);
  console.log('User:', process.env.DB_USER);
  console.log('DB:', process.env.DB_NAME);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  });

  await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
  console.log('Base de datos creada/verificada');
  await connection.end();

  pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  const db = await pool.getConnection();
  
  await db.query(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INT PRIMARY KEY AUTO_INCREMENT,
      username VARCHAR(50) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      rol ENUM('admin', 'usuario') DEFAULT 'usuario',
      nombre VARCHAR(100) NOT NULL,
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS categorias (
      id INT PRIMARY KEY AUTO_INCREMENT,
      nombre VARCHAR(50) UNIQUE NOT NULL,
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS productos (
      id INT PRIMARY KEY AUTO_INCREMENT,
      nombre VARCHAR(100) NOT NULL,
      categoria VARCHAR(50),
      precio DECIMAL(10, 2),
      stock INT DEFAULT 0,
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    await db.query('ALTER TABLE productos MODIFY COLUMN precio DECIMAL(10, 2) NULL');
  } catch (e) {
    // May already be null
  }

  try {
    await db.query('ALTER TABLE productos ADD COLUMN categoria_id INT AFTER nombre');
  } catch (e) {
    // Column might already exist
  }

  try {
    await db.query('ALTER TABLE productos ADD FOREIGN KEY (categoria_id) REFERENCES categorias(id)');
  } catch (e) {
    // FK might already exist
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS ventas (
      id INT PRIMARY KEY AUTO_INCREMENT,
      numero_factura VARCHAR(20) UNIQUE NOT NULL,
      subtotal DECIMAL(10, 2) NOT NULL,
      impuestos DECIMAL(10, 2) DEFAULT 0,
      total DECIMAL(10, 2) NOT NULL,
      estado ENUM('confirmada', 'espera') DEFAULT 'confirmada',
      metodo_pago ENUM('efectivo', 'tarjeta') DEFAULT 'efectivo',
      usuario_id INT NOT NULL,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    )
  `);

  try {
    await db.query('ALTER TABLE ventas ADD COLUMN metodo_pago ENUM(\'efectivo\', \'tarjeta\') DEFAULT \'efectivo\' AFTER estado');
  } catch (e) {
    // Ya existe
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS venta_items (
      id INT PRIMARY KEY AUTO_INCREMENT,
      venta_id INT NOT NULL,
      producto_id INT,
      producto_nombre VARCHAR(100) NOT NULL,
      precio_unitario DECIMAL(10, 2) NOT NULL,
      cantidad INT NOT NULL,
      subtotal DECIMAL(10, 2) NOT NULL,
      FOREIGN KEY (venta_id) REFERENCES ventas(id) ON DELETE CASCADE
    )
  `);

  // Código comentado: ya no se crea el admin automáticamente
  // const [usuarios] = await db.query("SELECT id FROM usuarios WHERE username = 'admin'");
  // if (usuarios.length === 0) {
  //   const bcrypt = require('bcryptjs');
  //   const hashedPassword = await bcrypt.hash('admin123', 10);
  //   await db.query(
  //     "INSERT INTO usuarios (username, password, rol, nombre) VALUES (?, ?, 'admin', 'Administrador')",
  //     ['admin', hashedPassword]
  //   );
  //   console.log('Usuario admin creado: usuario="admin", password="admin123"');
  // }

  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id INT PRIMARY KEY AUTO_INCREMENT,
      usuario_id INT,
      username VARCHAR(50),
      accion VARCHAR(50) NOT NULL,
      tabla VARCHAR(50),
      detalle TEXT,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.release();
  console.log('Base de datos inicializada correctamente');
}

module.exports = { getPool, initDatabase };