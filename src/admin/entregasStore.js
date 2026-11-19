// =============================================================
//  ENTREGAS
//  Fotos de pedidos ya entregados. Se muestran en un carrusel al
//  final de la tienda y se administran desde el panel.
//
//  Igual que el catálogo: si Supabase está configurado usa la base
//  de datos real; si no, guarda en el navegador (modo local).
//  SQL en supabase/entregas.sql.
// =============================================================

import { supabase, BUCKET_ENTREGAS } from '../lib/supabase.js'
import { modoLocal } from './adminStore.js'
import { comprimirImagen, comprimirADataURL } from '../lib/imagenes.js'
import { ordenarPor, CAMPO_COLECCION, posicionesDe } from '../lib/orden.js'

const CLAVE = 'coolperfumes_entregas_v1'
export const EVENTO_ENTREGAS = 'coolperfumes:entregas'

function leerLocal() {
  try {
    const crudo = localStorage.getItem(CLAVE)
    const lista = crudo ? JSON.parse(crudo) : []
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

function escribirLocal(lista) {
  localStorage.setItem(CLAVE, JSON.stringify(lista))
  window.dispatchEvent(new CustomEvent(EVENTO_ENTREGAS))
  return ordenarPor(lista, CAMPO_COLECCION)
}

function desdeDB(fila) {
  return {
    id: fila.id,
    imagen: fila.imagen || '',
    texto: fila.texto || '',
    // null = todavía sin ordenar: va primero (igual que en el catálogo)
    orden: fila.orden != null ? Number(fila.orden) : null,
    creadoEn: fila.creado_en,
  }
}

// Traduce el error típico de "falta correr el SQL" a algo accionable.
function mensajeError(prefijo, error) {
  const m = error?.message || ''
  if (/entregas/i.test(m) || error?.code === '42P01') {
    return 'Falta crear la tabla de entregas. Ejecuta supabase/entregas.sql en Supabase (SQL Editor).'
  }
  return `${prefijo}: ${m}`
}

export async function listarEntregas() {
  if (modoLocal) return ordenarPor(leerLocal(), CAMPO_COLECCION)

  const { data, error } = await supabase
    .from('entregas')
    .select('*')
    .order('orden', { ascending: true, nullsFirst: true })
    .order('creado_en', { ascending: false })

  if (error) throw new Error(mensajeError('No se pudieron cargar las entregas', error))
  return (data || []).map(desdeDB)
}

export async function crearEntrega({ imagen, texto = '' }) {
  if (!imagen) throw new Error('Falta la foto de la entrega.')

  if (modoLocal) {
    const lista = leerLocal()
    const id = lista.length ? Math.max(...lista.map((e) => Number(e.id) || 0)) + 1 : 1
    // Sin orden: aparece primero hasta que se acomode a mano.
    return escribirLocal([{ id, imagen, texto, orden: null }, ...lista])
  }

  const { error } = await supabase.from('entregas').insert({ imagen, texto: texto || null })
  if (error) throw new Error(mensajeError('No se pudo guardar la entrega', error))
  return listarEntregas()
}

export async function actualizarEntrega(id, { texto }) {
  if (modoLocal) {
    return escribirLocal(leerLocal().map((e) => (e.id === id ? { ...e, texto } : e)))
  }

  const { error } = await supabase.from('entregas').update({ texto: texto || null }).eq('id', id)
  if (error) throw new Error(mensajeError('No se pudo actualizar la entrega', error))
  return listarEntregas()
}

// Borra la fila y, si la foto vive en nuestro bucket, también el archivo:
// si no, quedarían imágenes huérfanas ocupando espacio para siempre.
export async function eliminarEntrega(id, imagen) {
  if (modoLocal) {
    return escribirLocal(leerLocal().filter((e) => e.id !== id))
  }

  const { error } = await supabase.from('entregas').delete().eq('id', id)
  if (error) throw new Error(mensajeError('No se pudo eliminar la entrega', error))

  const archivo = nombreEnBucket(imagen)
  if (archivo) {
    // Si falla el borrado del archivo no se corta: la fila ya no está y
    // la foto dejó de verse en la tienda, que es lo que importa.
    const { error: errorArchivo } = await supabase.storage.from(BUCKET_ENTREGAS).remove([archivo])
    if (errorArchivo) console.warn('No se pudo borrar la foto del bucket:', errorArchivo.message)
  }

  return listarEntregas()
}

// Devuelve el nombre del archivo si la URL apunta a nuestro bucket.
function nombreEnBucket(url) {
  if (typeof url !== 'string') return null
  const marca = `/${BUCKET_ENTREGAS}/`
  const i = url.indexOf(marca)
  if (i === -1 || !url.includes('/storage/v1/')) return null
  return url.slice(i + marca.length).split('?')[0] || null
}

// Guarda el orden del carrusel. Solo escribe las filas que cambiaron.
export async function guardarOrdenEntregas(lista) {
  if (modoLocal) {
    const posicion = posicionesDe(lista)
    return escribirLocal(
      leerLocal().map((e) => (posicion.has(e.id) ? { ...e, orden: posicion.get(e.id) } : e)),
    )
  }

  const posicion = posicionesDe(lista)
  const cambiados = lista.filter((e) => e.orden !== posicion.get(e.id))
  if (cambiados.length === 0) return null

  const resultados = await Promise.all(
    cambiados.map((e) =>
      supabase.from('entregas').update({ orden: posicion.get(e.id) }).eq('id', e.id),
    ),
  )

  const fallo = resultados.find((r) => r.error)
  if (fallo) throw new Error(mensajeError('No se pudo guardar el orden', fallo.error))

  return listarEntregas()
}

// Sube la foto al bucket de entregas, comprimida igual que las de producto.
export async function subirFotoEntrega(archivo) {
  if (!archivo) throw new Error('No se seleccionó ninguna imagen.')
  if (!archivo.type.startsWith('image/')) {
    throw new Error('El archivo debe ser una imagen (JPG, PNG o WebP).')
  }
  if (archivo.size > 10 * 1024 * 1024) {
    throw new Error('La imagen pesa más de 10 MB. Usa una más liviana.')
  }

  if (modoLocal) return await comprimirADataURL(archivo)

  const { blob, extension, tipo } = await comprimirImagen(archivo)
  const nombre = `${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(BUCKET_ENTREGAS)
    .upload(nombre, blob, { cacheControl: '31536000', upsert: false, contentType: tipo })

  if (error) {
    if (/bucket/i.test(error.message)) {
      throw new Error(
        'Falta crear el espacio de fotos de entregas. Ejecuta supabase/entregas.sql en Supabase (SQL Editor).',
      )
    }
    throw new Error('No se pudo subir la imagen: ' + error.message)
  }

  const { data } = supabase.storage.from(BUCKET_ENTREGAS).getPublicUrl(nombre)
  return data.publicUrl
}

// --- Suscripción a cambios (modo local: eventos; Supabase: realtime) ---
export function suscribirEntregas(callback) {
  if (modoLocal) {
    const enEsta = () => callback()
    const enOtra = (e) => {
      if (e.key === CLAVE) callback()
    }
    window.addEventListener(EVENTO_ENTREGAS, enEsta)
    window.addEventListener('storage', enOtra)
    return () => {
      window.removeEventListener(EVENTO_ENTREGAS, enEsta)
      window.removeEventListener('storage', enOtra)
    }
  }

  // Nombre único por suscripción: reusarlo rompe al remontar el componente.
  const canal = supabase
    .channel(`entregas-cambios-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'entregas' }, () => callback())
    .subscribe()

  return () => supabase.removeChannel(canal)
}
