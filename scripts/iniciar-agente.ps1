# iniciar-agente.ps1 — lança o agente-local com vigia, destacado da sessão
# SSH (processos lançados por SSH morrem quando a sessão fecha, porque
# o OpenSSH mete-os num Job Object; este script é lançado por WMI e
# os filhos dele sobrevivem). A chave sai do histórico do yerar só
# em memória; NUNCA é impressa nem guardada em ficheiro.
$ErrorActionPreference = "Stop"
$hist = "C:\Users\yerar\AppData\Roaming\Microsoft\Windows\PowerShell\PSReadLine\ConsoleHost_history.txt"
$key = $null
foreach ($line in (Get-Content $hist -ErrorAction Stop)) {
  if ($line -match 'SUPABASE_SERVICE_ROLE_KEY\s*=\s*"([^"]+)"') { $key = $Matches[1] }
}
if (-not $key) { exit 1 }
$env:SUPABASE_SERVICE_ROLE_KEY = $key
$env:VIGIA_DIR = "C:\Users\caju\.proctype"
$node = "C:\Users\yerar\AppData\Local\Programs\nodejs\node.exe"
$live = "C:\Users\yerar\AppData\Local\Temp\agente-local.mjs"
$logDir = "C:\Users\caju\.proctype"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
Start-Process -FilePath $node -ArgumentList "`"$live`"" -WorkingDirectory "C:\Users\yerar\AppData\Local\Temp" -WindowStyle Hidden -RedirectStandardOutput "$logDir\agente-local.log" -RedirectStandardError "$logDir\agente-local-erros.log" -PassThru | Out-Null
$key = $null
