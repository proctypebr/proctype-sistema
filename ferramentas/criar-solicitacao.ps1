<#  Agentes de IA da PROCTYPE: cria uma solicitação de aprovação no sistema.
    Usa só a chave PÚBLICA do Supabase + usuário e senha do próprio agente (cargo "agente").
    Os segredos ficam FORA do Google Drive/Obsidian, em  %USERPROFILE%\.proctype\agentes.env :
        SUPABASE_URL=https://xxxx.supabase.co
        SUPABASE_KEY=sb_publishable_...
        SENHA_LUCI=...            (uma linha SENHA_<AGENTE> por agente)
    Exemplo:
      .\criar-solicitacao.ps1 -Agente luci -Tipo orcamento -ClienteId k3x9a1 -Titulo "Proposta site institucional" `
        -Descricao "Site de 5 páginas" -TextoApoio "Olá, ..." -Valor 2400 -Prazo 2026-12-20 `
        -Responsavel "Luci (Comercial)" -Aprovador natan -Arquivos C:\temp\proposta.pdf
    Nunca envia nada ao cliente. Faltou dado: não invente, escreva PENDENTE.  #>
param(
  [Parameter(Mandatory)][ValidateSet('luci','lopez','geraldo','claudio','bia','diretor')][string]$Agente,
  [Parameter(Mandatory)][ValidateSet('apresentacao','demonstrativo','orcamento','contrato')][string]$Tipo,
  [Parameter(Mandatory)][string]$ClienteId,
  [Parameter(Mandatory)][string]$Titulo,
  [Parameter(Mandatory)][string]$Descricao,
  [Parameter(Mandatory)][string]$TextoApoio,
  [Nullable[decimal]]$Valor,
  [string]$Prazo,
  [string]$Escopo,
  [Parameter(Mandatory)][string]$Responsavel,
  [Parameter(Mandatory)][ValidateSet('yerardo','natan')][string]$Aprovador,
  [string[]]$Arquivos = @()
)
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $env:USERPROFILE '.proctype\agentes.env'
if (-not (Test-Path $envFile)) { throw "Arquivo de segredos não encontrado: $envFile" }
$cfg = @{}; Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.+)$' } | ForEach-Object { $cfg[$Matches[1]] = $Matches[2].Trim() }
$url = $cfg['SUPABASE_URL']; $key = $cfg['SUPABASE_KEY']; $senha = $cfg['SENHA_' + $Agente.ToUpper()]
if (-not ($url -and $key -and $senha)) { throw 'Faltam SUPABASE_URL, SUPABASE_KEY ou a senha do agente no agentes.env' }

# 1) login do agente
$login = Invoke-RestMethod -Method Post -Uri "$url/auth/v1/token?grant_type=password" -Headers @{ apikey = $key } `
  -ContentType 'application/json' -Body (@{ email = "agente-$Agente@proctype.app"; password = $senha } | ConvertTo-Json)
$h = @{ apikey = $key; Authorization = "Bearer $($login.access_token)" }

# 2) anexos em aprovacoes/<id>/v1/
$tipos = @{ png='image/png'; jpg='image/jpeg'; jpeg='image/jpeg'; webp='image/webp'; pdf='application/pdf'
  docx='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  pptx='application/vnd.openxmlformats-officedocument.presentationml.presentation'
  xlsx='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
$id = [guid]::NewGuid().ToString(); $anexos = @(); $i = 0
foreach ($a in $Arquivos) {
  $f = Get-Item -LiteralPath $a; $ext = $f.Extension.TrimStart('.').ToLower(); $i++
  if (-not $tipos.ContainsKey($ext)) { throw "Tipo não aceito: $($f.Name)" }
  if ($f.Length -gt 20MB) { throw "Passa de 20 MB: $($f.Name)" }
  $nome = ($f.BaseName -replace '[^\w-]+', '_'); $caminho = "$id/v1/$i-$nome.$ext"
  Invoke-RestMethod -Method Post -Uri "$url/storage/v1/object/aprovacoes/$caminho" -Headers ($h + @{ 'x-upsert' = 'false' }) `
    -ContentType $tipos[$ext] -InFile $f.FullName | Out-Null
  $anexos += @{ caminho = $caminho; nome = $f.Name; mime = $tipos[$ext]; tamanho = $f.Length }
}

# 3) cria a solicitação (o banco valida cliente, aprovador, anexos e calcula o SLA)
$corpo = @{ p_id = $id; p_tipo = $Tipo; p_cliente_id = $ClienteId; p_titulo = $Titulo; p_descricao = $Descricao
  p_texto_apoio = $TextoApoio; p_valor = $Valor; p_prazo = $(if ($Prazo) { $Prazo } else { $null })
  p_escopo = $(if ($Escopo) { $Escopo } else { $null }); p_responsavel = $Responsavel
  p_aprovador = "$Aprovador@proctype.app"; p_agente = $Agente; p_anexos = $anexos }
$json = $corpo | ConvertTo-Json -Depth 5
$num = Invoke-RestMethod -Method Post -Uri "$url/rest/v1/rpc/criar_solicitacao" -Headers $h `
  -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
"Criada APR-{0:D4} (id $id)" -f [int]$num
