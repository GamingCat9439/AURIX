Unicode true
!include "MUI2.nsh"
Name "AURIX"
OutFile "${AURIX_SETUP}"
InstallDir "$LOCALAPPDATA\Programs\AURIX"
RequestExecutionLevel user
SetCompressor /SOLID zlib
VIProductVersion "0.1.9.0"
VIAddVersionKey "ProductName" "AURIX"
VIAddVersionKey "FileDescription" "AURIX personal assistant setup"
VIAddVersionKey "FileVersion" "0.1.9"
VIAddVersionKey "LegalCopyright" "Copyright 2026 AURIX contributors"
!define MUI_ICON "${AURIX_ICON}"
!define MUI_UNICON "${AURIX_ICON}"
!define MUI_WELCOMEPAGE_TEXT "Install AURIX for your Windows account. Close any running copy before continuing.$\r$\n$\r$\nWindows x64 and .NET Framework 4.8 are required. No AI account is needed."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\AURIX.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define Key "Software\Microsoft\Windows\CurrentVersion\Uninstall\AURIX"
Section
 SetOutPath "$INSTDIR"
 File /r "${AURIX_PAYLOAD}"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\AURIX.lnk" "$INSTDIR\AURIX.exe"
 WriteRegStr HKCU "${Key}" "DisplayName" "AURIX"
 WriteRegStr HKCU "${Key}" "DisplayVersion" "0.1.9"
 WriteRegStr HKCU "${Key}" "DisplayIcon" "$INSTDIR\AURIX.exe"
 WriteRegStr HKCU "${Key}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$SMPROGRAMS\AURIX.lnk"
 DeleteRegKey HKCU "${Key}"
 DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "org.aurix.desktop"
 !include "${AURIX_UNFILES}"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
