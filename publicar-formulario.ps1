# Copia a página de formulários do cliente para dentro do site (site-proctype/formulario/).
# Depois é só publicar o site como de costume (Cloudflare Pages / git push).
# Uso:  powershell -ExecutionPolicy Bypass -File publicar-formulario.ps1
$origem  = Join-Path $PSScriptRoot "formulario-cliente"
$destino = Join-Path (Split-Path $PSScriptRoot -Parent) "site-proctype\formulario"
New-Item -ItemType Directory -Force $destino | Out-Null
Copy-Item (Join-Path $origem "index.html") $destino -Force
Copy-Item (Join-Path $origem "formularios-def.js") $destino -Force
Write-Host "Formulario copiado para $destino"
Write-Host "Endereco depois de publicar: https://SEU-SITE/formulario/   (coloque em Configuracoes > Formularios online)"
