import { useState } from 'react'

export default function ConfirmModal({ isOpen, title, message, onConfirm, onCancel }) {
  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380, width: '90%', textAlign: 'center' }}>
        <div style={{ padding: '10px 0 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🗑️</div>
          <h2 style={{ marginBottom: 24, fontSize: 17 }}>{title}</h2>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button className="btn btn-outline" onClick={onCancel} style={{ padding: '10px 24px' }}>
              Cancelar
            </button>
            <button className="btn btn-danger" onClick={onConfirm} style={{ padding: '10px 24px' }}>
              Eliminar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}