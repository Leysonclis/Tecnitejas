import { useState, useEffect } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'
import { Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
)

export default function Informes() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDatos()
  }, [])

  const fetchDatos = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        console.error('No hay token')
        setData([])
        return
      }
      
      const res = await fetch('/api/ventas/informe/ultimos-dias', {
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (!res.ok) {
        console.error('Error en API:', res.status)
        setData([])
        return
      }
      
      const result = await res.json()
      const datosArray = Array.isArray(result) ? result : (result.datos || [])
      setData(datosArray)
    } catch (err) {
      console.error(err)
      setData([])
    } finally {
      setLoading(false)
    }
  }

  const formatearNumero = (num) => num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')

  const chartData = {
    labels: data.map(d => d.fecha),
    datasets: [
      {
        label: 'Ventas ($)',
        data: data.map(d => d.total),
        backgroundColor: '#2563eb',
        borderRadius: 4
      }
    ]
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        display: false,
        beginAtZero: true
      },
      x: {
        grid: {
          display: false
        }
      }
    }
  }

  const totalUltimos8Dias = data.reduce((sum, d) => sum + d.total, 0)

  return (
    <>
      <header className="page-header">
        <h1>Informe de Ventas</h1>
      </header>

      <div className="page-content">
        <div className="card" style={{ padding: 20 }}>
          {loading ? (
            <div>Cargando...</div>
          ) : (
            <>
              <div style={{ height: 380 }}>
                <Bar data={chartData} options={options} />
              </div>
              
              <div style={{ marginTop: 30, textAlign: 'center' }}>
                <h3>Total últimos 8 días: ${formatearNumero(Math.floor(totalUltimos8Dias))}</h3>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
