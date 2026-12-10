# App de Android de Quedario

La app es una **Trusted Web Activity** (TWA): abre https://quedario.com a pantalla completa dentro de Chrome. Los cambios de la web llegan a la app sin publicar otra versión. Solo hay que publicar una versión nueva para cambiar el icono, el nombre o el identificador.

- Identificador: `com.quedario.app`
- Construcción: en `C:\QuedarioAndroid`, fuera de Google Drive, porque npm y Gradle fallan en Drive.
- Clave de firma: `C:\QuedarioAndroid\firma\quedario.keystore`, alias `quedario`. Hay una copia en `G:\Mi unidad\Software propio\Quedario - firma Android (NO BORRAR)`. Nunca se sube al repositorio. Su contraseña solo la conoce el propietario.
- `src/assetlinks.js` guarda las huellas SHA-256 de la clave de subida y de la clave de Google Play. Si no coinciden, la app muestra una barra de dirección arriba.

## Sacar una versión nueva

1. Sube `appVersionCode` (y `appVersionName`) en `generar.mjs` y en `twa-manifest.json`.
2. `cd C:\QuedarioAndroid\generador`, después `node generar.mjs http://127.0.0.1:8791/manifest.webmanifest C:\QuedarioAndroid\proyecto`, con el servidor local encendido. Antes de compilar, corrige en `app/build.gradle` la URL `webManifestUrl` a `https://quedario.com/manifest.webmanifest`.
   **Además, sin esto la app se cierra al abrirse (comprobado en un Pixel 10a con Android 17):**
   - Copia `android/proguard-rules.pro` a `app/proguard-rules.pro`. En `app/build.gradle`, bajo `release { minifyEnabled true`, añade `proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'`.
   - En `app/src/main/AndroidManifest.xml`, antes de `</application>`, declara la actividad `com.google.androidbrowserhelper.trusted.ManageDataLauncherActivity` (`android:exported="false"`, con el meta-data `android.support.customtabs.trusted.MANAGE_SPACE_URL` = `@string/launchUrl`). La librería la activa o desactiva al arrancar, y Android 17 cierra la app si no existe.
3. `cd C:\QuedarioAndroid\proyecto`, con `JAVA_HOME` apuntando al JBR de Android Studio, y después `gradlew.bat assembleRelease bundleRelease`.
4. `powershell -ExecutionPolicy Bypass -File C:\QuedarioAndroid\firmar.ps1`. Te pide la contraseña y deja `Quedario.apk` y `Quedario.aab` en `C:\QuedarioAndroid\salida`.
