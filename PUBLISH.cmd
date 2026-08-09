@echo off
setlocal
cd /d "%~dp0"

where git >nul 2>nul || (
  echo ERROR: Git is not installed or not on PATH.
  pause
  exit /b 1
)
where gh >nul 2>nul || (
  echo ERROR: GitHub CLI is not installed or not on PATH.
  pause
  exit /b 1
)

gh auth status || (
  echo ERROR: GitHub CLI is not logged in. Run: gh auth login
  pause
  exit /b 1
)

gh repo view Cyberchopin/continuum-sentinel >nul 2>nul && (
  echo STOP: Cyberchopin/continuum-sentinel already exists.
  echo Nothing was overwritten. Send this message to Codex for a safe update path.
  pause
  exit /b 2
)

if not exist .git git init -b main
for /f "delims=" %%i in ('gh api user --jq .login') do set GH_LOGIN=%%i
git config user.name "%GH_LOGIN%"
git config user.email "%GH_LOGIN%@users.noreply.github.com"
git add .
git diff --cached --quiet || git commit -m "feat: launch Continuum Sentinel"

gh repo create Cyberchopin/continuum-sentinel --public --source=. --remote=origin --push --description "Evidence-first governance for enterprise agent fleets"
if errorlevel 1 (
  echo ERROR: Repository creation or push failed. No existing repository was overwritten.
  pause
  exit /b 1
)

echo.
echo SUCCESS: https://github.com/Cyberchopin/continuum-sentinel
pause
