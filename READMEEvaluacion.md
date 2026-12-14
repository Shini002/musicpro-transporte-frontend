# MusicPro Transporte — Frontend React

Interfaz web desarrollada en **React + Vite** para la administración de flota y viajes de **MusicPro Transporte**, conectada al backend Django mediante autenticación **JWT Bearer** (`/api/v0/`).

## Requisitos previos

- Node.js 18 o superior (`npm`)
- Backend Django (`musicpro-transporte-backend`) corriendo en `http://127.0.0.1:8000`

## Instalación y ejecución

1. **Clonar el repositorio e ingresar al proyecto:**
   ```bash
   git clone [https://github.com/Shini002/musicpro-transporte-frontend.git](https://github.com/Shini002/musicpro-transporte-frontend.git)
   cd musicpro-transporte-frontend
   ```

2. **Instalar las dependencias:**
   ```powershell
   npm install
   ```

3. **Ejecutar el servidor de desarrollo:**
   ```powershell
   npm run dev
   ```

4. **Abrir la aplicación en el navegador:**
   Ingresar a `http://localhost:5173` e iniciar sesión con las credenciales de prueba (`isidora` / `1234` o `operador` / `1234`).

## Funcionalidades principales

- **Inicio de sesión JWT:** Autenticación contra `POST /api/v0/auth/login/` con almacenamiento de token y manejo de expiración/cierre de sesión (`401`).
- **Gestión de Flota (CRUD completo):** Listado, búsqueda por patente/marca, creación (`201`), edición completa/parcial (`200`) y eliminación (`204`) con control de permisos por rol (`403` para usuarios sin privilegios de administrador).
- **Gestión de Viajes:** Visualización y programación de despachos asociados a vehículos y conductores activos.
