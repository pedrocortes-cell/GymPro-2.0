# GymPro 2.0 | Sistema integral de gestión de gimnasios

GymPro 2.0 es una implementación nueva basada en el proyecto académico GymPro (Node.js, HTML, CSS, JavaScript y SQL Server). Está preparada para instalarse localmente, realizar operaciones persistentes y probarse antes de una puesta en producción. **No reemplaza automáticamente tu carpeta ni la base original.**

## 1. Instalación rápida en Windows (VS Code)

Requisito: Node.js 24 o superior. No necesitas instalar XAMPP, SQL Server ni paquetes de npm para la modalidad SQLite. Tu Node.js 24 es suficiente.

1. Descomprime GymPro-2.0.zip en una carpeta nueva (no encima del GymPro anterior).
2. Abre esa carpeta en Visual Studio Code: Archivo > Abrir carpeta.
3. Abre Terminal > Nueva terminal. Comprueba `node -v`.
4. Ejecuta:

   ```powershell
   npm start
   ```

   Si PowerShell bloquea npm.ps1, utiliza `npm.cmd start` o `node server.js`. También puedes abrir `INICIAR-GYMPRO.bat`.

5. Abre http://localhost:3000 en Chrome, Firefox o Edge.
6. Crea el primer usuario administrador. Elige una contraseña **única**, al menos de 12 caracteres. No se requiere código de instalación en localhost.
7. Crea los planes en Membresías, registra socios y empieza con una prueba ficticia.

Los cambios quedan en `data/gympro.sqlite`. No borres esa carpeta. El servidor se detiene con Ctrl+C. Para cambiar el puerto o motor, copia `.env.example` como `.env` y modifica el nuevo archivo.

## 2. Modo demostración (separado de los datos reales)

```powershell
npm run demo
npm run start:demo
```

Abre http://localhost:3001. Usuario: **demo**. Contraseña: **GymProDemo!2026**. Son credenciales públicas EXCLUSIVAMENTE del modo de demostración; todas las personas y movimientos de esa base son ficticios. Nunca utilices ese usuario o contraseña para una instalación real. La base de demostración es `data/demo.sqlite` y no afecta a la principal. Ejecutar el modo demo por primera vez crea los registros; si ya existe, no lo sobreescribe.

## 3. Módulos incluidos

- **Panel:** socios activos, membresías por vencer, ingresos del mes, asistencias, gráfica de siete días y acciones rápidas.
- **Socios:** altas, búsqueda, edición, código de identificación, ficha e historial; archivo/reactivación en lugar de borrado para conservar relaciones.
- **Membresías:** planes y precios editables, asignación y renovación con vigencia calculada; no se permiten solapamientos. La venta y cobro forman una única transacción.
- **Control de acceso:** entrada por código o selección del socio, validación de vigencia, registro de salida, ocupación actual e historial.
- **Pagos:** efectivo, tarjeta (solo registro del medio, no datos de tarjeta), transferencia u otro; folio, recibo imprimible y anulación administrativa con motivo. No es una pasarela de pago ni un sistema fiscal.
- **Clases:** instructor, horario, cupo, reservas con validación de vigencia, cancelación y finalización.
- **Gastos:** categoría, fecha, método, importe, anulación y exportación.
- **Reportes:** filtros por mes, ingresos, egresos, balance registrado, asistencia y exportación CSV.
- **Equipamiento:** estado, área, fecha de revisión, notas y archivo.
- **Usuarios:** rol de administrador o recepción; activación/desactivación; cambio de contraseña.
- **Bitácora:** últimos 200 eventos de actividad.
- **Configuración:** nombre, contacto y dirección del gimnasio; recibos personalizados.

## 4. Flujo recomendado de operación

1. El administrador crea los planes reales, con duración en días y precio en pesos mexicanos.
2. El administrador configura la información comercial y las cuentas de recepción.
3. Recepción registra al socio y le asigna la membresía mediante Membresías > Asignar / renovar.
4. Registra el medio de pago y verifica el recibo. El cobro no se procesa electrónicamente.
5. En la entrada, solicita el código del socio, valida la membresía y registra el acceso. Registra la salida cuando se retire.
6. Al renovar antes del vencimiento, el nuevo plan empieza automáticamente al día siguiente de la última vigencia.
7. Controla vencimientos, reservas y gastos. No se debe conceder acceso manualmente si el sistema lo rechaza sin verificar motivo.
8. Si un pago se capturó de forma incorrecta, el administrador puede anularlo con un motivo. Si tiene membresía asociada, también se anula esa membresía; esto no significa que el dinero se haya devuelto. Revisar operaciones posteriores y reservas relacionadas.
9. Al final de cada jornada, revisa los reportes, concilia los cobros reales y realiza un respaldo.

## 5. Usar SQL Server (opcional)

SQLite es el motor predeterminado, funcional y probado, porque facilita el arranque sin reinstalar componentes. La capa `database/db.js` incluye también un adaptador SQL Server con consultas parametrizadas y transacciones. **No se pudo probar contra tu instancia Pedro\SQLEXPRESS**. Valida la conexión y los módulos en una base de prueba antes de usar información real.

1. En SSMS, respalda tu base anterior `GymPro`. No elimines ni renombres tablas.
2. Ejecuta `database/migration.sql` o crea una base **GymProV2** vacía. Usa una cuenta de aplicación distinta de sa y permisos restringidos a esa base.
3. Desde VS Code ejecuta `npm install mssql`.
4. Copia `.env.example` en `.env`. Establece:

   ```dotenv
   DB_ENGINE=sqlserver
   HOST=127.0.0.1
   PORT=3000
   SQL_SERVER=localhost
   SQL_INSTANCE=SQLEXPRESS
   SQL_DATABASE=GymProV2
   SQL_USER=gympro_app
   SQL_PASSWORD=TU_CONTRASEÑA_REAL
   SQL_ENCRYPT=true
   SQL_TRUST_CERT=false
   ```

   La instancia conocida es Pedro\SQLEXPRESS: usa SQL_SERVER=Pedro si corresponde. Utiliza SQL_INSTANCE cuando SQL Server Browser permita resolver la instancia; si configuraste un puerto TCP fijo, establece SQL_PORT con el puerto real en lugar de SQL_INSTANCE. Para una instancia local con certificado de desarrollo no confiable, solo en pruebas puedes usar SQL_TRUST_CERT=true. Para instalación real configura un certificado confiable y mantén el valor en false.

5. El servidor crea las tablas nuevas con prefijo gp_ al arrancar. La cuenta requiere permisos de creación de tablas solo para inicializar la instalación y permisos de lectura/escritura adecuados para operar después. En producción, reduce permisos una vez creado el esquema.
6. Inicia y crea el administrador de la nueva base.

### Migrar socios históricos desde el GymPro anterior

En SSMS consulta la base original (sin cambiarla):
```sql
SELECT IdSocio, Nombre, Apellido, Telefono, Correo
FROM GymPro.dbo.Socios
ORDER BY IdSocio;
```

Exporta a CSV UTF-8 con comas, encabezados exactamente como arriba y campos entre comillas si contienen comas. Ejemplo ficticio:
```csv
IdSocio,Nombre,Apellido,Telefono,Correo
1,Ana,Ejemplo,5551112222,ana@example.invalid
```

Una vez inicializado el administrador en la nueva base:

```powershell
npm run importar -- "C:\ruta\socios.csv"
```

Se preserva el identificador original en el código GP-LEG-ID. La importación es transaccional, valida campos y evita duplicados al repetirla. **Solo importa socios**; las relaciones reales de pagos, usuarios y membresías del esquema antiguo necesitan revisarse antes de migrarlos. No asignes vigencias ni inventes cobros para los registros antiguos; concilia la información histórica con el responsable del gimnasio.

## 6. Respaldos

SQLite:

```powershell
npm run backup
```

Genera un archivo íntegro con marca de fecha en `backups/`. Conserva una copia cifrada fuera del equipo y prueba su restauración en una carpeta independiente. El respaldo contiene datos personales y hashes de contraseñas: **no lo compartas públicamente**. Para restaurar, detén GymPro, respalda la base vigente primero, restaura una copia a una ruta nueva y configura DB_PATH para que apunte a ella. Valida los registros antes de continuar. No copies exclusivamente el archivo principal mientras el servidor está escribiendo.

SQL Server: realiza respaldos con SSMS (BACKUP DATABASE), prueba el proceso de restauración y utiliza procedimientos de mantenimiento adecuados.

## 7. Seguridad implementada

- Contraseñas con scrypt, salt aleatorio y comparación resistente a diferencias de tiempo.
- Cookies de sesión HttpOnly, SameSite=Strict, sesiones revocables y expiración de 8 horas.
- Límite básico de intentos de autenticación por dirección IP.
- Validación de tipo, longitud, fechas, importe y estados en el servidor.
- Consultas SQL parametrizadas y transacciones.
- Autorización de cada operación en el servidor; niega al personal de recepción funciones administrativas.
- Bloqueo de modificaciones desde otros orígenes, host local por defecto, CSP, protección contra incrustación y otros encabezados HTTP.
- Escape de texto en la interfaz y neutralización de fórmulas en CSV.
- Recibos con folio único, anulación con historial y auditoría para operaciones importantes.
- No solicita tarjetas bancarias, peso corporal ni datos médicos.

### Antes de ponerlo en un gimnasio real

La aplicación está diseñada para un gimnasio independiente con operación centralizada, no para una cadena ni grandes volúmenes. No cuenta con certificación de seguridad ni una auditoría externa. Realiza pruebas con los usuarios reales, pero datos ficticios primero, y valida el motor elegido.

- Por defecto el servidor escucha solo en localhost. No abras el puerto 3000 directamente a Internet.
- Para usarlo en red configura un proxy/reverse proxy HTTPS, un dominio, reglas de firewall y `PUBLIC_ORIGIN=https://...`, `SECURE_COOKIE=true`, `HOST=0.0.0.0` solo si es necesario y restringe el acceso al proceso Node detrás del proxy. No publiques hasta que un responsable técnico verifique la configuración. Si la configuración inicial se abre en red, usa SETUP_TOKEN secreto, aleatorio y de un solo uso operativo; no lo incluyas en archivos compartidos.
- Mantén el sistema operativo, Node y sus dependencias actualizados; verifica npm audit cuando instales mssql.
- Realiza pruebas de permisos, vulnerabilidades (p. ej. OWASP ZAP sobre el propio entorno de prueba), carga, copias de respaldo, recuperación y seguridad de datos antes de producción.
- Necesita una política de privacidad/retención de datos y control de acceso del personal; evita registrar información innecesaria.
- Los recibos son comprobantes internos, **no CFDI**. No hay facturación electrónica, cobro automático con tarjeta, lector biométrico, control físico de torniquete, mensajería automática ni integración bancaria.
- Los totales se calculan a partir de registros del sistema; concilia con caja y bancos.
- El control de acceso es administrativo, no un sistema de seguridad física ni de evacuación.
- El panel carga los registros autorizados juntos y pagina localmente; para grandes volúmenes históricos debe implementarse paginación/agrupación en servidor y medir rendimiento.

## 8. Pruebas

Ejecuta:

```powershell
npm test
```

Incluye una suite de integración HTTP con SQLite temporal y una suite de HTML generado en JavaScript. Las pruebas verifican registro y autenticación, protección de origen, permisos, altas/edición, estados de vigencia, cobros en transacción, rechazo de duplicados, control de entrada y salida, cupo, anulación, mantenimiento, configuración, sesiones, persistencia después de reiniciar y representación de las 12 pantallas. También comprobamos manualmente los scripts de respaldo y la importación repetida de CSV con datos ficticios.

No se pudo ejecutar Chromium en el entorno de desarrollo. Por eso **no se certificó una prueba visual en navegador real ni una conexión a tu SQL Server**. En tu PC prueba las pantallas en Chrome y vista móvil; revisa la consola del navegador y los mensajes del servidor.

## 9. Estructura

```
GymPro-2.0/
  server.js                  Servidor HTTP y seguridad
  domain.js                  Reglas de negocio y validación
  database/
    db.js                    Adaptador SQLite/SQL Server
    schema.js                Esquema relacional
    migration.sql            Preparación SQL Server
  public/
    index.html               Estructura web
    app.js                   Navegación y formularios dinámicos
    styles.css               Diseño responsive
    logo.svg                 Identidad visual
  scripts/
    demo.js                  Datos ficticios aislados
    start-demo.js            Inicio demo en puerto 3001
    backup.js                Respaldo SQLite
    importar.js              Importación no destructiva
  tests/                     Pruebas automatizadas
  .env.example               Configuración de ejemplo
  INICIAR-GYMPRO.bat          Acceso rápido Windows
  package.json
  README.md
```

## 10. Solución de problemas

- **EADDRINUSE**: GymPro anterior u otro proceso usa 3000. Detén el anterior o cambia PORT en .env a 3002.
- **No se reconoce node/npm**: instala/configura Node.js 24 y reinicia VS Code.
- **SQL Server ELOGIN**: revisa credenciales, modo de autenticación y permisos en GymProV2.
- **SQL Server ESOCKET**: verifica servicio SQL Server, TCP/IP, instancia, puerto real y firewall.
- **Certificado SQL Server**: configura el certificado de manera adecuada; evita desactivar validación en producción.
- **No hay socios/planes**: crea primero los planes y socios, o utiliza los datos ficticios del modo demo.
- **.env not found**: es informativo; la configuración predeterminada usará SQLite local.

Conserva GymPro original intacto hasta que la nueva versión haya sido verificada y migrada correctamente.


## Verificación y validación del software

GymPro 2.0 fue evaluado mediante pruebas funcionales,
de interfaz gráfica, seguridad y rendimiento preliminar.

### Herramientas utilizadas

- Visual Studio Code.
- OWASP ZAP 2.17.0.
- Node.js Test Runner.
- npm audit.
- Git y GitHub.
- SQLite.

### Resultados de las pruebas

| Indicador | Resultado |
|---|---|
| Pruebas automatizadas | 4 de 4 aprobadas |
| Porcentaje de aprobación | 100 % |
| Alertas de riesgo alto en ZAP | 0 |
| Alertas de riesgo medio en ZAP | 0 |
| Alertas de riesgo bajo en ZAP | 0 |
| Alertas informativas | 3 |
| Vulnerabilidades conocidas en dependencias | 0 |
| Defectos identificados y corregidos | 1 |

### Controles de seguridad

- Autenticación de usuarios.
- Autorización basada en roles.
- Contraseñas protegidas mediante scrypt.
- Consultas SQL parametrizadas.
- Protección contra XSS y CSRF.
- Encabezados HTTP de seguridad.
- Validación de datos en el servidor.
- Protección de cookies de sesión.
- Validación estricta de Content-Type.

### Ejecutar las pruebas

```bash
npm test
```

### Analizar las dependencias

```bash
npm audit
```

### Estado del proyecto

Versión 2.0 funcional y validada dentro del alcance
de las pruebas realizadas en un entorno local.

Los resultados no constituyen una certificación
de seguridad para ambientes de producción.
