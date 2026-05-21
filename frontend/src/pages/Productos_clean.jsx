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
      fetchProductos()
    }
    
    window.addEventListener('stockActualizado', handleStockUpdate)
    
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchProductos()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      window.removeEventListener('stockActualizado', handleStockUpdate)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    console.log('useEffect triggered - busqueda:', busqueda, 'categoriaFiltro:', categoriaFiltro, 'pagina:', pagina)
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
