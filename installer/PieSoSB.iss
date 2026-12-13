; PieSo SB installer (Inno Setup 6)
; Build with: npm run build:installer   (or open this file in Inno Setup)
;
; The default install is per-user so the app can always write Sounds\, data\
; and config\ next to the exe. The directory page stays enabled so anyone can
; choose a different folder.

#define AppName "PieSo SB"
#define AppExe "PieSo SB.exe"
#define AppPublisher "PieSo SB"
#define AppId "{{08875F1F-B1A2-4266-95E3-4DED3A7E3DCF}"

#ifndef AppVersion
  #define AppVersion "2.0.0"
#endif

#ifndef RootDir
  #define RootDir ".."
#endif

#ifndef RepoUrl
  #define RepoUrl "https://github.com/K-Fiend/PieSo-SB"
#endif

#define VersionInfoVersion AppVersion + ".0"

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#RepoUrl}
AppSupportURL={#RepoUrl}/issues
AppUpdatesURL={#RepoUrl}/releases
DefaultDirName={localappdata}\Programs\PieSo SB
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
DisableDirPage=no
UsePreviousAppDir=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#RootDir}\dist
OutputBaseFilename=PieSo-SB-Setup-{#AppVersion}
SetupIconFile={#RootDir}\assets\icon.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName} {#AppVersion}
LicenseFile={#RootDir}\LICENSE
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
VersionInfoVersion={#VersionInfoVersion}
VersionInfoProductVersion={#VersionInfoVersion}
VersionInfoProductName={#AppName}
VersionInfoCompany={#AppPublisher}
VersionInfoDescription={#AppName} installer
MinVersion=10.0

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Dirs]
Name: "{app}\Sounds"
Name: "{app}\data"
Name: "{app}\config"

[Files]
Source: "{#RootDir}\dist\PieSo SB\{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#RootDir}\dist\PieSo SB\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#RootDir}\dist\PieSo SB\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#RootDir}\dist\PieSo SB\SECURITY.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#RootDir}\dist\PieSo SB\docs\*"; DestDir: "{app}\docs"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#RootDir}\dist\PieSo SB\assets\*"; DestDir: "{app}\assets"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#RootDir}\dist\PieSo SB\config\ui.json"; DestDir: "{app}\config"; Flags: onlyifdoesntexist uninsneveruninstall
Source: "{#RootDir}\dist\PieSo SB\Sounds\.keep"; DestDir: "{app}\Sounds"; Flags: ignoreversion
Source: "{#RootDir}\dist\PieSo SB\data\.keep"; DestDir: "{app}\data"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"; Comment: "PieSo SB soundboard"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Comment: "PieSo SB soundboard"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#StringChange(AppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

; Intentionally no [UninstallDelete] for Sounds\, data\ or config\ui.json:
; uploaded sounds, pads and UI customisation survive upgrades and uninstalls.
