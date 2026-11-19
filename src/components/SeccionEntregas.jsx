import { useState, useEffect, useRef, useCallback } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { listarEntregas, suscribirEntregas } from '../admin/entregasStore.js'
import { useReveal } from '../lib/useReveal.js'
import { imagenOptimizada, imagenSrcSet } from '../lib/imagenUrl.js'

// =============================================================
//  CARRUSEL DE ENTREGAS
//  Fotos de pedidos ya entregados: prueba de que la tienda cumple.
//
//  El carrusel es scroll nativo con "scroll-snap", no una librería:
//  así el deslizar con el dedo funciona solo en el celular, se puede
//  recorrer con el teclado y no hay nada que se desincronice.
//  Las flechas de escritorio solo empujan ese mismo scroll.
// =============================================================

export default function SeccionEntregas() {
  const [entregas, setEntregas] = useState([])
  const [puedeIzq, setPuedeIzq] = useState(false)
  const [puedeDer, setPuedeDer] = useState(false)
  const pista = useRef(null)
  const [ref, visible] = useReveal()

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      try {
        const lista = await listarEntregas()
        if (vivo) setEntregas(lista)
      } catch (e) {
        // La tienda nunca se cae por esto: si falla, la sección no aparece.
        console.warn('No se pudieron cargar las entregas:', e.message)
      }
    }
    cargar()
    const desuscribir = suscribirEntregas(cargar)
    return () => {
      vivo = false
      desuscribir?.()
    }
  }, [])

  // Habilita o deshabilita las flechas según dónde esté el scroll.
  const revisarFlechas = useCallback(() => {
    const el = pista.current
    if (!el) return
    const margen = 4 // tolerancia para redondeos del navegador
    setPuedeIzq(el.scrollLeft > margen)
    setPuedeDer(el.scrollLeft + el.clientWidth < el.scrollWidth - margen)
  }, [])

  useEffect(() => {
    revisarFlechas()
    const el = pista.current
    if (!el) return
    window.addEventListener('resize', revisarFlechas)
    return () => window.removeEventListener('resize', revisarFlechas)
  }, [entregas, revisarFlechas])

  const mover = (direccion) => {
    const el = pista.current
    if (!el) return
    // Avanza un "ancho visible" menos un poco, para que la foto del
    // borde quede a la vista y se entienda que hay más.
    el.scrollBy({ left: direccion * (el.clientWidth * 0.8), behavior: 'smooth' })
  }

  // Sin fotos cargadas, la sección no existe.
  if (entregas.length === 0) return null

  return (
    <section className="entregas" id="entregas" ref={ref}>
      <div className="container">
        <div className={`ent-head reveal reveal-up ${visible ? 'is-visible' : ''}`}>
          <div>
            <h2 className="section-title">Entregas</h2>
            <p className="section-sub ent-intro">
              Pedidos que ya llegaron a sus dueños, en Lima y en todo el Perú.
            </p>
          </div>

          <div className="ent-flechas">
            <button
              onClick={() => mover(-1)}
              disabled={!puedeIzq}
              aria-label="Ver entregas anteriores"
            >
              <CaretLeft size={18} weight="bold" />
            </button>
            <button
              onClick={() => mover(1)}
              disabled={!puedeDer}
              aria-label="Ver más entregas"
            >
              <CaretRight size={18} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {/* La pista se sale del contenedor a propósito: así la primera foto
          se alinea con el texto y las demás siguen hasta el borde. */}
      <div
        className="ent-pista"
        ref={pista}
        onScroll={revisarFlechas}
        tabIndex={0}
        role="group"
        aria-label="Fotos de entregas"
      >
        {entregas.map((e) => (
          <figure className="ent-foto" key={e.id}>
            <img
              src={imagenOptimizada(e.imagen, 600)}
              srcSet={imagenSrcSet(e.imagen, [320, 450, 600, 800])}
              sizes="(max-width: 620px) 70vw, (max-width: 1080px) 38vw, 300px"
              alt={e.texto || 'Pedido entregado de Cool Perfumes'}
              loading="lazy"
              decoding="async"
            />
            {e.texto && <figcaption>{e.texto}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  )
}
