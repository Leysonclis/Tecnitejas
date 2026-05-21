import { useState, useEffect } from 'react'
import ConfirmModal from '../components/ConfirmModal'
import { useAuth } from '../App'
import Toast from '../components/Toast'

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState({ username: '', password: '', rol: 'usuario' })
  const [loading, setLoading] = useState(true)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, nombre: '' })
  const [toast, setToast] = useState({ visible: false, message: '' })
  const { usuario: currentUser, actualizarUsuario } = useAuth()

  useEffect(() => {
    fetchUsuarios()
  }, [])

  const fetchUsuarios = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/usuarios', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        setUsuarios(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const openModal = (usuario = null) => {
    if (usuario) {
      setEditando(usuario)
      setForm({ username: usuario.username, password: '', rol: usuario.rol })
    } else {
      setEditando(null)
      setForm({ username: '', password: '', rol: 'usuario' })
    }
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditando(null)
    setForm({ username: '', password: '', rol: 'usuario' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const token = localStorage.getItem('token')
    try {
      if (editando) {
        const updateData = { ...form }
        const passwordChanged = !!updateData.password
        if (!updateData.password) delete updateData.password
        
        const res = await fetch(`/api/usuarios/${editando.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(updateData)
        })
        const data = await res.json()
        
        if (res.ok) {
          if (passwordChanged) {
            setToast({ visible: true, message: 'Contraseña actualizada' })
          }
          if (currentUser && editando.id === currentUser.id) {
            const updatedUser = { ...currentUser, username: form.username, rol: form.rol, nombre: form.username }
            actualizarUsuario(updatedUser)
          }
        } else {
          alert(data.error || 'Error al actualizar usuario')
          return
        }
      } else {
        await fetch('/api/usuarios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(form)
        })
      }
      closeModal()
      fetchUsuarios()
    } catch (err) {
      console.error(err)
    }
  }

  const eliminarUsuario = async (id) => {
    const token = localStorage.getItem('token')
    try {
      const res = await fetch(`/api/usuarios/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (res.ok) {
        fetchUsuarios()
      } else {
        alert(data.error || 'Error al eliminar usuario')
      }
    } catch (err) {
      console.error(err)
    }
  }

  const openDeleteModal = (id, nombre) => {
    setDeleteModal({ open: true, id, nombre })
  }

  const handleConfirmDelete = () => {
    eliminarUsuario(deleteModal.id)
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  const handleCancelDelete = () => {
    setDeleteModal({ open: false, id: null, nombre: '' })
  }

  return (
    <>
      <header className="page-header">
        <h1>Gestión de Usuarios</h1>
        <button className="btn btn-primary" onClick={() => openModal()}>
          + Nuevo Usuario
        </button>
      </header>

      <div className="page-content">
        {loading ? (
          <div>Cargando...</div>
        ) : usuarios.length === 0 ? (
          <div className="empty-state">
            <h3>No hay usuarios</h3>
            <p>Crea tu primer usuario</p>
          </div>
        ) : (
          <div className="card">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Fecha Creación</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usuario) => (
                  <tr key={usuario.id}>
                    <td>{usuario.username}</td>
                    <td>
                      <span className={`badge badge-${usuario.rol}`}>
                        {usuario.rol === 'admin' ? 'Administrador' : 'Usuario'}
                      </span>
                    </td>
                    <td>{new Date(usuario.fecha_creacion).toLocaleString()}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => openModal(usuario)}>
                          Editar
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => openDeleteModal(usuario.id, usuario.username)}>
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
        title="Eliminar Usuario"
        message={`¿Estás seguro de eliminar el usuario "${deleteModal.nombre}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editando ? 'Editar Usuario' : 'Nuevo Usuario'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Usuario</label>
                <input type="text" className="input" value={form.username} onChange={(e) => setForm({...form, username: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Contraseña {editando && '(dejar vacío para mantener)'}</label>
                <input type="password" className="input" value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} required={!editando} />
              </div>
              <div className="form-group">
                <label>Rol</label>
                <select className="input" value={form.rol} onChange={(e) => setForm({...form, rol: e.target.value})}>
                  <option value="usuario">Usuario</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="modal-actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-outline" onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary">{editando ? 'Guardar' : 'Crear'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast 
        message={toast.message} 
        visible={toast.visible} 
        onClose={() => setToast({ visible: false, message: '' })} 
      />
    </>
  )
}