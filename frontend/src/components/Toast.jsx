import { useState, useEffect } from 'react'

export default function Toast({ message, visible, onClose }) {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        onClose()
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [visible, onClose])

  if (!visible) return null

  return (
    <div className="toast-notification">
      {message}
    </div>
  )
}

export function useToast() {
  const [toast, setToast] = useState({ visible: false, message: '' })

  const showToast = (message) => {
    setToast({ visible: true, message })
  }

  const hideToast = () => {
    setToast({ visible: false, message: '' })
  }

  return { toast, showToast, hideToast }
}