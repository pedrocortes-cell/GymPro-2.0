-- Ejecutar en SSMS con un administrador de SQL Server.
-- Crear una base NUEVA para conservar intacto el GymPro anterior.
IF DB_ID(N'GymProV2') IS NULL CREATE DATABASE GymProV2;
GO
-- Cree un usuario de aplicación con credenciales únicas y permisos limitados
-- a GymProV2. El servidor crea las tablas gp_* al iniciar por primera vez.
-- NO elimine ni modifique la base GymPro original.
-- Después de inicializar GymProV2, inspeccione los campos del GymPro anterior:
SELECT TOP (10) IdSocio, Nombre, Apellido, Telefono, Correo FROM GymPro.dbo.Socios;
GO
-- Exporte esas columnas a CSV con encabezados y UTF-8; use npm run importar -- socios.csv.
