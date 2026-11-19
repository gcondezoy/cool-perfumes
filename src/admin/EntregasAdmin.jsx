import { useState, useRef } from 'react'
import {
  Plus, Trash, UploadSimple, Spinner, ArrowUp, ArrowDown, ArrowLineUp, Check,
} from '@phosphor-icons/react'
import { imagenOptimizada } from '../lib/imagenUrl.js'

// =============================================================
//  PANEL: ENTREGAS
//  Fotos de pedidos ya entregados, para el carrusel de la tienda.
//  Se pueden subir varias de golpe, ponerles un pie de foto y
//  ordenarlas igual que los productos.
// =============================================================

export default function EntregasAdmin({
  entregas, onSubirFoto, onCrear, onActualizar, onEliminar, onReordenar,
}) {
  const [subiendo, setSubiendo] = useState(false)
  const [progreso, setProgreso] = useState(null) // { hechas, total }
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null)   // id de la foto con el pie abierto
  const [textoPie, setTextoPie] = useState('')
  const [guardado, setGuardado] = useState(null)
  const inputArchivo = useRef(null)

  const alElegirArchivos = async (e) => {
    const archivos = Array.from(e.target.files || [])
    if (archivos.length === 0) return

    setSubiendo(true)
    setError('')
    setProgreso({ hechas: 0, total: archivos.length })

    // De a una: así una foto que falle no tumba a las demás, y el
    // contador avanza de verdad en vez de saltar al final.
    //
    // Se suben al REVÉS a propósito: cada foto nueva entra al principio
    // del carrusel, así que subiéndolas de la última a la primera el
    // lote termina en el mismo orden en que se eligieron.
    const fallidas = []
    const enOrdenDeSubida = [...archivos].reverse()
    for (let i = 0; i < enOrdenDeSubida.length; i++) {
      const archivo = enOrdenDeSubida[i]
      try {
        const url = await onSubirFoto(archivo)
        await onCrear({ imagen: url })
      } catch (err) {
        fallidas.push(`${archivo.name}: ${err.message}`)
      }
      setProgreso({ hechas: i + 1, total: archivos.length })
    }

    if (fallidas.length) {
      setError(
        fallidas.length === archivos.length
          ? fallidas[0]
          : `${fallidas.length} de ${archivos.length} fotos no se pudieron subir. ${fallidas[0]}`,
      )
    }

    setSubiendo(false)
    setProgreso(null)
    if (inputArchivo.current) inputArchivo.current.value = ''
  }

  const mover = (desde, hasta) => {
    if (hasta < 0 || hasta >= entregas.length || desde === hasta) return
    const nueva = [...entregas]
    const [movida] = nueva.splice(desde, 1)
    nueva.splice(hasta, 0, movida)
    onReordenar(nueva)
  }

  const eliminar = (entrega) => {
    if (window.confirm('¿Eliminar esta foto del carrusel? No se puede deshacer.')) {
      onEliminar(entrega.id, entrega.imagen).catch((e) => setError(e.message))
    }
  }

  const abrirPie = (entrega) => {
    setEditando(entrega.id)
    setTextoPie(entrega.texto || '')
  }

  const guardarPie = async (id) => {
    try {
      await onActualizar(id, { texto: textoPie.trim() })
      setEditando(null)
      setGuardado(id)
      setTimeout(() => setGuardado(null), 1500)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="adm-seccion">
      <header className="adm-seccion-head adm-head-fila">
        <div>
          <h1 className="adm-titulo">Entregas</h1>
          <p className="adm-sub">
            {entregas.length === 0
              ? 'Sin fotos todavía'
              : `${entregas.length} ${entregas.length === 1 ? 'foto' : 'fotos'} en el carrusel`}
          </p>
        </div>
        <div className="adm-head-acciones">
          <input
            ref={inputArchivo}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={alElegirArchivos}
          />
          <button
            className="adm-btn adm-btn-primary"
            onClick={() => inputArchivo.current?.click()}
            disabled={subiendo}
          >
            {subiendo ? (
              <>
                <Spinner size={17} className="adm-girando" />
                {progreso ? `Subiendo ${progreso.hechas} de ${progreso.total}…` : 'Subiendo…'}
              </>
            ) : (
              <><Plus size={17} weight="bold" /> Subir fotos</>
            )}
          </button>
        </div>
      </header>

      {error && (
        <div className="adm-aviso adm-aviso-error">
          <p>{error}</p>
        </div>
      )}

      <p className="adm-ayuda adm-ayuda-orden">
        Estas fotos salen en el carrusel <strong>al final de la tienda</strong>, en este mismo
        orden. Puedes subir varias de una vez. Usa las flechas para acomodarlas
        y <ArrowLineUp size={13} weight="bold" /> para mandar una al principio. Se guarda solo.
      </p>

      {entregas.length === 0 ? (
        <div className="adm-vacio-entregas">
          <UploadSimple size={34} weight="light" />
          <p>Todavía no hay fotos de entregas.</p>
          <p className="adm-vacio-sub">
            Mientras no subas ninguna, la sección no aparece en la tienda.
          </p>
        </div>
      ) : (
        <div className="adm-ent-grid">
          {entregas.map((e, i) => (
            <div className="adm-ent-card" key={e.id}>
              <img src={imagenOptimizada(e.imagen, 400)} alt="" loading="lazy" decoding="async" />

              <div className="adm-ent-pos">{i + 1}</div>

              <div className="adm-ent-acciones">
                <button
                  onClick={() => mover(i, i - 1)}
                  disabled={i === 0}
                  title="Mover antes"
                  aria-label="Mover antes"
                >
                  <ArrowUp size={14} weight="bold" />
                </button>
                <button
                  onClick={() => mover(i, i + 1)}
                  disabled={i === entregas.length - 1}
                  title="Mover después"
                  aria-label="Mover después"
                >
                  <ArrowDown size={14} weight="bold" />
                </button>
                <button
                  onClick={() => mover(i, 0)}
                  disabled={i === 0}
                  title="Mandar al principio"
                  aria-label="Mandar al principio"
                >
                  <ArrowLineUp size={14} weight="bold" />
                </button>
                <button
                  onClick={() => eliminar(e)}
                  className="adm-borrar"
                  title="Eliminar foto"
                  aria-label="Eliminar foto"
                >
                  <Trash size={14} />
                </button>
              </div>

              {editando === e.id ? (
                <div className="adm-ent-pie-editar">
                  <input
                    className="adm-input"
                    value={textoPie}
                    onChange={(ev) => setTextoPie(ev.target.value)}
                    placeholder="Ej: Entrega en Surco"
                    maxLength={80}
                    autoFocus
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') guardarPie(e.id)
                      if (ev.key === 'Escape') setEditando(null)
                    }}
                  />
                  <button className="adm-btn adm-btn-primary" onClick={() => guardarPie(e.id)}>
                    Guardar
                  </button>
                </div>
              ) : (
                <button className="adm-ent-pie" onClick={() => abrirPie(e)}>
                  {guardado === e.id ? (
                    <><Check size={13} weight="bold" /> Guardado</>
                  ) : (
                    e.texto || <span className="adm-ent-pie-vacio">+ Agregar pie de foto</span>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
