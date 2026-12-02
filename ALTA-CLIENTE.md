# Dar de alta un cliente nuevo (web + backend)

Esta guía explica, paso a paso, cómo poner en marcha la plataforma para
un negocio nuevo. El modelo es **"instancias separadas"**: el mismo código
sirve para todos, pero **cada cliente tiene su propio despliegue y su propia
base de datos vacía**. Nada se comparte entre clientes.

> La app móvil se da de alta aparte, con su propia guía: `marcas/README.md`
> en el repo DreamDayMobile.

---

## Antes de empezar: lo que crearás para el cliente

Una cuenta/recurso **nuevo y vacío** por cliente:

| Recurso | Para qué | Dónde |
|---|---|---|
| Base de datos | Guardar sus cotizaciones y servicios | MongoDB Atlas (gratis) |
| Backend | La API del negocio | Render |
| Frontend (web) | La página que ven sus clientes | Vercel |
| Cuenta de correo | Enviar códigos y avisos | Brevo |
| Imágenes | Fotos de los servicios | Cloudinary |
| Calendario *(opcional)* | Agendar eventos | Google Calendar |

Regla de oro: **base de datos nueva y vacía, y un `JWT_SECRET` único**. Nunca
reutilizar los de otro cliente.

---

## Paso 1 — Base de datos vacía (MongoDB Atlas)
1. Crea un **cluster** (o una base nueva dentro de uno existente).
2. Crea un usuario de base de datos con contraseña.
3. Copia la **cadena de conexión** (`mongodb+srv://...`). Esa es `MONGODB_URI`.

## Paso 2 — Genera el secreto único
En una terminal:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Guarda ese texto: es el `JWT_SECRET` de **este** cliente.

## Paso 3 — Correo (Brevo) e imágenes (Cloudinary)
- **Brevo:** crea una API key (`BREVO_API_KEY`) y verifica un remitente
  (`BREVO_SENDER_EMAIL`, puede ser un Gmail).
- **Cloudinary:** usa una cuenta propia del cliente, **o** la misma cuenta
  con una carpeta propia poniendo `CLOUDINARY_CARPETA` (por defecto usa `BRAND_ID`).

## Paso 4 — Backend en Render
1. **New → Web Service**, conecta el repositorio.
2. **Root Directory:** `backend`
3. **Build Command:** `npm install`
4. **Start Command:** `npm start`
5. En **Environment**, agrega las variables (ver `backend/.env.example`). Las imprescindibles:

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | la del Paso 1 |
| `JWT_SECRET` | el del Paso 2 |
| `FRONTEND_URL` | el dominio de Vercel (Paso 6) |
| `BRAND_NAME` | nombre del negocio |
| `BRAND_ID` | id corto sin espacios (ej. `fiestasluna`) |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | correo |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | imágenes |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | admin inicial |

> Si falta `MONGODB_URI` o `JWT_SECRET`, el backend **no arranca** y lo dice
> en los logs. Es a propósito, para no subir un cliente inseguro.

## Paso 5 — Crear el admin y el catálogo inicial (una sola vez)
El seed crea el usuario administrador y un catálogo de arranque.
**⚠ Borra lo que haya en la base**, así que córrelo **solo en la base vacía nueva**.

Desde tu compu, apuntando a la base del cliente:
```bash
cd backend
# Windows PowerShell:
$env:MONGODB_URI="...la del cliente..."; $env:SEED_ADMIN_EMAIL="admin@sunegocio.mx"; $env:SEED_ADMIN_PASSWORD="UnaClaveFuerte123!"; npm run seed
```
Después, el admin entra a la web y **edita el catálogo** (categorías y servicios)
desde el panel. No hace falta tocar código.

## Paso 6 — Frontend en Vercel
1. **Add New → Project**, importa el repositorio.
2. **Root Directory:** `frontend`  ·  **Framework:** Vite  ·  **Build:** `npm run build`  ·  **Output:** `dist`
3. En **Environment Variables**, agrega las de `frontend/.env.example`. Las clave:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | la URL del backend de Render, terminada en `/api` |
| `VITE_BRAND_NAME` | nombre del negocio |
| `VITE_BRAND_ESLOGAN`, `VITE_BRAND_TAGLINE` | frases |
| `VITE_COLOR_PRINCIPAL` … `VITE_COLOR_FONDO` | colores (hex) |
| `VITE_BRAND_EMAIL`, `VITE_BRAND_TELEFONO`, `VITE_WHATSAPP` | contacto |

> En el panel de Vercel los colores van **sin comillas** (`#2E8B57`).
> Solo en archivos `.env` locales necesitan comillas por el `#`.

4. **Logo:** reemplaza `frontend/public/logo.png` y `frontend/public/favicon.png`
   con los del cliente (o usa `VITE_BRAND_LOGO`).

## Paso 7 — Conectar web ↔ backend
1. Copia el dominio que te dio Vercel (ej. `https://fiestasluna.vercel.app`).
2. Ponlo como `FRONTEND_URL` en Render y **vuelve a desplegar** el backend
   (esto permite que la web hable con la API — es el CORS).

---

## Verificar que quedó bien aislado
- [ ] La web abre con el **nombre y los colores** del cliente.
- [ ] En la base de datos del cliente **solo** están sus datos (no los de otro).
- [ ] El `JWT_SECRET` es **distinto** al de los demás clientes.
- [ ] Las imágenes se guardan en **su** carpeta de Cloudinary.
- [ ] Puedes **entrar al panel** con el admin del Paso 5.
- [ ] Haces una **cotización de prueba** desde la web y llega el correo.
- [ ] El código de la cotización usa **su** prefijo (ej. `FL2611-...`).

## Recordatorios
- No uses el nombre, logo, fotos ni datos de otro negocio.
- El aviso de privacidad y el cumplimiento legal final son responsabilidad
  del negocio cliente; pon sus datos en las variables `VITE_LEGAL_*`.
- Revisa con un abogado de quién es el código, según lo acordado con el cliente.
