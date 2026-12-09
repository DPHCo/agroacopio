# AgroAcopio

Aplicación móvil local para productores de un centro de acopio. La interfaz está hecha con Angular y se ejecuta en Android mediante Capacitor. No utiliza backend, servidor ni servicios de terceros para guardar u obtener datos.

## Requisitos

- Node.js `26.13.1` y npm `11.20.0` (versiones usadas). Angular CLI 22.3.0 admite Node.js `^22.22.3 || ^24.15.0 || >=26.0.0`.
- Android Studio y Android SDK instalados, con un emulador creado o un teléfono con depuración USB.
- Java/JDK compatible con la versión de Android Gradle Plugin incluida por Capacitor.

Versiones principales: Angular CLI `22.3.0`, Capacitor `8.6.3`, appId `com.danielagroacopio.agroacopio`.

## Instalación y ejecución web

```bash
npm.cmd install
npm.cmd start
```

Abre `http://localhost:4200`. Las funciones de persistencia utilizan Capacitor Preferences (en navegador se almacenan localmente); cámara y conectividad dependen de las capacidades disponibles en el dispositivo.

## Construir y ejecutar en Android

Instala Android Studio y configura el SDK Android. En Windows, establece `ANDROID_HOME` o `ANDROID_SDK_ROOT` a la carpeta del SDK y asegúrate de tener disponible el JDK requerido por el proyecto Android.

```bash
npm.cmd run build
npx.cmd cap sync android
npx.cmd cap open android
```

En Android Studio, espera la sincronización de Gradle y ejecuta la app en un emulador o teléfono conectado. También puedes ejecutar desde una terminal con Android SDK configurado:

```bash
npx.cmd cap run android
```

Después de cambiar código web, vuelve a ejecutar `npm.cmd run build` y `npx.cmd cap sync android`.

## Productores de prueba

Los datos se crean automáticamente en el primer inicio y permanecen en el almacenamiento local del dispositivo. El PIN se guarda como hash SHA-256, no como texto.

| Código | PIN | Productor |
| --- | --- | --- |
| `P001` | `1234` | Camila Torres |
| `P002` | `2468` | Rafael Mendoza |

El simulador del centro procesa los lotes del productor que inició sesión. Desde él se puede registrar recepción y pesos, pasar a control, aceptar o rechazar, y registrar pagos.

## Datos y funcionamiento

- Capacitor Preferences guarda los productores, productos, lotes, pagos, tema y sesión en el dispositivo.
- Camera permite adjuntar hasta tres fotos por lote; Network muestra conectividad sin depender de internet; App gestiona el botón atrás de Android.
- Las transiciones de lotes, validaciones y cálculos monetarios viven fuera de los componentes de interfaz.
- El lote aceptado conserva el precio por kilo vigente en el momento de la aceptación.

## Estructura principal

```text
src/
  app/
    core/       Modelos, reglas, persistencia, autenticación y conectividad
    pages/      Inicio de sesión, cuenta, lotes, detalle, precios y simulador
  styles.scss   Tema claro/oscuro y estilos adaptables
android/        Proyecto nativo Android generado por Capacitor
capacitor.config.ts
```

## Comandos útiles

```bash
npm.cmd test -- --watch=false
npm.cmd run build
npx.cmd cap sync android
```
