import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect, createContext, useContext } from 'react'
import { NavLink } from 'react-router-dom'
import Login from './pages/Login'
import Productos from './pages/Productos'
import Venta from './pages/Venta'
import Historial from './pages/Historial'
import Usuarios from './pages/Usuarios'
import Categorias from './pages/Categorias'
import Informes from './pages/Informes'
import Auditoria from './pages/Auditoria'

export const AuthContext = createContext(null)
export const CarritoContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

export function useCarrito() {
  return useContext(CarritoContext)
}

function App() {
  const [usuario, setUsuario] = useState(null)
  const [loading, setLoading] = useState(true)
  const [carrito, setCarrito] = useState([])

  useEffect(() => {
    try {
      const token = localStorage.getItem('token')
      const usuarioData = localStorage.getItem('usuario')
      if (token && usuarioData) {
        setUsuario(JSON.parse(usuarioData))
      }
    } catch (err) {
      console.error('Error loading user data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const login = (token, usuarioData) => {
    localStorage.setItem('token', token)
    localStorage.setItem('usuario', JSON.stringify(usuarioData))
    setUsuario(usuarioData)
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('usuario')
    setUsuario(null)
  }

  const actualizarUsuario = (usuarioData) => {
    localStorage.setItem('usuario', JSON.stringify(usuarioData))
    setUsuario(usuarioData)
  }

  if (loading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>Cargando...</div>
  }

  return (
    <AuthContext.Provider value={{ usuario, login, logout, actualizarUsuario }}>
      <CarritoContext.Provider value={{ carrito, setCarrito }}>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={!usuario ? <Login /> : <Navigate to="/" />} />
            <Route path="/" element={usuario ? <Layout /> : <Navigate to="/login" />}>
              <Route index element={usuario?.rol === 'admin' ? <Navigate to="/historial" /> : <Productos />} />
              <Route path="historial" element={<Historial />} />
              <Route path="categorias" element={usuario?.rol === 'admin' ? <Categorias /> : <Navigate to="/" />} />
              <Route path="productos" element={usuario?.rol === 'admin' ? <Productos /> : <Navigate to="/" />} />
              <Route path="venta" element={<Venta />} />
              <Route path="usuarios" element={usuario?.rol === 'admin' ? <Usuarios /> : <Navigate to="/" />} />
              <Route path="informes" element={usuario?.rol === 'admin' ? <Informes /> : <Navigate to="/" />} />
              <Route path="auditoria" element={usuario?.rol === 'admin' ? <Auditoria /> : <Navigate to="/" />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CarritoContext.Provider>
    </AuthContext.Provider>
  )
}

function Layout() {
  const { usuario, logout } = useAuth()
  const { carrito } = useCarrito()
  const isAdmin = usuario?.rol === 'admin'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  
  const getInitials = (nombre) => {
    if (!nombre) return 'U'
    const first = nombre.charAt(0)
    return first.toUpperCase()
  }

  const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen)

  useEffect(() => {
    if (window.innerWidth > 768 && mobileMenuOpen) {
      setMobileMenuOpen(false)
    }
  }, [mobileMenuOpen])

  const navLinkStyle = ({ isActive }) => ({
    padding: '14px 16px',
    borderRadius: 8,
    textDecoration: 'none',
    color: isActive ? 'white' : '#374151',
    background: isActive ? 'var(--primary)' : '#f3f4f6',
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 15
  })

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <img 
            src="/src/assets/logopdf.jpeg" 
            alt="Tecnitejas" 
            style={{ width: 250, objectFit: 'contain' }}
          />
        </div>
        <nav className="sidebar-nav">
          {isAdmin ? (
            <>
              <NavLink 
                to="/historial" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
                </svg>
                Historial
              </NavLink>

              <NavLink 
                to="/categorias" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                </svg>
                Categorías
              </NavLink>

              <NavLink 
                to="/productos" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                end
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
                  <line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg>
                Productos
              </NavLink>

              <NavLink 
                to="/usuarios" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                Usuarios
              </NavLink>
              <NavLink 
                to="/informes" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="20" x2="18" y2="10"/>
                  <line x1="12" y1="20" x2="12" y2="4"/>
                  <line x1="6" y1="20" x2="6" y2="14"/>
                </svg>
                Informes
              </NavLink>
              <NavLink 
                to="/auditoria" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                </svg>
                Auditoría
              </NavLink>
            </>
          ) : (
            <>
              <NavLink 
                to="/productos" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                end
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
                  <line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg>
                Productos
              </NavLink>

              <NavLink 
                to="/venta" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.39-2.1 1.39-1.6 0-2.23-.72-2.32-1.64H8.04c.1 1.7 1.36 2.66 2.86 2.97V19h2.34v-1.67c1.52-.29 2.72-1.16 2.73-2.77-.01-2.2-1.9-2.96-3.66-3.42z"/>
                </svg>
                Venta
                {carrito.length > 0 && (
                  <span style={{
                    marginLeft: 8,
                    background: '#e74c3c',
                    color: 'white',
                    borderRadius: '50%',
                    padding: '2px 8px',
                    fontSize: 12,
                    fontWeight: 'bold'
                  }}>
                    {carrito.length}
                  </span>
                )}
              </NavLink>

              <NavLink 
                to="/historial" 
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
                </svg>
                Historial
              </NavLink>
            </>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">
              {getInitials(usuario?.username)}
            </div>
            <div className="user-details">
              <div className="user-name">{usuario?.username?.charAt(0).toUpperCase() + usuario?.username?.slice(1)}</div>
              <div className="user-role">{usuario?.rol === 'admin' ? 'Administrador' : 'Usuario'}</div>
            </div>
          </div>
          <button className="btn btn-outline btn-block" style={{ padding: '10px 12px', fontSize: 13, marginTop: 12 }} onClick={logout}>
            Cerrar Sesión
          </button>
        </div>
      </aside>
      
      {/* Mobile Menu Button */}
      <button 
        className="mobile-menu-btn"
        onClick={toggleMobileMenu}
        style={{
          display: 'none',
          position: 'fixed',
          top: 10,
          left: 10,
          zIndex: 1000,
          background: 'var(--primary)',
          color: 'white',
          border: 'none',
          borderRadius: 8,
          padding: '10px 12px',
          fontSize: 20,
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
        }}
      >
        ☰
      </button>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div 
          className="mobile-menu-overlay"
          onClick={() => setMobileMenuOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 999
          }}
        />
      )}

      {/* Mobile Menu */}
      <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`} style={{
        display: 'none',
        position: 'fixed',
        top: 0,
        left: 0,
        width: '80%',
        maxWidth: 280,
        height: '100%',
        background: 'white',
        zIndex: 1001,
        boxShadow: '4px 0 12px rgba(0,0,0,0.15)',
        overflowY: 'auto',
        paddingTop: 10
      }}>
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            {isAdmin ? (
              <>
                <NavLink to="/historial" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Historial</NavLink>
                <NavLink to="/categorias" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Categorías</NavLink>
                <NavLink to="/productos" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Productos</NavLink>
                <NavLink to="/usuarios" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Usuarios</NavLink>
                <NavLink to="/informes" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Informes</NavLink>
                <NavLink to="/auditoria" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Auditoría</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/productos" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Productos</NavLink>
                <NavLink to="/venta" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Venta</NavLink>
                <NavLink to="/historial" onClick={() => setMobileMenuOpen(false)} style={navLinkStyle}>Historial</NavLink>
              </>
            )}
          </nav>
          <button 
            onClick={() => { logout(); setMobileMenuOpen(false); }} 
            style={{ 
              width: '100%', 
              padding: '14px 16px',
              background: '#ef4444', 
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginBottom: 20
            }}>
            Cerrar Sesión
          </button>
        </div>
      </div>

      <main className="main-content">
        <Routes>
          <Route index element={isAdmin ? <Navigate to="/historial" /> : <Productos />} />
          <Route path="historial" element={<Historial />} />
          <Route path="categorias" element={isAdmin ? <Categorias /> : <Navigate to="/" />} />
          <Route path="productos" element={<Productos />} />
          <Route path="venta" element={<Venta />} />
          <Route path="usuarios" element={isAdmin ? <Usuarios /> : <Navigate to="/" />} />
          <Route path="informes" element={isAdmin ? <Informes /> : <Navigate to="/" />} />
          <Route path="auditoria" element={isAdmin ? <Auditoria /> : <Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  )
}

export default App