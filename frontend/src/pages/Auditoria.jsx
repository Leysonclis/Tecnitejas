import { useState, useEffect } from 'react'

export default function Auditoria() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLogs()
  }, [])

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/usuarios/audit?limite=100', {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      setLogs(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const getAccionColor = (accion) => {
    const colores = {
      login: '#10b981',
      crear: '#2563eb',
      actualizar: '#f59e0b',
      eliminar: '#dc2626'
    }
    return colores[accion] || '#6b7280'
  }

  return (
    <>
      <header className="page-header">
        <h1>Auditoría</h1>
      </header>

      <div className="page-content">
        {loading ? (
          <div>Cargando...</div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <h3>No hay registros</h3>
            <p>No se ha registrado ninguna actividad</p>
          </div>
        ) : (
          <div className="card">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Tabla</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{new Date(log.fecha).toLocaleString()}</td>
                    <td>{log.username}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: 4,
                        background: getAccionColor(log.accion) + '20',
                        color: getAccionColor(log.accion),
                        fontSize: 12,
                        fontWeight: 500
                      }}>
                        {log.accion}
                      </span>
                    </td>
                    <td>{log.tabla}</td>
                    <td style={{ maxWidth: 300, wordBreak: 'break-word' }}>{log.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}