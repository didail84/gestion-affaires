@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Installation de Roseau Gestion
echo ==============================================
echo    Installation de Roseau Gestion (Windows)
echo ==============================================
echo.

rem 1. Node.js
where node >nul 2>nul
if errorlevel 1 (
  echo [Etape 1/4] Node.js est absent : telechargement de Node.js 20...
  powershell -NoProfile -Command "Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.18.0/node-v20.18.0-x64.msi' -OutFile \"$env:TEMP\node.msi\"" || goto :errNode
  echo   Installation de Node.js : acceptez la demande d'autorisation de Windows.
  msiexec /i "%TEMP%\node.msi" /passive || goto :errNode
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
) else (
  echo [Etape 1/4] Node.js deja present - OK
)

rem 2. Composants
echo [Etape 2/4] Telechargement des composants (environ 150 Mo, quelques minutes)...
call npm install --no-audit --no-fund || goto :errNpm

rem 3. Construction
echo [Etape 3/4] Construction de l'application...
call npm run build-win || goto :errBuild

rem 4. Installation
echo [Etape 4/4] Installation dans le dossier des programmes...
set "DEST=%LOCALAPPDATA%\Programs\Roseau Gestion"
if exist "%DEST%" rmdir /s /q "%DEST%"
robocopy "dist\Roseau Gestion-win32-x64" "%DEST%" /E /NFL /NDL /NJH /NJS >nul
if not exist "%DEST%\Roseau Gestion.exe" goto :errCopy
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Roseau Gestion.lnk');$s.TargetPath='%DEST%\Roseau Gestion.exe';$s.WorkingDirectory='%DEST%';$s.Save();$m=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Programs')+'\Roseau Gestion.lnk');$m.TargetPath='%DEST%\Roseau Gestion.exe';$m.Save()"

echo.
echo Roseau Gestion est installe. Un raccourci a ete cree sur le Bureau.
echo Vos donnees seront dans : Documents\Roseau Gestion
echo.
start "" "%DEST%\Roseau Gestion.exe"
pause
exit /b 0

:errNode
echo.
echo ERREUR : installation de Node.js impossible.
echo Que faire : installez Node.js 20 depuis https://nodejs.org puis relancez ce fichier.
pause & exit /b 1
:errNpm
echo.
echo ERREUR : telechargement des composants impossible.
echo Que faire : verifiez Internet. Sur un PC d'entreprise, le pare-feu peut bloquer : essayez sur le PC personnel.
pause & exit /b 1
:errBuild
echo.
echo ERREUR : la construction a echoue. Envoyez une photo de cette fenetre.
pause & exit /b 1
:errCopy
echo.
echo ERREUR : copie impossible. Le programme construit se trouve dans le dossier dist : vous pouvez le lancer de la.
pause & exit /b 1
