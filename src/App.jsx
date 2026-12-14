import { useState, useEffect } from 'react';
import './App.css';

const API_BASE = 'http://127.0.0.1:8000/api';

function App() {
  const [token, setToken] = useState(localStorage.getItem('jwt_access') || '');
  const [usuario, setUsuario] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pestanaActiva, setPestanaActiva] = useState('vehiculos');

  // --- Estados Vehículos ---
  const [vehiculos, setVehiculos] = useState([]);
  const [tiposVehiculo, setTiposVehiculo] = useState([]);
  const [filtroVehiculo, setFiltroVehiculo] = useState('');
  const [editandoId, setEditandoId] = useState(null);
  const [formVehiculo, setFormVehiculo] = useState({
    tipo_vehiculo: '',
    patente: '',
    marca: '',
    modelo: '',
    anio: 2024,
    disponible: true,
    estado: 'Disponible',
  });

  // --- Estados Viajes ---
  const [viajes, setViajes] = useState([]);
  const [conductores, setConductores] = useState([]);
  const [formViaje, setFormViaje] = useState({
    vehiculo: '',
    conductor: '',
    origen: '',
    destino: '',
    estado: 'Programado',
    observaciones: '',
  });

  // --- Estados Integración Sucursal (/api/v1/) ---
  const [recepcionesSucursal, setRecepcionesSucursal] = useState([]);
  const [respuestaSucursalRaw, setRespuestaSucursalRaw] = useState('');

  // --- Alertas ---
  const [errorMsg, setErrorMsg] = useState('');
  const [exitoMsg, setExitoMsg] = useState('');

  const manejarErrorHTTP = async (respuesta) => {
    let detalle = '';
    try {
      const data = await respuesta.json();
      detalle = data.error || data.detail || JSON.stringify(data);
    } catch {
      detalle = '';
    }

    if (respuesta.status === 401) {
      cerrarSesion();
      setErrorMsg('Sesión expirada o token inválido (HTTP 401). Vuelve a iniciar sesión.');
    } else if (respuesta.status === 403) {
      setErrorMsg('Acceso denegado (HTTP 403). No tienes permisos suficientes.');
    } else if (respuesta.status === 404) {
      setErrorMsg('El registro solicitado no existe (HTTP 404).');
    } else if (respuesta.status === 400) {
      setErrorMsg(`No se pudo procesar la solicitud (HTTP 400): ${detalle}`);
    } else if (respuesta.status === 503) {
      setErrorMsg(`Sucursal sin conexión (HTTP 503): ${detalle}`);
    } else if (respuesta.status >= 500) {
      setErrorMsg('Error interno en el servidor Django (HTTP 500).');
    } else {
      setErrorMsg(`Error inesperado (${respuesta.status}).`);
    }
  };

  useEffect(() => {
    if (token) {
      cargarPerfil();
      cargarTiposVehiculo();
      cargarVehiculos();
      cargarConductores();
      cargarViajes();
    }
  }, [token]);

  const iniciarSesion = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setExitoMsg('');

    try {
      const res = await fetch(`${API_BASE}/v0/auth/login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (res.status === 401) {
        setErrorMsg('Usuario o contraseña incorrectos (HTTP 401).');
        return;
      }
      if (!res.ok) {
        await manejarErrorHTTP(res);
        return;
      }

      const data = await res.json();
      localStorage.setItem('jwt_access', data.access);
      setToken(data.access);
      setUsername('');
      setPassword('');
    } catch {
      setErrorMsg('No se pudo conectar con Django. Verifica que esté encendido en el puerto 8000.');
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem('jwt_access');
    setToken('');
    setUsuario(null);
    setVehiculos([]);
    setViajes([]);
  };

  const copiarTokenJWT = () => {
    navigator.clipboard.writeText(token);
    setErrorMsg('');
    setExitoMsg('Token JWT copiado al portapapeles. Ya puedes enviárselo a tu compañera.');
  };

  const cargarPerfil = async () => {
    try {
      const res = await fetch(`${API_BASE}/v0/auth/me/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setUsuario(await res.json());
      else await manejarErrorHTTP(res);
    } catch {
      setErrorMsg('Error de red al verificar la sesión.');
    }
  };

  const cargarTiposVehiculo = async () => {
    try {
      const res = await fetch(`${API_BASE}/v0/tipos-vehiculo/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTiposVehiculo(data);
        if (data.length > 0 && !formVehiculo.tipo_vehiculo) {
          setFormVehiculo((prev) => ({ ...prev, tipo_vehiculo: data[0].id }));
        }
      }
    } catch { /* controlado en cargarVehiculos */ }
  };

  const cargarVehiculos = async () => {
    try {
      const res = await fetch(`${API_BASE}/v0/vehiculos/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setVehiculos(data);
        if (data.length > 0 && !formViaje.vehiculo) {
          setFormViaje((prev) => ({ ...prev, vehiculo: data[0].id }));
        }
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('No se pudo cargar la flota desde el servidor.');
    }
  };

  const cargarConductores = async () => {
    try {
      const res = await fetch(`${API_BASE}/v0/conductores/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConductores(data);
        if (data.length > 0 && !formViaje.conductor) {
          setFormViaje((prev) => ({ ...prev, conductor: data[0].id }));
        }
      }
    } catch { /* controlado en cargarViajes */ }
  };

  const cargarViajes = async () => {
    try {
      const res = await fetch(`${API_BASE}/v0/viajes/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setViajes(await res.json());
    } catch { /* controlado */ }
  };

  // --- CRUD Vehículos ---
  const guardarVehiculo = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setExitoMsg('');

    const url = editandoId
      ? `${API_BASE}/v0/vehiculos/${editandoId}/`
      : `${API_BASE}/v0/vehiculos/`;
    const metodo = editandoId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method: metodo,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formVehiculo,
          tipo_vehiculo: Number(formVehiculo.tipo_vehiculo),
          anio: Number(formVehiculo.anio),
        }),
      });

      if (res.ok) {
        setExitoMsg(editandoId ? 'Vehículo actualizado correctamente.' : 'Vehículo registrado en la flota.');
        limpiarFormVehiculo();
        cargarVehiculos();
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error de conexión al guardar el vehículo.');
    }
  };

  const prepararEdicion = (v) => {
    setErrorMsg('');
    setExitoMsg('');
    setEditandoId(v.id);
    setFormVehiculo({
      tipo_vehiculo: v.tipo_vehiculo,
      patente: v.patente,
      marca: v.marca,
      modelo: v.modelo,
      anio: v.anio,
      disponible: v.disponible,
      estado: v.estado,
    });
  };

  const limpiarFormVehiculo = () => {
    setEditandoId(null);
    setFormVehiculo({
      tipo_vehiculo: tiposVehiculo.length > 0 ? tiposVehiculo[0].id : '',
      patente: '',
      marca: '',
      modelo: '',
      anio: 2024,
      disponible: true,
      estado: 'Disponible',
    });
  };

  const eliminarVehiculo = async (id) => {
    if (!window.confirm('¿Seguro que deseas eliminar este vehículo?')) return;
    setErrorMsg('');
    setExitoMsg('');

    try {
      const res = await fetch(`${API_BASE}/v0/vehiculos/${id}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 204) {
        setExitoMsg('Vehículo eliminado correctamente.');
        cargarVehiculos();
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error de conexión al eliminar el vehículo.');
    }
  };

  // --- CRUD Viajes ---
  const crearViaje = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setExitoMsg('');

    try {
      const res = await fetch(`${API_BASE}/v0/viajes/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formViaje,
          vehiculo: Number(formViaje.vehiculo),
          conductor: Number(formViaje.conductor),
        }),
      });

      if (res.ok) {
        setExitoMsg('Nuevo viaje programado correctamente.');
        setFormViaje((prev) => ({ ...prev, origen: '', destino: '', observaciones: '' }));
        cargarViajes();
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error de conexión al registrar el viaje.');
    }
  };

  const cambiarEstadoViaje = async (id, nuevoEstado) => {
    setErrorMsg('');
    setExitoMsg('');
    try {
      const res = await fetch(`${API_BASE}/v0/viajes/${id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ estado: nuevoEstado }),
      });

      if (res.ok) {
        setExitoMsg(`Estado del viaje #${id} actualizado a "${nuevoEstado}".`);
        cargarViajes();
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error al actualizar el estado del viaje.');
    }
  };

// --- Consumo API Tienda MusicPro (/api/v1/cliente/) ---
  const consultarDespachosTienda = async () => {
    setErrorMsg('');
    setExitoMsg('');
    try {
      const res = await fetch(`${API_BASE}/v1/cliente/despachos-pendientes/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setRespuestaSucursalRaw(JSON.stringify(data, null, 2));

      if (res.ok) {
        const lista = Array.isArray(data) ? data : data.despachos || data.resultados || [];
        setRecepcionesSucursal(lista);
        setExitoMsg('Conexión exitosa con Tienda MusicPro: despachos pendientes cargados.');
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('No se pudo contactar con Tienda MusicPro.');
    }
  };

  const confirmarRetiroTienda = async (ventaId) => {
    setErrorMsg('');
    setExitoMsg('');
    try {
      const res = await fetch(`${API_BASE}/v1/cliente/confirmaciones-retiro/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ venta_id: ventaId }),
      });
      const data = await res.json();
      setRespuestaSucursalRaw(JSON.stringify(data, null, 2));

      if (res.ok) {
        setExitoMsg(`Retiro de venta #${ventaId} confirmado en Tienda MusicPro.`);
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error al confirmar el retiro en Tienda MusicPro.');
    }
  };

  const confirmarEntregaTienda = async (ventaId) => {
    setErrorMsg('');
    setExitoMsg('');
    try {
      const res = await fetch(`${API_BASE}/v1/cliente/confirmaciones-entrega/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ venta_id: ventaId }),
      });
      const data = await res.json();
      setRespuestaSucursalRaw(JSON.stringify(data, null, 2));

      if (res.ok) {
        setExitoMsg(`Entrega final de venta #${ventaId} confirmada en Tienda MusicPro.`);
      } else {
        await manejarErrorHTTP(res);
      }
    } catch {
      setErrorMsg('Error al confirmar la entrega en Tienda MusicPro.');
    }
  };

  const vehiculosFiltrados = vehiculos.filter(
    (v) =>
      v.patente.toLowerCase().includes(filtroVehiculo.toLowerCase()) ||
      v.marca.toLowerCase().includes(filtroVehiculo.toLowerCase()) ||
      v.modelo.toLowerCase().includes(filtroVehiculo.toLowerCase())
  );

  // ============================================================================
  // PANTALLA DE LOGIN
  // ============================================================================
  if (!token) {
    return (
      <div className="login-wrapper">
        <div className="card login-card">
          <h1>MusicPro Transporte</h1>
          <p className="subtitle">Acceso al Panel React • Autenticación JWT</p>

          {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

          <form onSubmit={iniciarSesion}>
            <label>Usuario</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ej: isidora"
              required
            />

            <label>Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />

            <button type="submit" className="btn-primary">
              Ingresar al Sistema
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ============================================================================
  // PANEL PRINCIPAL
  // ============================================================================
  return (
    <div className="app-container">
      <header className="topbar">
        <div>
          <h2>MusicPro Transporte</h2>
          <span className="badge-jwt">
            <span className="dot-online"></span>
            Sesión JWT activa • <strong>{usuario ? usuario.username : 'Cargando...'}</strong>
          </span>
        </div>
        <div className="topbar-actions">
          <button onClick={copiarTokenJWT} className="btn-secondary">
            Copiar Token JWT
          </button>
          <button onClick={cerrarSesion} className="btn-danger">
            Cerrar Sesión
          </button>
        </div>
      </header>

      <nav className="tabs-bar">
        <button
          className={`tab-btn ${pestanaActiva === 'vehiculos' ? 'active' : ''}`}
          onClick={() => { setPestanaActiva('vehiculos'); setErrorMsg(''); setExitoMsg(''); }}
        >
          Flota de Vehículos ({vehiculos.length})
        </button>
        <button
          className={`tab-btn ${pestanaActiva === 'viajes' ? 'active' : ''}`}
          onClick={() => { setPestanaActiva('viajes'); setErrorMsg(''); setExitoMsg(''); }}
        >
          Gestión de Viajes ({viajes.length})
        </button>
        <button
          className={`tab-btn ${pestanaActiva === 'sucursal' ? 'active' : ''}`}
          onClick={() => { setPestanaActiva('sucursal'); setErrorMsg(''); setExitoMsg(''); }}
        >
          Integración Sucursal (API v1)
        </button>
      </nav>

      {errorMsg && <div className="alert alert-error">{errorMsg}</div>}
      {exitoMsg && <div className="alert alert-success">{exitoMsg}</div>}

      {/* ======================================================================
          PESTAÑA 1: VEHÍCULOS
      ====================================================================== */}
      {pestanaActiva === 'vehiculos' && (
        <div className="grid-layout">
          <section className="card">
            <h3>{editandoId ? `Editar Vehículo #${editandoId}` : 'Registrar Nuevo Vehículo'}</h3>
            <form onSubmit={guardarVehiculo}>
              <label>Tipo de Vehículo</label>
              <select
                value={formVehiculo.tipo_vehiculo}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, tipo_vehiculo: e.target.value })}
                required
              >
                {tiposVehiculo.map((t) => (
                  <option key={t.id} value={t.id}>{t.nombre}</option>
                ))}
              </select>

              <label>Patente</label>
              <input
                type="text"
                placeholder="Ej: ABCD-12"
                value={formVehiculo.patente}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, patente: e.target.value.toUpperCase() })}
                required
              />

              <label>Marca</label>
              <input
                type="text"
                placeholder="Ej: Hyundai"
                value={formVehiculo.marca}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, marca: e.target.value })}
                required
              />

              <label>Modelo</label>
              <input
                type="text"
                placeholder="Ej: H1"
                value={formVehiculo.modelo}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, modelo: e.target.value })}
                required
              />

              <label>Año</label>
              <input
                type="number"
                value={formVehiculo.anio}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, anio: e.target.value })}
                required
              />

              <label>Estado Operativo</label>
              <select
                value={formVehiculo.estado}
                onChange={(e) => setFormVehiculo({ ...formVehiculo, estado: e.target.value })}
              >
                <option value="Disponible">Disponible</option>
                <option value="Operativo">Operativo</option>
                <option value="En Mantención">En Mantención</option>
              </select>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={formVehiculo.disponible}
                  onChange={(e) => setFormVehiculo({ ...formVehiculo, disponible: e.target.checked })}
                />
                Disponible para asignar viajes
              </label>

              <div className="btn-group">
                <button type="submit" className="btn-primary">
                  {editandoId ? 'Guardar Cambios' : 'Registrar Vehículo'}
                </button>
                {editandoId && (
                  <button type="button" onClick={limpiarFormVehiculo} className="btn-secondary">
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="card">
            <div className="table-header">
              <h3>Flota Registrada ({vehiculosFiltrados.length})</h3>
              <div className="table-controls">
                <input
                  type="text"
                  className="search-input"
                  placeholder="Buscar patente o marca..."
                  value={filtroVehiculo}
                  onChange={(e) => setFiltroVehiculo(e.target.value)}
                />
                <button onClick={cargarVehiculos} className="btn-secondary">
                  Actualizar
                </button>
              </div>
            </div>

            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Patente</th>
                    <th>Vehículo</th>
                    <th>Tipo</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {vehiculosFiltrados.map((v) => (
                    <tr key={v.id}>
                      <td>{v.id}</td>
                      <td><strong>{v.patente}</strong></td>
                      <td>{v.marca} {v.modelo} ({v.anio})</td>
                      <td>{v.tipo_vehiculo_nombre}</td>
                      <td>
                        <span className={`pill ${v.disponible ? 'pill-ok' : 'pill-warn'}`}>
                          {v.estado}
                        </span>
                      </td>
                      <td className="actions-cell">
                        <button onClick={() => prepararEdicion(v)} className="btn-edit">
                          Editar
                        </button>
                        <button onClick={() => eliminarVehiculo(v.id)} className="btn-delete">
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ======================================================================
          PESTAÑA 2: VIAJES
      ====================================================================== */}
      {pestanaActiva === 'viajes' && (
        <div className="grid-layout">
          <section className="card">
            <h3>Programar Nuevo Viaje</h3>
            <form onSubmit={crearViaje}>
              <label>Vehículo Asignado</label>
              <select
                value={formViaje.vehiculo}
                onChange={(e) => setFormViaje({ ...formViaje, vehiculo: e.target.value })}
                required
              >
                {vehiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.patente} — {v.marca} {v.modelo}
                  </option>
                ))}
              </select>

              <label>Conductor Asignado</label>
              <select
                value={formViaje.conductor}
                onChange={(e) => setFormViaje({ ...formViaje, conductor: e.target.value })}
                required
              >
                {conductores.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre} ({c.licencia})</option>
                ))}
              </select>

              <label>Origen</label>
              <input
                type="text"
                placeholder="Ej: Bodega Central Pudahuel"
                value={formViaje.origen}
                onChange={(e) => setFormViaje({ ...formViaje, origen: e.target.value })}
                required
              />

              <label>Destino (Sucursal)</label>
              <input
                type="text"
                placeholder="Ej: Sucursal Puente Alto"
                value={formViaje.destino}
                onChange={(e) => setFormViaje({ ...formViaje, destino: e.target.value })}
                required
              />

              <label>Observaciones</label>
              <input
                type="text"
                placeholder="Detalle opcional de la carga..."
                value={formViaje.observaciones}
                onChange={(e) => setFormViaje({ ...formViaje, observaciones: e.target.value })}
              />

              <button type="submit" className="btn-primary">
                Crear Viaje
              </button>
            </form>
          </section>

          <section className="card">
            <div className="table-header">
              <h3>Historial de Viajes ({viajes.length})</h3>
              <button onClick={cargarViajes} className="btn-secondary">
                Actualizar
              </button>
            </div>

            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Ruta</th>
                    <th>Conductor</th>
                    <th>Estado</th>
                    <th>Cambiar Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {viajes.slice(0, 25).map((viaje) => (
                    <tr key={viaje.id}>
                      <td>#{viaje.id}</td>
                      <td>
                        <strong>{viaje.origen}</strong> → {viaje.destino}
                      </td>
                      <td>{viaje.conductor_nombre}</td>
                      <td>
                        <span
                          className={`pill ${
                            viaje.estado === 'Finalizado'
                              ? 'pill-ok'
                              : viaje.estado === 'Cancelado'
                              ? 'pill-danger'
                              : 'pill-info'
                          }`}
                        >
                          {viaje.estado}
                        </span>
                      </td>
                      <td className="actions-cell">
                        {viaje.estado !== 'Finalizado' && (
                          <button
                            onClick={() => cambiarEstadoViaje(viaje.id, 'Finalizado')}
                            className="btn-edit"
                          >
                            Finalizar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ======================================================================
          PESTAÑA 3: INTEGRACIÓN CON SUCURSAL (/api/v1/)
      ====================================================================== */}
      {pestanaActiva === 'sucursal' && (
        <section className="card">
          <div className="table-header">
            <h3>Integración con Tienda MusicPro (/api/v1/)</h3>
            <div className="table-controls">
              <button onClick={() => confirmarRetiroTienda(1)} className="btn-secondary">
                Confirmar Retiro #1
              </button>
              <button onClick={() => confirmarEntregaTienda(1)} className="btn-secondary">
                Confirmar Entrega #1
              </button>
              <button onClick={consultarDespachosTienda} className="btn-primary" style={{ marginTop: 0, width: 'auto' }}>
                Consultar Despachos Pendientes
              </button>
            </div>
          </div>

          <div className="info-box">
            <strong>Tu endpoint Proveedor para enviar a Ignacia:</strong>{' '}
            <span className="code-inline">http://192.168.100.27:8000/api/v1</span>
            <p style={{ marginTop: '6px' }}>
              Envíale esa URL junto con tu <strong>Token JWT</strong> (usando el botón de arriba). Tu sistema ya está apuntando a Tienda en <span className="code-inline">http://192.168.100.101:8000/api/v1</span>.
            </p>
          </div>

          {recepcionesSucursal.length > 0 && (
            <div className="table-responsive" style={{ marginBottom: '16px' }}>
              <table>
                <thead>
                  <tr>
                    <th>Venta ID</th>
                    <th>Detalle</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {recepcionesSucursal.map((item, idx) => {
                    const idVenta = item.venta_id || item.id || 1;
                    return (
                      <tr key={idVenta + '-' + idx}>
                        <td>#{idVenta}</td>
                        <td>{JSON.stringify(item)}</td>
                        <td className="actions-cell">
                          <button onClick={() => confirmarRetiroTienda(idVenta)} className="btn-edit">
                            Confirmar Retiro
                          </button>
                          <button onClick={() => confirmarEntregaTienda(idVenta)} className="btn-delete">
                            Confirmar Entrega
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {respuestaSucursalRaw && (
            <div>
              <label>Última respuesta JSON recibida desde Tienda MusicPro:</label>
              <pre
                style={{
                  background: '#0b0b0e',
                  padding: '14px',
                  borderRadius: '8px',
                  border: '1px solid #272732',
                  color: '#a78bfa',
                  overflowX: 'auto',
                  fontSize: '0.84rem',
                  marginTop: '6px',
                }}
              >
                {respuestaSucursalRaw}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default App;