# Ajustes, contraseñas y miembros

## Actualización: grupos abiertos, enlaces y borrado

La contraseña ahora es opcional. Al crear un grupo, dejarla vacía lo hace accesible a quien tenga el enlace. En Ajustes, guardar ambos campos de contraseña vacíos elimina la contraseña existente, con confirmación explícita. Esta regla sustituye las indicaciones anteriores de conservar la contraseña al dejar el campo vacío.

Al crear una quedada, un administrador puede guardar opcionalmente su ubicación exacta. Quedario solicita el permiso de ubicación del navegador solo al pulsar **Usar mi ubicación exacta**; almacena las coordenadas junto con la quedada y las muestra mediante un enlace a Google Maps. Cualquier persona que pueda ver la quedada puede abrir ese punto, por lo que no conviene compartir ubicaciones privadas con grupos abiertos.

Los comentarios opcionales escritos al crear una quedada o al apuntarse se guardan con esa actividad y pueden ser leídos por todas las personas que tengan acceso al grupo. No deben contener contraseñas, datos personales delicados ni instrucciones de acceso a domicilios privados.

Los grupos nuevos reciben una dirección basada en su nombre, por ejemplo `/los-del-viernes`. Si está ocupada se ofrecen alternativas seleccionables. Cambiar el nombre no cambia la dirección. Los enlaces anteriores con identificador siguen funcionando.

**Borrar grupo por completo** requiere ser administrador y escribir el nombre exacto del grupo. Elimina sus miembros, credenciales, quedadas, inscripciones y ajustes del almacenamiento activo; conserva únicamente una marca sin contenido que impide recrear el identificador antiguo. Libera la dirección con nombre para que pueda reutilizarse. Por ello, una invitación antigua con esa dirección podría apuntar a un grupo nuevo si alguien vuelve a usarla. Cerrar y reabrir siguen siendo acciones separadas que conservan los datos.

Desde el navegador y el dominio donde creaste el grupo, abre el grupo y pulsa **Ajustes del grupo**. Puedes cambiar el nombre o establecer una contraseña de 8 a 128 caracteres. Si dejas ambos campos de contraseña vacíos y guardas, se elimina la contraseña actual. Las quedadas y sus inscripciones se conservan.

Los grupos anteriores no reciben una contraseña inventada: su creador debe establecerla. Los nuevos grupos requieren contraseña desde su creación. Una vez protegido, la API no revela el nombre, los planes ni los miembros sin acceso. La contraseña se guarda derivada con PBKDF2, sal aleatoria y 100000 iteraciones, nunca en texto plano. Hay un límite de 30 intentos por grupo y minuto.

Cada miembro entra con su nombre y contraseña. La sección **Miembros del grupo** es visible para todos los miembros autorizados. Incluye a quienes han entrado en Quedario; no importa automáticamente integrantes de WhatsApp. En grupos antiguos se incorporan el creador y las personas inscritas en quedadas.

Todas las personas con acceso al grupo pueden crear planes. Los administradores pueden cambiar ajustes, cancelar planes y nombrar o retirar administradores desde la lista de miembros. Nunca se puede retirar al último administrador. Los identificadores de miembro que muestra la API no son credenciales.

Cambiar la contraseña invalida los accesos de los miembros normales en su siguiente petición; los administradores conservan acceso. No borra información que alguien ya haya visto. Retirar un administrador de un grupo protegido obliga a introducir la contraseña nuevamente.

El registro es obligatorio: hay que entrar con una cuenta (por ahora, Google) para ver, crear o apuntarse a grupos. La identidad es la cuenta, no el navegador, así que cada persona ve sus grupos y quedadas en cualquier dispositivo. Se guardan el identificador de la cuenta, el nombre, el correo, la foto y la lista de grupos de la cuenta. Si dos proveedores de acceso dan el mismo correo verificado, se tratan como la misma cuenta. La primera vez que alguien entra desde un navegador que ya usaba Quedario sin cuenta, sus grupos, permisos, planes e inscripciones se traspasan a la cuenta.

Compartir una contraseña no verifica pertenencia a WhatsApp: cualquiera que reciba la invitación y contraseña puede entrar. No existe un buscador público de grupos.

## Eliminar la cuenta

Puedes eliminar tu cuenta cuando quieras desde la app o la web: pulsa el botón de tu cuenta (arriba a la derecha), abre «Eliminar mi cuenta» y confirma. Se borran al momento tu cuenta, tu nombre de cuenta, tu correo, tu foto, tus accesos con Google y otros proveedores, tu lista de grupos y todas tus sesiones. Tu nombre y comentarios pueden seguir apareciendo en las quedadas y grupos en los que participaste, porque forman parte de la organización del grupo; puedes pedir a su administrador que los borre o borrar el grupo si eres administrador. Si no puedes entrar, escribe al correo de contacto y la eliminaremos en un plazo máximo de 30 días.

## Denuncias

Si denuncias contenido, guardamos la denuncia (motivo, nota opcional, tu nombre y correo de cuenta) y una copia del contenido denunciado para poder revisarla. Solo la ve el equipo de Quedario; la persona denunciada no sabe quién la denunció. Las denuncias se conservan mientras sean necesarias para la moderación, con un máximo de las 2000 más recientes.
