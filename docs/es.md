# Prosegur Alarm

Alarmas Prosegur: armar, desarmar, estado de la alarma, cámaras. Solo nube: Gladys habla con el servicio Prosegur Smart, como la app de Prosegur.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Prosegur Alarm** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Usuario** y **Contraseña**: los de su app Prosegur Smart.
- **País**: España, Portugal, Argentina, Chile, Colombia, Paraguay o Uruguay.
- **Intervalo de actualización**: cada cuánto se lee el estado de la alarma (mínimo un minuto, 2 minutos por defecto).

Guarde y use **Probar la conexión**: indica cuántas instalaciones y cámaras se encontraron. La contraseña solo se envía a Prosegur.

## Uso

Abra la pestaña **Descubrimiento**: cada instalación aparece como una central de alarma y cada cámara como una cámara.

Una central de alarma tiene cuatro funciones:

- **Armada**: encendida arma totalmente, apagada desarma.
- **Armada parcialmente**: encendida arma parcialmente, apagada desarma.
- **Alarma disparada**: activa mientras suena la alarma.
- **Estado**: `disarmed`, `armed`, `partial`, `triggered`, `power_failure` o `unknown`.

El estado se lee por sondeo: un cambio hecho en otro sitio (teclado, app de Prosegur) aparece en la siguiente actualización. Las cámaras toman una foto bajo demanda: una vista en directo puede tardar unos 10 segundos y se rechaza una imagen de más de 110 KB.

## Escenas y paneles

Disparadores:

- **Estado de la alarma cambiado**: filtro por central y nuevo estado; variables `status`, `previous_status`, `installation`.
- **Alarma disparada**: se detectó una intrusión; variable `installation`.

Acciones: **Armar la alarma** (total o parcial), **Desarmar la alarma**, **Leer el estado de la alarma**; cada una devuelve el `status` obtenido. Un estado causado por una acción de escena no activa los disparadores, así que una escena no puede entrar en bucle.

Widget **Alarma Prosegur**: el estado de sus centrales y botones para armar, armar parcialmente o desarmar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-prosegur-alarm/issues).
