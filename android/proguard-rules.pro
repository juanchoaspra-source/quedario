# Android Browser Helper activa y desactiva componentes por su nombre de clase
# (PackageManager.setComponentEnabledSetting). Si R8 los renombra, la app se
# cierra al abrirse con "Component class ... does not exist".
-keep class com.google.androidbrowserhelper.** { *; }
-keep class androidx.browser.** { *; }
-keep class com.quedario.app.** { *; }
