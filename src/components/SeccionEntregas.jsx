import { useState, useEffect, useRef } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { listarEntregas, suscribirEntregas } from '../admin/entregasStore.js'
import { useReveal } from '../lib/useReveal.js'
import { imagenOptimizada, imagenSrcSet } from '../lib/imagenUrl.js'

// =============================================================
//  CARRUSEL DE ENTREGAS
//  Fotos de pedidos ya entregados: prueba de que la tienda cumple.
//
//  Avanza SOLO hacia la derecha, despacio: las fotos se desplazan
//  hacia la izquierda y van entrando nuevas por la derecha, como si
//  alguien mantuviera apretada la flecha de avanzar muy suave.
//
//  La lista se pinta DOS VECES seguidas. Cuando el scroll llega a la
//  mitad (es decir, al final de la primera copia) se resta esa mitad
//  de golpe: como lo que se ve en ese punto es idéntico, el salto es
//  invisible y el movimiento parece infinito.
//
//  El carrusel sigue siendo scroll nativo, no una librería: el dedo
//  en el celular, la rueda del mouse y el teclado funcionan solos.
//  El movimiento automático solo empuja ese mismo scroll, y se detiene
//  en cuanto alguien toca el carrusel.
// =============================================================

// Velocidad en píxeles por segundo. Subirlo marea; bajarlo no se nota.
const VELOCIDAD = 26
// Tiempo quieto tras una interacción antes de volver a moverse solo.
const ESPERA_TRAS_TOCAR = 2500

export default function SeccionEntregas() {
  const [entregas, setEntregas] = useState([])
  const pista = useRef(null)
  const [ref, visible] = useReveal()

  // Motivos de pausa. Son refs y no estado: cambian muchas veces por
  // segundo y no deben provocar repintados.
  const encima = useRef(false)
  const pausaHasta = useRef(0)
  // Distancia exacta entre una foto y su copia. Ver medirPeriodo().
  const periodo = useRef(0)
  // Posición con decimales. OJO: scrollLeft redondea a entero, así que
  // sumarle los 0,43px que toca por fotograma lo dejaría igual y el
  // carrusel no se movería nunca. El avance real se lleva aquí.
  const posicion = useRef(0)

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

  const sinMovimiento =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Con una sola foto no hay nada que recorrer.
  const enBucle = entregas.length >= 2 && !sinMovimiento

  // Distancia entre el principio de una copia y el de la siguiente.
  //
  // OJO: NO sirve scrollWidth / 2. La pista tiene margen lateral y ese
  // margen entra en scrollWidth, así que la mitad se pasa de largo (con
  // 10 fotos daba 31px de más) y el bucle saltaría un poco en cada
  // vuelta. Se mide de la primera foto a su copia, que es exacto.
  useEffect(() => {
    const medir = () => {
      const el = pista.current
      if (!el) return

      if (enBucle) {
        const hijos = el.children
        const copia = hijos[entregas.length]
        periodo.current = copia ? copia.offsetLeft - hijos[0].offsetLeft : 0
      }

      // Altura a la que van las flechas: el centro de la FOTO, no el de
      // la tira. Si se calculara con un 50% a secas, los pies de foto
      // (que solo tienen algunas) correrían las flechas hacia abajo.
      const marco = el.querySelector('.ent-marco')
      const zona = el.parentElement
      if (marco && zona) {
        const centro =
          marco.getBoundingClientRect().top -
          zona.getBoundingClientRect().top +
          marco.getBoundingClientRect().height / 2
        zona.style.setProperty('--ent-centro', `${Math.round(centro)}px`)
      }
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [enBucle, entregas.length])

  // --- Movimiento automático ---
  useEffect(() => {
    const el = pista.current
    if (!el || !enBucle) return

    let animacion
    let anterior = performance.now()

    const paso = (ahora) => {
      animacion = requestAnimationFrame(paso)
      const dt = Math.min(ahora - anterior, 100) // tras cambiar de pestaña, no saltar
      anterior = ahora

      const vuelta = periodo.current
      const hayEspacio = el.scrollWidth > el.clientWidth + 10
      const enPausa =
        encima.current || ahora < pausaHasta.current || document.hidden

      if (enPausa || !hayEspacio || vuelta <= 0) {
        // En pausa manda el usuario: se anota dónde dejó el carrusel para
        // retomar desde ahí y no dar un tirón al volver.
        posicion.current = el.scrollLeft
        return
      }

      // Si alguien lo movió por fuera (dedo, rueda, flechas), se retoma
      // desde donde quedó en vez de pelearle.
      if (Math.abs(el.scrollLeft - posicion.current) > 2) {
        posicion.current = el.scrollLeft
      }

      posicion.current += (VELOCIDAD * dt) / 1000
      // Al terminar la primera copia se vuelve al principio: lo que se ve
      // en ese punto es idéntico, así que el salto no se nota.
      if (posicion.current >= vuelta) posicion.current -= vuelta
      el.scrollLeft = posicion.current
    }

    animacion = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(animacion)
  }, [enBucle, entregas.length])

  const pausarUnRato = () => {
    pausaHasta.current = performance.now() + ESPERA_TRAS_TOCAR
  }

  const mover = (direccion) => {
    const el = pista.current
    if (!el) return
    pausarUnRato()

    const vuelta = periodo.current
    const salto = el.clientWidth * 0.8
    // Si va a cruzar el principio, primero se adelanta una copia entera:
    // así retroceder desde la primera foto también funciona.
    if (enBucle && vuelta > 0 && direccion < 0 && el.scrollLeft - salto < 0) {
      el.scrollLeft += vuelta
    }
    el.scrollBy({ left: direccion * salto, behavior: 'smooth' })
  }

  // Sin fotos cargadas, la sección no existe.
  if (entregas.length === 0) return null

  // La segunda copia es decorativa: los lectores de pantalla la ignoran
  // para no leer las mismas fotos dos veces.
  const copias = enBucle ? [false, true] : [false]

  return (
    <section className="entregas" id="entregas" ref={ref}>
      <div className="container">
        <div className={`ent-head reveal reveal-up ${visible ? 'is-visible' : ''}`}>
          <h2 className="section-title">Nuestros clientes y envíos</h2>
          <p className="section-sub ent-intro">
            Pedidos que ya llegaron a sus dueños, en Lima y en todo el Perú.
          </p>
        </div>
      </div>

      {/* Las flechas van SOBRE las fotos, no en el encabezado: ahí se ven
          como lo que son y también sirven en el celular. Pasar el mouse
          por cualquier punto de esta zona detiene el avance. */}
      <div
        className="ent-zona"
        onMouseEnter={() => { encima.current = true }}
        onMouseLeave={() => { encima.current = false }}
      >
        {/* La pista se sale del contenedor a propósito: así la primera foto
            se alinea con el texto y las demás siguen hasta el borde. */}
        <div
          className="ent-pista"
          ref={pista}
          tabIndex={0}
          role="group"
          aria-label="Fotos de entregas"
          onFocus={() => { encima.current = true }}
          onBlur={() => { encima.current = false }}
          onPointerDown={pausarUnRato}
          onTouchStart={pausarUnRato}
          onWheel={pausarUnRato}
        >
          {copias.map((esCopia) =>
            entregas.map((e) => (
              <figure
                className="ent-foto"
                key={`${e.id}-${esCopia ? 'b' : 'a'}`}
                aria-hidden={esCopia || undefined}
              >
                <span className="ent-marco">
                  <img
                    src={imagenOptimizada(e.imagen, 600)}
                    srcSet={imagenSrcSet(e.imagen, [320, 450, 600, 800])}
                    sizes="(max-width: 620px) 70vw, (max-width: 1080px) 38vw, 300px"
                    alt={esCopia ? '' : e.texto || 'Pedido entregado de Cool Perfumes'}
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                  />
                </span>
                {e.texto && <figcaption>{e.texto}</figcaption>}
              </figure>
            )),
          )}
        </div>

        <button className="ent-flecha ent-flecha-izq" onClick={() => mover(-1)} aria-label="Ver entregas anteriores">
          <CaretLeft size={20} weight="bold" />
        </button>
        <button className="ent-flecha ent-flecha-der" onClick={() => mover(1)} aria-label="Ver más entregas">
          <CaretRight size={20} weight="bold" />
        </button>
      </div>
    </section>
  )
}
