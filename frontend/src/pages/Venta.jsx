import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCarrito } from '../App'
import ConfirmModal from '../components/ConfirmModal'

export default function Venta() {
  const { carrito, setCarrito } = useCarrito()
  const navigate = useNavigate()
  const [vista, setVista] = useState('nueva')
  const [pendientes, setPendientes] = useState([])
  const [detalleVenta, setDetalleVenta] = useState(null)
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' })
  const [avisoModal, setAvisoModal] = useState({ visible: false, message: '' })
  const [eliminarModal, setEliminarModal] = useState({ open: false, id: null, numero: '' })
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [productosStock, setProductosStock] = useState({})

  useEffect(() => {
    fetchPendientes()
    fetchProductosStock()
  }, [])

  const fetchProductosStock = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/productos', {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      const productos = Array.isArray(data) ? data : (data.productos || [])
      const stockMap = {}
      productos.forEach(p => { stockMap[p.id] = Number(p.stock) || 0 })
      setProductosStock(stockMap)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => setAvisoModal({ visible: false, message: '' }), 2500)
    return () => clearTimeout(timer)
  }, [avisoModal.visible])

  const formatearNumero = (num) => num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')

  const actualizarCantidad = (index, cantidad) => {
    const newCantidad = parseInt(cantidad) || 0
    const item = carrito[index]
    const stockmax = Number(productosStock[item.producto_id]) || 0
    
    if (newCantidad > stockmax) {
      setToast({ visible: true, message: `Stock máximo: ${stockmax}`, type: 'danger' })
      return
    }
    
    setCarrito(carrito.map((item, i) => 
      i === index ? { ...item, cantidad: newCantidad, subtotal: newCantidad * parseFloat(item.precio_unitario) } : item
    ))
  }

  const actualizarPrecio = (index, valor) => {
    const soloNumeros = valor.replace(/[^0-9]/g, '')
    const numero = parseInt(soloNumeros, 10) || 0
    const formateado = formatearNumero(numero)
    setCarrito(carrito.map((item, i) => 
      i === index ? { ...item, precio_unitario: formateado, subtotal: numero * parseFloat(item.cantidad) } : item
    ))
  }

  const eliminarDelCarrito = (index) => setCarrito(carrito.filter((_, i) => i !== index))

  const calcularTotal = () => carrito.reduce((sum, item) => sum + (item.subtotal || 0), 0)

  const guardarVenta = async (estado) => {
    if (carrito.length === 0) return
    
    const itemsParaEnviar = carrito.map(item => ({
      ...item,
      precio_unitario: typeof item.precio_unitario === 'string' 
        ? parseInt(item.precio_unitario.replace(/\./g, ''), 10)
        : item.precio_unitario
    }))

    const productosSinPrecio = itemsParaEnviar.filter(item => {
      const precio = typeof item.precio_unitario === 'string' 
        ? parseInt(item.precio_unitario.replace(/\./g, ''), 10) 
        : item.precio_unitario
      return !precio || precio === 0
    })
    
    if (productosSinPrecio.length > 0) {
      setAvisoModal({ visible: true, message: 'Todos los productos deben tener precio' })
      return
    }

    try {
      const token = localStorage.getItem('token')
      const url = estado === 'espera' ? '/api/ventas/espera' : '/api/ventas'
      console.log('Enviando venta - url:', url, 'estado:', estado, 'items:', itemsParaEnviar)
      const res = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ items: itemsParaEnviar, estado, metodoPago })
      })
      console.log('Respuesta:', res.ok)

      if (res.ok) {
        if (estado === 'confirmada') {
          setCarrito([])
          setMetodoPago('efectivo')
          setToast({ visible: true, message: 'Venta confirmada', type: 'success' })
          window.dispatchEvent(new Event('stockActualizado'))
        } else {
          setCarrito([])
          setMetodoPago('efectivo')
          setToast({ visible: true, message: 'Guardado en pendientes', type: 'warning' })
          fetchPendientes()
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (!toast.visible) return
    const timer = setTimeout(() => setToast({ visible: false, message: '', type: 'success' }), 3000)
    return () => clearTimeout(timer)
  }, [toast.visible])

  const fetchPendientes = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/ventas/pendientes', {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      setPendientes(data)
    } catch (err) {
      console.error(err)
    }
  }

  const confirmarPedido = async (id) => {
    try {
      const token = localStorage.getItem('token')
      console.log('Confirmando pedido:', id)
      const res = await fetch(`/api/ventas/${id}/confirmar`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      })
      console.log('Respuesta:', res.ok)
      if (res.ok) {
        setToast({ visible: true, message: 'Venta confirmada', type: 'success' })
        fetchPendientes()
        window.dispatchEvent(new Event('stockActualizado'))
      } else {
        const error = await res.json()
        console.error('Error:', error)
      }
    } catch (err) {
      console.error(err)
    }
  }

  const eliminarPedido = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/ventas/${eliminarModal.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        setToast({ visible: true, message: 'Pedido eliminado', type: 'danger' })
        fetchPendientes()
      }
    } catch (err) {
      console.error(err)
    }
    setEliminarModal({ open: false, id: null, numero: '' })
  }

  const openEliminarModal = (id, numero) => {
    setEliminarModal({ open: true, id, numero })
  }

  const closeEliminarModal = () => {
    setEliminarModal({ open: false, id: null, numero: '' })
  }

  const verDetalle = async (id) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/ventas/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      setDetalleVenta(data)
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <>
      {toast.visible && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}
      {avisoModal.visible && (
        <div className="modal-overlay" onClick={() => setAvisoModal({ visible: false, message: '' })}>
          <div className="modal" style={{ maxWidth: 360, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: 20, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
              <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 8, textAlign: 'center' }}>{avisoModal.message}</p>
              <button className="btn btn-primary" onClick={() => setAvisoModal({ visible: false, message: '' })}>
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="page-header">
        <h1>Venta</h1>
        <div className="tabs">
          <button className={`tab ${vista === 'nueva' ? 'active' : ''}`} onClick={() => setVista('nueva')}>Nueva</button>
          <button className={`tab ${vista === 'pendientes' ? 'active' : ''}`} onClick={() => setVista('pendientes')}>
            Pendientes
            {pendientes.length > 0 && <span className="tab-badge">{pendientes.length}</span>}
          </button>
        </div>
      </header>

      <div className="page-content">
        {vista === 'nueva' && (
          <div className="carrito-panel" style={{ width: '98%', margin: '0 auto' }}>
            <h3>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 8, verticalAlign: 'middle' }}>
                <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
              </svg>
              Carrito de Venta
            </h3>
            <div className="carrito-items">
              {carrito.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
                    No hay productos en el carrito
                    <br /><br />
                    <button className="btn btn-primary" onClick={() => navigate('/')}>
                      Seleccionar productos
                    </button>
                  </div>
              ) : (
                <table className="tabla">
                  <thead><tr><th>Producto</th><th>Precio</th><th>Cant</th><th>Subtotal</th><th></th></tr></thead>
                  <tbody>
                    {carrito.map((item, index) => (
                      <tr key={index}>
                        <td>{item.producto_nombre}</td>
                        <td><input type="text" className="input" style={{ width: 120, textAlign: 'right' }} value={item.precio_unitario} onChange={(e) => actualizarPrecio(index, e.target.value)} placeholder="0" /></td>
                        <td><input type="number" className="cantidad-input" value={item.cantidad} onChange={(e) => actualizarCantidad(index, e.target.value)} min="1" /></td>
                        <td className="precio">${formatearNumero(Math.floor(item.subtotal || 0))}</td>
                        <td><button className="btn btn-danger" style={{ padding: '4px 8px' }} onClick={() => eliminarDelCarrito(index)}>×</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            {carrito.length > 0 && (
              <>
                <div className="carrito-total">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <span>Método de pago:</span>
                    <select 
                      className="input" 
                      style={{ width: 'auto', padding: '8px 12px' }}
                      value={metodoPago} 
                      onChange={(e) => setMetodoPago(e.target.value)}
                    >
                      <option value="efectivo">Efectivo</option>
                      <option value="tarjeta">Tarjeta</option>
                    </select>
                  </div>
                  <span>Total:</span>
                  <span className="monto">${formatearNumero(Math.floor(calcularTotal()))}</span>
                </div>
                <div className="carrito-actions">
                  <button className="btn" style={{ background: '#f59e0b', borderColor: '#f59e0b', color: 'white' }} onClick={() => guardarVenta('espera')}>Dejar venta en espera</button>
                  <button className="btn btn-success" onClick={() => guardarVenta('confirmada')}>Confirmar venta</button>
                </div>
              </>
            )}
          </div>
        )}

        {vista === 'pendientes' && (
          <div className="carrito-panel" style={{ width: '98%', margin: '0 auto' }}>
            <h3>Pedidos Pendientes</h3>
            {pendientes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>No hay pedidos pendientes</div>
            ) : (
              <table className="tabla" style={{ fontSize: 13 }}>
                <thead><tr><th>Factura</th><th>Fecha</th><th>Usuario</th><th>Método</th><th>Total</th><th>Acciones</th></tr></thead>
                <tbody>
                  {pendientes.map((venta) => (
                    <tr key={venta.id}>
                      <td>{venta.numero_factura}</td>
                      <td>{new Date(venta.fecha).toLocaleDateString()}</td>
                      <td>{venta.usuario_nombre}</td>
                      <td>{venta.metodo_pago === 'tarjeta' ? 'Tarjeta' : 'Efectivo'}</td>
                      <td className="precio">${formatearNumero(Math.floor(venta.total))}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', flexWrap: 'nowrap', paddingLeft: 4 }}>
                          <button className="btn btn-outline btn-sm" style={{ padding: '10px 8px', fontSize: 11, minWidth: 100, height: 36, borderColor: '#9ca3af', flex: '1 1 auto', display: 'flex', justifyContent: 'center' }} onClick={() => verDetalle(venta.id)}>
                            Ver
                          </button>
                          <button className="btn btn-success btn-sm" style={{ padding: '10px 8px', fontSize: 11, minWidth: 110, height: 36, flex: '1 1 auto', display: 'flex', justifyContent: 'center' }} onClick={() => confirmarPedido(venta.id)}>
                            Confirmar pedido
                          </button>
                          <button className="btn btn-danger btn-sm" style={{ padding: '10px 8px', fontSize: 11, minWidth: 110, height: 36, flex: '1 1 auto', display: 'flex', justifyContent: 'center' }} onClick={() => openEliminarModal(venta.id, venta.numero_factura)}>
                            Eliminar pedido
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {detalleVenta && (
        <div className="modal-overlay" onClick={() => setDetalleVenta(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <h2>Detalle del Pedido</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <p><strong>Factura:</strong> {detalleVenta.numero_factura}</p>
              <p><strong>Fecha:</strong> {new Date(detalleVenta.fecha).toLocaleString()}</p>
              <p><strong>Método:</strong> {detalleVenta.metodo_pago === 'tarjeta' ? 'Tarjeta' : 'Efectivo'}</p>
              <p><strong>Total:</strong> <span className="precio" style={{ fontSize: 18 }}>${formatearNumero(Math.floor(detalleVenta.total))}</span></p>
            </div>
            
            {detalleVenta.items && detalleVenta.items.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table className="tabla" style={{ marginTop: 16, minWidth: 400 }}>
                  <thead><tr><th>Producto</th><th>Precio</th><th>Cant</th><th>Subtotal</th></tr></thead>
                  <tbody>
                    {detalleVenta.items.map((item, i) => (
                      <tr key={i}>
                        <td style={{ maxWidth: 200, wordBreak: 'break-word' }}>{item.producto_nombre}</td>
                        <td>${formatearNumero(item.precio_unitario)}</td>
                        <td>{item.cantidad}</td>
                        <td>${formatearNumero(item.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No hay items</p>
            )}
            
            <div className="modal-actions" style={{ justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={() => setDetalleVenta(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={eliminarModal.open}
        title="¿Estás seguro de eliminar este pedido?"
        message=""
        onConfirm={eliminarPedido}
        onCancel={closeEliminarModal}
      />
    </>
  )
}
