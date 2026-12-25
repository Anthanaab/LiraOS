# Inclus automatiquement par electron-builder.
# Chaque installation commence par vider le dossier du programme. Si ce dossier est aussi
# celui des données (%APPDATA%\<nom du paquet>), la clé API, les réglages et le reste sont
# effacés à chaque fois. Le programme n'est donc jamais installé dans %APPDATA%, et une
# installation qui s'y trouve déjà en sort sans toucher aux données.

!ifndef BUILD_UNINSTALLER
  Var roamingDir

  # Vide `_PATH` s'il n'est pas dans %APPDATA%.
  !macro keepIfRoaming _PATH
    StrLen $R8 "$roamingDir\"
    StrCpy $R9 "${_PATH}\" $R8
    ${if} $R9 != "$roamingDir\"
      StrCpy ${_PATH} ""
    ${endIf}
  !macroend

  !macro customHeader
    # Grise « Installer » quand le dossier choisi est dans %APPDATA%.
    Function .onVerifyInstDir
      Push $R7
      Push $R8
      Push $R9
      StrCpy $R7 $INSTDIR
      !insertmacro keepIfRoaming $R7
      StrCmp $R7 "" +5
      Pop $R9
      Pop $R8
      Pop $R7
      Abort
      Pop $R9
      Pop $R8
      Pop $R7
    FunctionEnd
  !macroend

  !macro customInit
    # Les données sont toujours celles du compte, même pour une installation commune.
    SetShellVarContext current
    StrCpy $roamingDir $APPDATA

    # Sans InstallLocation, l'ancien désinstallateur vise le dossier habituel au lieu de
    # vider les données. Ses fichiers sont retirés un par un dans customInstall.
    ReadRegStr $R7 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    !insertmacro keepIfRoaming $R7
    ${if} $R7 != ""
      DeleteRegValue HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endIf}

    StrCpy $R7 $INSTDIR
    !insertmacro keepIfRoaming $R7
    ${if} $R7 != ""
      StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP_FILENAME}"
    ${endIf}

    ${if} $installMode == "all"
      SetShellVarContext all
    ${endIf}
  !macroend

  !macro customInstall
    # Programme laissé parmi les données par une ancienne installation.
    StrCpy $R7 "$roamingDir\${APP_PACKAGE_NAME}"
    ${if} ${FileExists} "$R7\${APP_EXECUTABLE_FILENAME}"
      Delete "$R7\${APP_EXECUTABLE_FILENAME}"
      Delete "$R7\${UNINSTALL_FILENAME}"
      Delete "$R7\uninstallerIcon.ico"
      Delete "$R7\*.dll"
      Delete "$R7\*.pak"
      Delete "$R7\*.bin"
      Delete "$R7\icudtl.dat"
      Delete "$R7\vk_swiftshader_icd.json"
      Delete "$R7\LICENSE.electron.txt"
      Delete "$R7\LICENSES.chromium.html"
      Delete "$R7\LIRE-AVANT-UTILISATION.txt"
      RMDir /r "$R7\locales"
      RMDir /r "$R7\resources"
    ${endIf}
  !macroend
!endif
