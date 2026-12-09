. (Join-Path $PSScriptRoot '_service.ps1')

Start-AppProcess `
  -Name '生产预览' `
  -Port 4173 `
  -NpmScript 'preview' `
  -Url 'http://127.0.0.1:4173' `
  -PidFile (Join-Path $script:RunDir 'preview.pid') `
  -LogFile (Join-Path $script:RunDir 'preview.log') `
  -BuildIfMissing
