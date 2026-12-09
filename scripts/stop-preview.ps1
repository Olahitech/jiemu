. (Join-Path $PSScriptRoot '_service.ps1')

Stop-AppProcess `
  -Name '生产预览' `
  -Port 4173 `
  -PidFile (Join-Path $script:RunDir 'preview.pid')
