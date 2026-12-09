# Firma la app de Quedario (APK para probar y AAB para Google Play).
# La contraseña la escribes tú aquí; no se guarda en ningún archivo.
$ErrorActionPreference = 'Continue'  # keytool y apksigner escriben avisos en stderr; se comprueba $LASTEXITCODE
$jbr = 'C:\Program Files\Android\Android Studio\jbr\bin'
$env:JAVA_HOME = Split-Path $jbr; $env:Path = "$jbr;$env:Path"
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$bt = Get-ChildItem "$sdk\build-tools" | Sort-Object { [version]($_.Name -replace '-.*', '') } | Select-Object -Last 1 -ExpandProperty FullName
$raiz = 'C:\QuedarioAndroid'
$ks = "$raiz\firma\quedario.keystore"
$out = "$raiz\proyecto\app\build\outputs"
$dest = "$raiz\salida"
$copia = 'G:\Mi unidad\Software propio\Quedario - firma Android (NO BORRAR)'

New-Item -ItemType Directory -Force "$raiz\firma", $dest | Out-Null
$nueva = -not (Test-Path $ks)
if ($nueva) {
  Write-Host "`nVas a crear la clave de firma de Quedario." -ForegroundColor Cyan
  Write-Host 'Elige una contraseña larga (mínimo 6 caracteres) y apúntala en un lugar seguro.' -ForegroundColor Cyan
  Write-Host 'Sin esta clave y su contraseña no se podrá actualizar nunca la app.' -ForegroundColor Yellow
}
$s1 = Read-Host 'Contraseña de la clave' -AsSecureString
if ($nueva) {
  $s2 = Read-Host 'Repite la contraseña' -AsSecureString
  $a = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1))
  $b = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2))
  if ($a -ne $b) { Write-Host 'Las contraseñas no coinciden. Vuelve a ejecutar el script.' -ForegroundColor Red; exit 1 }
  if ($a.Length -lt 6) { Write-Host 'La contraseña debe tener al menos 6 caracteres.' -ForegroundColor Red; exit 1 }
  Remove-Variable a, b
}
$env:QUEDARIO_KS_PASS = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1))
try {
  if ($nueva) {
    & "$jbr\keytool.exe" -genkeypair -keystore $ks -alias quedario -keyalg RSA -keysize 2048 -validity 10000 `
      -storepass:env QUEDARIO_KS_PASS -keypass:env QUEDARIO_KS_PASS -dname 'CN=Quedario, C=ES' 2>&1 | Out-Null
    if ($LASTEXITCODE) { throw 'No se pudo crear la clave.' }
    Write-Host 'Clave creada.' -ForegroundColor Green
  }
  if (-not (Test-Path "$copia\quedario.keystore")) {
    New-Item -ItemType Directory -Force $copia | Out-Null
    Copy-Item $ks $copia -Force
    Write-Host "Copia de seguridad de la clave en: $copia" -ForegroundColor Green
  }
  & "$bt\zipalign.exe" -f -p 4 "$out\apk\release\app-release-unsigned.apk" "$dest\aligned.apk"
  & "$bt\apksigner.bat" sign --ks $ks --ks-key-alias quedario --ks-pass env:QUEDARIO_KS_PASS --key-pass env:QUEDARIO_KS_PASS --out "$dest\Quedario.apk" "$dest\aligned.apk"
  if ($LASTEXITCODE) { throw 'No se pudo firmar la APK (¿contraseña incorrecta?).' }
  Remove-Item "$dest\aligned.apk", "$dest\Quedario.apk.idsig" -ErrorAction SilentlyContinue
  Copy-Item "$out\bundle\release\app-release.aab" "$dest\Quedario.aab" -Force
  & "$jbr\jarsigner.exe" -keystore $ks -storepass:env QUEDARIO_KS_PASS -keypass:env QUEDARIO_KS_PASS "$dest\Quedario.aab" quedario | Out-Null
  if ($LASTEXITCODE) { throw 'No se pudo firmar el AAB.' }
} catch { Write-Host $_ -ForegroundColor Red; exit 1 } finally { Remove-Item Env:QUEDARIO_KS_PASS -ErrorAction SilentlyContinue }

$huella = (& "$bt\apksigner.bat" verify --print-certs "$dest\Quedario.apk" | Select-String 'SHA-256 digest').Line -replace '.*: ', ''
$huella = ($huella -split '(..)' | Where-Object { $_ }) -join ':'
$huella.ToUpper() | Out-File -Encoding ascii "$dest\huella-sha256.txt"
Write-Host "`nListo. Archivos en $dest :" -ForegroundColor Green
Write-Host '  Quedario.apk  -> para instalar en tu móvil'
Write-Host '  Quedario.aab  -> para subir a Google Play'
Write-Host "Huella de la clave (pública, no es secreta): $($huella.ToUpper())"
Write-Host "`nYa puedes volver a Claude y decirle que has terminado." -ForegroundColor Cyan
