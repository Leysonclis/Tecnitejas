import { useState, useEffect } from 'react'
import ConfirmModal from '../components/ConfirmModal'

export default function Categorias() {
  const formatTitleCase = (text) => {
    if (!text) return ''
    return text.toLowerCase().replace(/(?:^|\s)\w/g, (c) => c.toUpperCase())
  }

  const [categorias, setCategorias] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState(null)
  const [nombre, setNombre] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, nombre: '' })

  useEffect(() => {
    fetchCategorias()
  }, [])

  const fetchCategorias = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        console.error('No hay token')
        setCategorias([])
        return
      }
      
      const res = await fetch('/api/categorias', {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (!res.ok) {
        console.error('Error en API:', res.status)
        setCategorias([])
        return
      }
      
      const data = await res.json()
      const catsArray = Array.isArray(data) ? data : (data.categorias || [])
      setCategorias(catsArray)
    } catch (err) {
      console.error(err)
      setCategorias([])
    } finally {
      setLoading(false)
    }
  }

  const openModal = (categoria = null) => {
    if (categoria) {
      setEditando(categoria)
      setNombre(categoria.nombre)
    } else {
      setEditando(null)
      setNombre('')
    }
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditando(null)
    setNombre('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const token = localStorage.getItem('token')
    const nombreFormateado = formatTitleCase(nombre)

    try {
      if (editando) {
        await fetch(`/api/categorias/${editando.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ nombre: nombreFormateado })
        })
      } else {
        await fetch('/api/categorias', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ nombre: nombreFormateado })
        })
      }
      closeModal()
      fetchCategorias()
    } catch (err) {
      console.error(err)
    }
  }

  const eliminarCategoria = async (id) => {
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

  const openDeleteModal = (id, nombreCat) => {
    setDeleteModal({ open: true, id, nombre: nombreCat })
  }

  const handleConfirmDelete = () => {
    eliminarCategoria(deleteModal.id)
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  const handleCancelDelete = () => {
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  return (
    <>
      <header className="page-header">
        <h1>Categorías</h1>
        <button className="btn btn-primary" onClick={() => openModal()}>
          + Nueva Categoría
        </button>
      </header>

      <div className="page-content">
        {loading ? (
          <div>Cargando...</div>
        ) : categorias.length === 0 ? (
          <div className="empty-state">
            <h3>No hay categorías</h3>
            <p>Crea tu primera categoría</p>
          </div>
        ) : (
          <div className="card">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Fecha de Creación</th>
                  <th style={{ width: 120 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {categorias.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <span className="categoria-tag">
                        {cat.nombre}
                      </span>
                    </td>
                    <td>{new Date(cat.fecha_creacion).toLocaleDateString()}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => openModal(cat)}>
                          Editar
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => openDeleteModal(cat.id, cat.nombre)}>
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteModal.open}
        title="Eliminar Categoría"
        message={`¿Estás seguro de eliminar la categoría "${deleteModal.nombre}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editando ? 'Editar Categoría' : 'Nueva Categoría'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Nombre</label>
                <input
                  type="text"
                  className="input"
                  value={nombre}
                  onChange={(e) => setNombre(formatTitleCase(e.target.value))}
                  required
                />
              </div>
              <div className="modal-actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-outline" onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary">{editando ? 'Guardar' : 'Crear'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}