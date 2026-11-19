import { useState, useEffect, useCallback } from 'react'
import { ChartBar, Package, SignOut, ArrowSquareOut, Warning, Database, Receipt, Images } from '@phosphor-icons/react'
import {
  listarProductos,
  getProductosCache,
  suscribir,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  guardarOrden,
  restaurarSemilla,
  subirImagen,
  iniciarSesion,
  cerrarSesion,
  sesionActual,
  modoLocal,
} from './adminStore.js'
import {
  listarPedidos, cambiarEstadoPedido, eliminarPedido, suscribirPedidos,
} from './pedidosStore.js'
import { marca } from '../config.js'
import { aplicarOrden } from '../lib/orden.js'
import {
  listarEntregas, crearEntrega, actualizarEntrega, eliminarEntrega,
  guardarOrdenEntregas, subirFotoEntrega, suscribirEntregas,
} from './entregasStore.js'
import Dashboard from './Dashboard.jsx'
import ProductosAdmin from './ProductosAdmin.jsx'
import PedidosAdmin from './PedidosAdmin.jsx'
import EntregasAdmin from './EntregasAdmin.jsx'
import './admin.css'

export default function AdminApp() {
  const [autenticado, setAutenticado] = useState(false)
  const [verificando, setVerificando] = useState(true)
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [vista, setVista] = useState('dashboard')
  const [filtroExterno, setFiltroExterno] = useState(null)
  const [productos, setProductos] = useState(getProductosCache)
  const [pedidos, setPedidos] = useState([])
  const [entregas, setEntregas] = useState([])
  const [errorEntregas, setErrorEntregas] = useState('')
  const [errorDatos, setErrorDatos] = useState('')
  const [errorPedidos, setErrorPedidos] = useState('')

  // ---- Sesión ----
  useEffect(() => {
    let vivo = true
    const revisar = async () => {
      // Sin Supabase no hay panel: la autenticación real vive en el backend.
      if (!modoLocal) {
        const s = await sesionActual()
        if (vivo) setAutenticado(!!s)
      }
      if (vivo) setVerificando(false)
    }
    revisar()
    return () => {
      vivo = false
    }
  }, [])

  // ---- Carga de productos ----
  const cargar = useCallback(async () => {
    try {
      const lista = await listarProductos()
      setProductos(lista)
      setErrorDatos('')
    } catch (e) {
      setErrorDatos(e.message)
    }
  }, [])

  // ---- Carga de pedidos (error aparte para que no lo pise la de productos) ----
  const cargarPedidos = useCallback(async () => {
    try {
      setPedidos(await listarPedidos())
      setErrorPedidos('')
    } catch (e) {
      setErrorPedidos(
        e.message.includes('pedidos')
          ? 'Falta crear la tabla de pedidos. Ejecuta supabase/pedidos.sql en Supabase.'
          : e.message,
      )
    }
  }, [])

  // ---- Carga de entregas (error aparte: si falta su SQL, el resto del
  // panel tiene que seguir funcionando igual) ----
  const cargarEntregas = useCallback(async () => {
    try {
      setEntregas(await listarEntregas())
      setErrorEntregas('')
    } catch (e) {
      setErrorEntregas(e.message)
    }
  }, [])

  useEffect(() => {
    if (!autenticado) return
    cargar()
    cargarPedidos()
    cargarEntregas()
    const desuscribir = suscribir(cargar)
    const desuscribirPedidos = suscribirPedidos(cargarPedidos)
    const desuscribirEntregas = suscribirEntregas(cargarEntregas)
    return () => {
      desuscribir?.()
      desuscribirPedidos?.()
      desuscribirEntregas?.()
    }
  }, [autenticado, cargar, cargarPedidos, cargarEntregas])

  // ---- Acciones ----
  const conManejo = (fn) => async (...args) => {
    try {
      const resultado = await fn(...args)
      if (Array.isArray(resultado)) setProductos(resultado)
      else await cargar()
      setErrorDatos('')
    } catch (e) {
      setErrorDatos(e.message)
      throw e
    }
  }

  // Acciones sobre pedidos
  const conManejoPedidos = (fn) => async (...args) => {
    try {
      const resultado = await fn(...args)
      if (Array.isArray(resultado)) setPedidos(resultado)
      else await cargarPedidos()
      setErrorDatos('')
    } catch (e) {
      setErrorDatos(e.message)
    }
  }

  const onCambiarEstadoPedido = conManejoPedidos(cambiarEstadoPedido)
  const onEliminarPedido = conManejoPedidos(eliminarPedido)

  const onCrear = conManejo(crearProducto)
  const onActualizar = conManejo(actualizarProducto)
  const onEliminar = conManejo(eliminarProducto)
  const onRestaurar = conManejo(restaurarSemilla)

  // Reordenar va aparte: la lista se pinta ANTES de guardar para que la
  // flecha responda al instante y no haya que esperar a la base de datos.
  // Si el guardado falla, se recarga lo que sí está guardado.
  //
  // Recibe los productos de UNA sección (La colección o Decants) y el
  // campo de orden de esa sección: cada una se ordena por separado.
  const onReordenar = async (seccion, campo) => {
    setProductos((todos) => aplicarOrden(todos, seccion, campo))
    try {
      const guardada = await guardarOrden(seccion, campo)
      if (Array.isArray(guardada)) setProductos(guardada)
      setErrorDatos('')
    } catch (e) {
      setErrorDatos(e.message)
      await cargar()
    }
  }

  // Acciones sobre entregas. Cada una devuelve la lista ya guardada
  // (o null si no hubo cambios) y se refresca desde ahí.
  const conManejoEntregas = (fn) => async (...args) => {
    try {
      const resultado = await fn(...args)
      if (Array.isArray(resultado)) setEntregas(resultado)
      else await cargarEntregas()
      setErrorEntregas('')
    } catch (e) {
      setErrorEntregas(e.message)
      throw e
    }
  }

  const onCrearEntrega = conManejoEntregas(crearEntrega)
  const onActualizarEntrega = conManejoEntregas(actualizarEntrega)
  const onEliminarEntrega = conManejoEntregas(eliminarEntrega)

  // El orden se pinta ANTES de guardar para que la flecha responda al
  // instante, igual que en el catálogo.
  const onReordenarEntregas = async (nuevaLista) => {
    setEntregas(nuevaLista)
    try {
      const guardada = await guardarOrdenEntregas(nuevaLista)
      if (Array.isArray(guardada)) setEntregas(guardada)
      setErrorEntregas('')
    } catch (e) {
      setErrorEntregas(e.message)
      await cargarEntregas()
    }
  }

  const entrar = async (e) => {
    e.preventDefault()
    setEntrando(true)
    setError('')
    try {
      await iniciarSesion(email, clave)
      setAutenticado(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setEntrando(false)
    }
  }

  const salir = async () => {
    await cerrarSesion()
    setAutenticado(false)
    setClave('')
  }

  if (verificando) {
    return <div className="adm-login"><p className="adm-sub">Cargando…</p></div>
  }

  // ---- Sin Supabase no hay panel (la autenticación vive en el backend) ----
  if (modoLocal) {
    return (
      <div className="adm-login">
        <div className="adm-login-card">
          <img src={marca.logo} alt={marca.nombre} className="adm-login-logo" />
          <h1 className="adm-login-titulo">Panel no disponible</h1>
          <p className="adm-sub" style={{ textAlign: 'center' }}>
            Falta conectar Supabase. Revisa el archivo{' '}
            <code>CONFIGURAR-SUPABASE.md</code> del proyecto.
          </p>
          <a href="/" className="adm-login-volver">Volver a la tienda</a>
        </div>
      </div>
    )
  }

  // ---- Pantalla de acceso ----
  if (!autenticado) {
    return (
      <div className="adm-login">
        <form className="adm-login-card" onSubmit={entrar}>
          <img src={marca.logo} alt={marca.nombre} className="adm-login-logo" />
          <h1 className="adm-login-titulo">Panel administrativo</h1>

          <label className="adm-campo">
            <span>Correo</span>
            <input
              className="adm-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
              autoFocus
            />
          </label>

          <label className="adm-campo">
            <span>Contraseña</span>
            <input
              className="adm-input"
              type="password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </label>

          {error && <p className="adm-error">{error}</p>}

          <button type="submit" className="adm-btn adm-btn-primary adm-btn-full" disabled={entrando}>
            {entrando ? 'Entrando…' : 'Entrar'}
          </button>

          <a href="/" className="adm-login-volver">Volver a la tienda</a>
        </form>
      </div>
    )
  }

  // ---- Panel ----
  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <img src={marca.logo} alt={marca.nombre} className="adm-sidebar-logo" />

        <nav className="adm-nav">
          <button
            className={vista === 'dashboard' ? 'activo' : ''}
            onClick={() => { setVista('dashboard'); setFiltroExterno(null) }}
          >
            <ChartBar size={19} weight="light" /> Dashboard
          </button>
          <button
            className={vista === 'pedidos' ? 'activo' : ''}
            onClick={() => setVista('pedidos')}
          >
            <Receipt size={19} weight="light" /> Pedidos
            {pedidos.filter((p) => p.estado === 'pendiente').length > 0 && (
              <span className="adm-nav-badge">
                {pedidos.filter((p) => p.estado === 'pendiente').length}
              </span>
            )}
          </button>
          <button
            className={vista === 'productos' ? 'activo' : ''}
            onClick={() => { setVista('productos'); setFiltroExterno(null) }}
          >
            <Package size={19} weight="light" /> Productos
          </button>
          <button
            className={vista === 'entregas' ? 'activo' : ''}
            onClick={() => setVista('entregas')}
          >
            <Images size={19} weight="light" /> Entregas
          </button>
        </nav>

        <div className="adm-sidebar-pie">
          <a href="/" className="adm-sidebar-link">
            <ArrowSquareOut size={17} /> Ver tienda
          </a>
          <button className="adm-sidebar-link" onClick={salir}>
            <SignOut size={17} /> Salir
          </button>
        </div>
      </aside>

      <main className="adm-main">
        {modoLocal ? (
          <div className="adm-aviso">
            <Warning size={18} weight="light" />
            <p>
              <strong>Modo local:</strong> los cambios se guardan solo en este
              navegador. Configura Supabase (ver <code>supabase/setup.sql</code>) para
              que sean permanentes y tus clientes los vean.
            </p>
          </div>
        ) : (
          <div className="adm-aviso adm-aviso-ok">
            <Database size={18} weight="light" />
            <p>Conectado a Supabase. Los cambios se guardan en la base de datos.</p>
          </div>
        )}

        {errorDatos && (
          <div className="adm-aviso adm-aviso-error">
            <Warning size={18} weight="light" />
            <p>{errorDatos}</p>
          </div>
        )}

        {errorPedidos && (
          <div className="adm-aviso adm-aviso-error">
            <Warning size={18} weight="light" />
            <p>{errorPedidos}</p>
          </div>
        )}

        {/* Solo molesta en su propia sección: si falta el SQL de entregas,
            el resto del panel no tiene por qué mostrar el aviso. */}
        {errorEntregas && vista === 'entregas' && (
          <div className="adm-aviso adm-aviso-error">
            <Warning size={18} weight="light" />
            <p>{errorEntregas}</p>
          </div>
        )}

        {vista === 'dashboard' ? (
          <Dashboard
            productos={productos}
            pedidos={pedidos}
            onVerProductos={(filtro) => {
              setFiltroExterno(filtro)
              setVista('productos')
            }}
            onVerPedidos={() => setVista('pedidos')}
          />
        ) : vista === 'entregas' ? (
          <EntregasAdmin
            entregas={entregas}
            onSubirFoto={subirFotoEntrega}
            onCrear={onCrearEntrega}
            onActualizar={onActualizarEntrega}
            onEliminar={onEliminarEntrega}
            onReordenar={onReordenarEntregas}
          />
        ) : vista === 'pedidos' ? (
          <PedidosAdmin
            pedidos={pedidos}
            onCambiarEstado={onCambiarEstadoPedido}
            onEliminar={onEliminarPedido}
          />
        ) : (
          <ProductosAdmin
            productos={productos}
            onCrear={onCrear}
            onActualizar={onActualizar}
            onEliminar={onEliminar}
            onReordenar={onReordenar}
            onRestaurar={onRestaurar}
            onSubirImagen={subirImagen}
            filtroExterno={filtroExterno}
            onLimpiarFiltro={() => setFiltroExterno(null)}
          />
        )}
      </main>
    </div>
  )
}
