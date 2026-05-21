require('dotenv').config({ path: 'C:/Users/leyso/OneDrive/Desktop/Tecnitejas/backend/.env' });

const express = require('express');
const cors = require('cors');
const { initDatabase, getPool } = require('./database');
const authRoutes = require('./routes/auth');
const productoRoutes = require('./routes/productos');
const ventaRoutes = require('./routes/ventas');
const usuarioRoutes = require('./routes/usuarios');
const categoriaRoutes = require('./routes/categorias');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/productos', productoRoutes);
app.use('/api/ventas', ventaRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/categorias', categoriaRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Tecnitejas API running' });
});

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error);
    process.exit(1);
  }
}

startServer();

module.exports = app;