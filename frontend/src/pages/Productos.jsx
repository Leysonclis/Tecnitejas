import { useState, useEffect } from 'react'
import ConfirmModal from '../components/ConfirmModal'
import { useCarrito } from '../App'
import Toast from '../components/Toast'

export default function Productos() {
  const { carrito, setCarrito } = useCarrito()
  const formatTitleCase = (text) => {
    if (!text) return ''
    return text.toLowerCase().replace(/(?:^|\s)\w/g, (c) => c.toUpperCase())
  }

  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const limite = 12
  const [modalOpen, setModalOpen] = useState(false)
  const [toast, setToast] = useState({ visible: false, message: '' })
  const [modalCategoriaOpen, setModalCategoriaOpen] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState({ nombre: '', categoria_id: '', stock: '' })
  const [nuevaCategoria, setNuevaCategoria] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, nombre: '' })

  useEffect(() => {
    setPagina(1)
  }, [busqueda, categoriaFiltro])

  useEffect(() => {
    fetchCategorias()
    fetchProductos()
  }, [])

  useEffect(() => {
    const handleStockUpdate = () => {
      try {
        fetchProductos()
      } catch (err) {
        console.error('Error in stock update:', err)
      }
    }
    
    window.addEventListener('stockActualizado', handleStockUpdate)
    
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        try {
          fetchProductos()
        } catch (err) {
          console.error('Error in visibility change:', err)
        }
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      window.removeEventListener('stockActualizado', handleStockUpdate)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    fetchProductos()
  }, [busqueda, categoriaFiltro, pagina])

  const fetchProductos = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        setProductos([])
        setTotal(0)
        return
      }
      
      const params = new URLSearchParams()
      if (busqueda) params.append('busqueda', busqueda)
      if (categoriaFiltro) params.append('categoria_id', categoriaFiltro)
      params.append('pagina', pagina.toString())
      params.append('limite', '12')
      
      const res = await fetch(`/api/productos?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (!res.ok) {
        setProductos([])
        setTotal(0)
        return
      }
      
      const data = await res.json()
      if (Array.isArray(data)) {
        setProductos(data)
        setTotal(data.length)
      } else {
        setProductos(data.productos || [])
        setTotal(data.total || 0)
      }
    } catch (err) {
      console.error(err)
      setProductos([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  const fetchCategorias = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/categorias', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        setCategorias(data)
      } else {
        setCategorias([])
      }
    } catch (err) {
      console.error(err)
      setCategorias([])
    }
  }

  const openModal = (producto = null) => {
    if (producto) {
      setEditando(producto)
      setForm({ 
        nombre: producto.nombre, 
        categoria_id: producto.categoria_id || '', 
        precio: producto.precio, 
        stock: producto.stock || 0 
      })
    } else {
      setEditando(null)
      setForm({ nombre: '', categoria_id: '', stock: '' })
    }
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditando(null)
    setForm({ nombre: '', categoria_id: '', stock: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const token = localStorage.getItem('token')
    
    if (!form.categoria_id) {
      alert('Por favor selecciona una categoría')
      return
    }
    
    try {
      const res = await fetch(
        editando ? `/api/productos/${editando.id}` : '/api/productos',
        {
          method: editando ? 'PUT' : 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            nombre: formatTitleCase(form.nombre),
            categoria_id: form.categoria_id === '' ? null : form.categoria_id,
            stock: form.stock || 0
          })
        }
      )
      
      if (res.ok) {
        closeModal()
        fetchProductos()
      } else {
        const data = await res.json()
        alert(data.error || 'Error al guardar producto')
      }
    } catch (err) {
      console.error(err)
    }
  }

  const eliminarProducto = async (id) => {
    const token = localStorage.getItem('token')
    try {
      await fetch(`/api/productos/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchProductos()
    } catch (err) {
      console.error(err)
    }
  }

  const openDeleteModal = (id, nombre) => {
    setDeleteModal({ open: true, id, nombre })
  }

  const handleConfirmDelete = () => {
    eliminarProducto(deleteModal.id)
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  const handleCancelDelete = () => {
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  const crearCategoria = async (e) => {
    e.preventDefault()
    if (!nuevaCategoria.trim()) return
    const token = localStorage.getItem('token')
    
    try {
      await fetch('/api/categorias', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ nombre: nuevaCategoria })
      })
      setNuevaCategoria('')
      setModalCategoriaOpen(false)
      fetchCategorias()
    } catch (err) {
      console.error(err)
    }
  }

  const eliminarCategoria = async (id) => {
    if (!confirm('¿Eliminar categoría? Los productos se quedan sin categoría.')) return
    const token = localStorage.getItem('token')
    
    try {
      await fetch(`/api/categorias/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      fetchCategorias()
    } catch (err) {
      console.error(err)
    }
  }

  const isAdmin = () => {
    const u = JSON.parse(localStorage.getItem('usuario') || '{}')
    return u.rol === 'admin'
  }

  const getCategoriaNombre = (id) => {
    const cat = categorias.find(c => c.id == id)
    return cat ? cat.nombre : 'Sin categoría'
  }

  const agregarAlCarrito = (producto) => {
    const existente = carrito.find(item => item.producto_id === producto.id)
    const cantidadEnCarrito = existente ? existente.cantidad : 0
    const stockDisponible = Number(producto.stock) || 0
    
    if (cantidadEnCarrito >= stockDisponible) {
      setToast({ visible: true, message: `Stock máximo alcanzado (${stockDisponible})`, type: 'warning' })
      return
    }
    
    if (existente) {
      setCarrito(carrito.map(item => 
        item.producto_id === producto.id 
          ? { ...item, cantidad: item.cantidad + 1, subtotal: (item.cantidad + 1) * parseFloat(item.precio_unitario) }
          : item
      ))
    } else {
      setCarrito([...carrito, {
        producto_id: producto.id,
        producto_nombre: producto.nombre,
        precio_unitario: parseFloat(producto.precio) || 0,
        cantidad: 1,
        subtotal: parseFloat(producto.precio) || 0
      }])
    }
    setToast({ visible: true, message: `${producto.nombre} añadido` })
  }

  const hideToast = () => setToast({ visible: false, message: '' })

  return (
    <>
      <header className="page-header">
        <h1>Productos</h1>
        {isAdmin() && (
          <button className="btn btn-primary" onClick={() => openModal()}>
            + Nuevo Producto
          </button>
        )}
      </header>

      <div className="page-content">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
          <div className="search-bar" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--text-muted)' }}>
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              type="text"
              className="input"
              placeholder="Buscar productos..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{ flex: 1 }}
            />
          </div>
          <select
            className="select"
            style={{ width: '100%' }}
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categorias.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.nombre}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div>Cargando...</div>
        ) : productos.length === 0 ? (
          <div className="empty-state">
            <h3>No hay productos</h3>
            <p>Añade tu primer producto</p>
          </div>
        ) : (
          <>
            <div className="productos-grid">
              {productos.map((producto) => (
                <div key={producto.id} className="producto-card" style={{
                  position: 'relative',
                  opacity: (producto.stock || 0) === 0 && !isAdmin() ? 0.5 : 1, 
                  background: (producto.stock || 0) === 0 && isAdmin() ? '#d1d5db' : (producto.stock || 0) === 0 ? '#f3f4f6' : 'white'
                }}>
                  {(producto.stock || 0) === 0 && (
                    <div style={{
                      position: 'absolute',
                      top: 20,
                      right: -15,
                      background: '#dc2626',
                      color: 'white',
                      padding: '4px 16px',
                      fontSize: 10,
                      fontWeight: 'bold',
                      transform: 'rotate(45deg)',
                      zIndex: 10,
                      boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                      letterSpacing: 1
                    }}>
                      AGOTADO
                    </div>
                  )}
                  <div className="header">
                    <div>
                      <h3>{producto.nombre}</h3>
                      <span className="categoria">{getCategoriaNombre(producto.categoria_id)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span className="stock">
                      Stock: {producto.stock || 0}
                      {(producto.stock || 0) > 0 && (producto.stock || 0) <= 3 && (
                        <span style={{ marginLeft: 6, color: '#dc2626', fontWeight: 'bold' }}>⚠️</span>
                      )}
                    </span>
                    {!isAdmin() && (
                      <button 
                        className="btn btn-primary btn-sm" 
                        style={{
                          padding: '7px 13px', 
                          fontSize: 13,
                          opacity: (producto.stock || 0) === 0 ? 0.5 : 1,
                          pointerEvents: (producto.stock || 0) === 0 ? 'none' : 'auto'
                        }}
                        disabled={(producto.stock || 0) === 0}
                        onClick={() => agregarAlCarrito(producto)}
                      >
                        + Añadir
                      </button>
                    )}
                  </div>
                  {isAdmin() && (
                    <div className="actions">
                      <button 
                        className="btn btn-outline btn-sm" 
                        style={{
                          background: (producto.stock || 0) === 0 ? '#3b82f6' : undefined,
                          borderColor: (producto.stock || 0) === 0 ? '#3b82f6' : undefined,
                          color: (producto.stock || 0) === 0 ? 'white' : undefined
                        }}
                        onClick={() => openModal(producto)}
                      >
                        {(producto.stock || 0) === 0 ? 'Añadir Stock' : 'Editar'}
                      </button>
                      <button 
                        className="btn btn-danger btn-sm" 
                        style={{
                          background: (producto.stock || 0) === 0 ? '#6b7280' : undefined,
                          borderColor: (producto.stock || 0) === 0 ? '#6b7280' : undefined
                        }}
                        onClick={() => openDeleteModal(producto.id, producto.nombre)}
                      >
                        Eliminar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {total > limite && (
              <div className="pagination" style={{ marginTop: 'auto', paddingTop: 20 }}>
                <button 
                  className="btn btn-outline btn-sm"
                  onClick={() => setPagina(p => Math.max(1, p - 1))}
                  disabled={pagina === 1}
                >
                  Anterior
                </button>
                <span className="pagination-info">
                  Página {pagina} de {Math.ceil(total / limite)}
                </span>
                <button 
                  className="btn btn-outline btn-sm"
                  onClick={() => setPagina(p => p + 1)}
                  disabled={pagina >= Math.ceil(total / limite)}
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              <h2>{editando ? 'Editar Producto' : 'Nuevo Producto'}</h2>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Nombre</label>
                  <input
                    type="text"
                    className="input"
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: formatTitleCase(e.target.value) })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Categoría</label>
                  <select
                    className="select"
                    value={form.categoria_id}
                    onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
                    required
                  >
                    <option value="">Selecciona una categoría</option>
                    {categorias.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Stock</label>
                  <input
                    type="number"
                    className="input"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Math.max(0, Math.floor(e.target.value)) })}
                    min="0"
                  />
                </div>
                <div className="modal-actions" style={{ justifyContent: 'center' }}>
                  <button type="button" className="btn btn-outline" onClick={closeModal}>Cancelar</button>
                  <button type="submit" className="btn btn-primary">{editando ? 'Guardar' : 'Crear'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteModal.open}
        title="Eliminar Producto"
        message={`¿Estás seguro de eliminar el producto "${deleteModal.nombre}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />

      {modalCategoriaOpen && (
        <div className="modal-overlay" onClick={() => setModalCategoriaOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Nueva Categoría</h2>
            <form onSubmit={crearCategoria}>
              <div className="form-group">
                <label>Nombre</label>
                <input
                  type="text"
                  className="input"
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  placeholder="Ej: Electrónica"
                  required
                />
              </div>
              <div className="modal-actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalCategoriaOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast message={toast.message} visible={toast.visible} onClose={hideToast} />
    </>
  )
}
