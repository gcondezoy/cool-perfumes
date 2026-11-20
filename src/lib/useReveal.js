import { useCallback, useEffect, useState } from 'react'

// =============================================================
//  APARICIÓN AL HACER SCROLL
//  Devuelve [ref, visible]. El elemento arranca invisible y se
//  muestra cuando entra en pantalla.
//
//  RED DE SEGURIDAD: como el contenido arranca en opacity 0, si el
//  IntersectionObserver no llegara a dispararse (pestaña en segundo
//  plano al cargar, navegador raro, extensión que lo bloquea) la
//  tienda se vería vacía. Por eso hay un temporizador que muestra
//  todo igual pasado un tiempo. Vale más una animación perdida que
//  un catálogo en blanco.
//
//  "ref" es una FUNCIÓN, no un useRef, y eso es a propósito: hay
//  secciones que devuelven null mientras cargan sus datos (la de
//  entregas, sin ir más lejos). Con un useRef, al montarse no había
//  elemento, el efecto salía sin hacer nada y, cuando el elemento
//  por fin aparecía, ya no se volvía a ejecutar: el contenido se
//  quedaba invisible PARA SIEMPRE, ni siquiera saltaba la red de
//  seguridad. Con una función, React avisa en cuanto hay elemento.
// =============================================================

const TOPE_SEGURIDAD = 2500 // ms

export function useReveal({ threshold = 0.12, rootMargin = '0px 0px -60px 0px' } = {}) {
  const [nodo, setNodo] = useState(null)
  const [visible, setVisible] = useState(false)

  const ref = useCallback((el) => setNodo(el), [])

  useEffect(() => {
    if (!nodo) return

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true)
      return
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          io.disconnect()
        }
      },
      { threshold, rootMargin },
    )
    io.observe(nodo)

    const respaldo = setTimeout(() => setVisible(true), TOPE_SEGURIDAD)

    return () => {
      io.disconnect()
      clearTimeout(respaldo)
    }
  }, [nodo, threshold, rootMargin])

  return [ref, visible]
}
