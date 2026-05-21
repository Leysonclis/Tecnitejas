import { useState, useEffect } from 'react'

export default function Historial() {
  const [ventas, setVentas] = useState([])
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [filtroHoy, setFiltroHoy] = useState(false)
  const [selectedVenta, setSelectedVenta] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchVentas()
  }, [fechaInicio, fechaFin, filtroHoy])

  const fetchVentas = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        console.error('No hay token')
        setVentas([])
        setLoading(false)
        return
      }
      
      let url = '/api/ventas'
      const params = new URLSearchParams()
      if (filtroHoy) {
        const hoy = new Date().toLocaleDateString('en-CA')
        params.append('fechaInicio', hoy)
        params.append('fechaFin', hoy)
      } else {
        if (fechaInicio) params.append('fechaInicio', fechaInicio)
        if (fechaFin) params.append('fechaFin', fechaFin)
      }
      if (params.toString()) url += '?' + params.toString()

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (!res.ok) {
        console.error('Error en API:', res.status)
        setVentas([])
        return
      }
      
      const data = await res.json()
      const ventasArray = Array.isArray(data) ? data : (data.ventas || [])
      setVentas(ventasArray)
    } catch (err) {
      console.error(err)
      setVentas([])
    } finally {
      setLoading(false)
    }
  }

  const verDetalles = async (venta) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`/api/ventas/${venta.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      setSelectedVenta(data)
    } catch (err) {
      console.error(err)
    }
  }

  const exportarPDF = async () => {
    try {
      const token = localStorage.getItem('token')
      const fecha = fechaInicio || new Date().toLocaleDateString('en-CA')
      
      const res = await fetch(`/api/ventas/export/pdf?fecha=${fecha}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ventas_${fecha}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
    }
  }

  const isAdmin = () => {
    const usuario = JSON.parse(localStorage.getItem('usuario') || '{}')
    return usuario.rol === 'admin'
  }

  return (
    <>
      <header className="page-header" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1>Historial de Ventas</h1>
        <button className="btn btn-primary" onClick={exportarPDF} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2, padding: '6px 16px', fontSize: 13, marginLeft: 'auto' }}>
          Exportar PDF
          <span style={{ fontWeight: 'normal', fontSize: 11 }}>Ventas del día</span>
        </button>
      </header>

      <div className="page-content">
        <div className="filtros-fecha">
          <div className="form-group">
            <label>Fecha Inicio</label>
            <input
              type="date"
              className="input"
              value={fechaInicio}
              onChange={(e) => { setFechaInicio(e.target.value); setFiltroHoy(false) }}
            />
          </div>
          <div className="form-group">
            <label>Fecha Fin</label>
            <input
              type="date"
              className="input"
              value={fechaFin}
              onChange={(e) => { setFechaFin(e.target.value); setFiltroHoy(false) }}
            />
          </div>
          <button className="btn btn-outline" style={{ height: '34px', padding: '0 8px', fontSize: '11px', lineHeight: '34px' }} onClick={() => { setFechaInicio(''); setFechaFin(''); setFiltroHoy(false) }}>
            Limpiar Filtros
          </button>
          <button className={`btn ${filtroHoy ? 'btn-primary' : 'btn-outline'}`} style={{ marginLeft: 'auto', height: '34px', lineHeight: '34px' }} onClick={() => { setFiltroHoy(!filtroHoy); setFechaInicio(''); setFechaFin('') }}>
            Hoy
          </button>
        </div>

        {loading ? (
          <div>Cargando...</div>
        ) : ventas.length === 0 ? (
          <div className="empty-state">
            <h3>No hay ventas</h3>
            <p>No se encontraron ventas en el rango de fechas</p>
          </div>
        ) : (
          <div className="card">
            <table className="tabla">
              <thead>
                <tr>
                  <th style={{ width: '20%', whiteSpace: 'nowrap' }}>Factura</th>
                  <th style={{ width: '25%', whiteSpace: 'nowrap' }}>Fecha</th>
                  <th style={{ width: '20%' }}>Usuario</th>
                  <th style={{ width: '15%', textAlign: 'center' }}>Método</th>
                  <th style={{ width: '15%' }}>Total</th>
                  <th style={{ width: '5%' }}></th>
                </tr>
              </thead>
              <tbody>
                {ventas.map((venta) => (
                  <tr key={venta.id}>
                    <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{venta.numero_factura}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>{new Date(venta.fecha).toLocaleString('es-CO', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    <td style={{ fontSize: '13px' }}>{venta.usuario_nombre}</td>
                    <td style={{ textAlign: 'center', fontSize: '13px' }}>{venta.metodo_pago === 'tarjeta' ? 'Tarjeta' : 'Efectivo'}</td>
                    <td className="precio" style={{ fontSize: '13px' }}>${parseFloat(venta.total).toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>
                       <button 
                         className="btn btn-outline" 
                         style={{ padding: '6px 12px' }}
                         onClick={() => verDetalles(venta)}
                       >
                         Ver Detalles
                       </button>
                     </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedVenta && (
        <div className="modal-overlay" onClick={() => setSelectedVenta(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <h2>Detalle de Venta</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <p><strong>Factura:</strong> {selectedVenta.numero_factura}</p>
              <p><strong>Fecha:</strong> {new Date(selectedVenta.fecha).toLocaleString()}</p>
              <p><strong>Usuario:</strong> {selectedVenta.usuario_nombre}</p>
              <p><strong>Método de pago:</strong> {selectedVenta.metodo_pago === 'tarjeta' ? 'Tarjeta' : 'Efectivo'}</p>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="tabla" style={{ minWidth: 400 }}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Precio</th>
                    <th>Cantidad</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedVenta.items || []).map((item, index) => (
                    <tr key={index}>
                      <td style={{ maxWidth: 200, wordBreak: 'break-word' }}>{item.producto_nombre}</td>
                      <td className="precio">${parseFloat(item.precio_unitario).toFixed(2)}</td>
                      <td>{item.cantidad}</td>
                      <td className="precio">${parseFloat(item.subtotal).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 20, textAlign: 'left' }}>
              <p><strong>Total:</strong> <span className="precio" style={{ fontSize: 20 }}>${parseFloat(selectedVenta.total).toFixed(2)}</span></p>
            </div>
            <div className="modal-actions" style={{ justifyContent: 'center' }}>
              <button className="btn btn-outline" onClick={() => setSelectedVenta(null)}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}