-- Diagnóstico de correos electrónicos mal formados en la tabla `employees`
-- Ejecutar primero solo las consultas SELECT para auditar antes de aplicar cualquier corrección.

-- 1. Listar empleados con correo sin '@', con espacios internos o formato sospechoso
SELECT
    id,
    user_name,
    name,
    last_name,
    email,
    is_still_working
FROM employees
WHERE email IS NOT NULL
  AND (
      email NOT LIKE '%@%'
      OR email LIKE '% %'
      OR email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
ORDER BY user_name ASC;

-- 2. Verificar posibles correos duplicados (insensible a mayúsculas) antes de corregir
SELECT
    LOWER(TRIM(email)) AS normalized_email,
    COUNT(*) AS total,
    ARRAY_AGG(user_name ORDER BY user_name) AS users
FROM employees
WHERE email IS NOT NULL
  AND TRIM(email) <> ''
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;

-- 3. Plantilla de corrección segura dentro de transacción (descomentar solo tras validar el SELECT #1)
/*
BEGIN;

-- Ejemplo: corregir correos donde se perdió la '@' antes de bncenlinea.net
-- Ajusta el patrón según los registros reales encontrados en el SELECT #1.
UPDATE employees
SET
    email = REGEXP_REPLACE(email, 'bncenlinea\.net$', '@bncenlinea.net'),
    updated_at = NOW()
WHERE email IS NOT NULL
  AND email NOT LIKE '%@%'
  AND email ~* 'bncenlinea\.net$';

-- Revisar filas afectadas antes de confirmar
SELECT id, user_name, email
FROM employees
WHERE email LIKE '%@bncenlinea.net'
ORDER BY updated_at DESC
LIMIT 50;

-- Cambia ROLLBACK por COMMIT únicamente cuando verifiques que los correos son correctos
ROLLBACK;
*/
