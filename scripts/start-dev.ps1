. (Join-Path $PSScriptRoot '_service.ps1')

Start-AppProcess `
  -Name '开发服务器' `
  -Port 5173 `
  -NpmScript 'dev' `
  -Url 'http://127.0.0.1:5173' `
  -PidFile (Join-Path $script:RunDir 'dev.pid') `
  -LogFile (Join-Path $script:RunDir 'dev.log')
