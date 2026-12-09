$ErrorActionPreference = 'Stop'

try {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [Console]::OutputEncoding = $utf8
  $OutputEncoding = $utf8
} catch {
  # Older consoles can reject UTF-8; the scripts still work with the default encoding.
}

$script:ProjectRoot = Split-Path -Parent $PSScriptRoot
$script:RunDir = Join-Path $script:ProjectRoot '.run'

function Write-Step {
  param([string]$Message)
  Write-Host "[解幕] $Message" -ForegroundColor Cyan
}

function Write-Ok {
  param([string]$Message)
  Write-Host "[解幕] $Message" -ForegroundColor Green
}

function Write-Warn {
  param([string]$Message)
  Write-Host "[解幕] $Message" -ForegroundColor Yellow
}

function Fail {
  param([string]$Message)
  Write-Host "[解幕] $Message" -ForegroundColor Red
  exit 1
}

function Initialize-RunDir {
  if (-not (Test-Path -LiteralPath $script:RunDir)) {
    New-Item -ItemType Directory -Path $script:RunDir -Force | Out-Null
  }
}

function Get-ListeningProcessId {
  param([int]$Port)

  try {
    $connection = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop |
      Select-Object -First 1
    if ($connection) {
      return [int]$connection.OwningProcess
    }
  } catch {
    # Nothing is listening on this port.
  }

  return $null
}

function Test-PortListening {
  param([int]$Port)
  return [bool](Get-ListeningProcessId -Port $Port)
}

function Get-ProcessCommandLine {
  param([int]$ProcessId)

  try {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction Stop
    if ($process) {
      return [string]$process.CommandLine
    }
  } catch {
    # The process may have exited between discovery and inspection.
  }

  return ''
}

function Test-ProjectProcess {
  param([string]$CommandLine)

  if ([string]::IsNullOrWhiteSpace($CommandLine)) {
    return $false
  }

  return $CommandLine.IndexOf($script:ProjectRoot, [StringComparison]::OrdinalIgnoreCase) -ge 0
}

function Get-TrackedProcessId {
  param([string]$PidFile)

  if (-not (Test-Path -LiteralPath $PidFile)) {
    return $null
  }

  try {
    $value = (Get-Content -LiteralPath $PidFile -Raw).Trim()
    if ($value -match '^\d+$') {
      return [int]$value
    }
  } catch {
    # A stale or unreadable PID file is treated as absent.
  }

  return $null
}

function Show-LogTail {
  param([string]$LogFile)

  if (Test-Path -LiteralPath $LogFile) {
    Write-Host '--- 最近日志 ---' -ForegroundColor DarkGray
    Get-Content -LiteralPath $LogFile -Tail 30 | ForEach-Object { Write-Host $_ }
    Write-Host '----------------' -ForegroundColor DarkGray
  }
}

function Start-AppProcess {
  param(
    [string]$Name,
    [int]$Port,
    [string]$NpmScript,
    [string]$Url,
    [string]$PidFile,
    [string]$LogFile,
    [switch]$BuildIfMissing
  )

  Initialize-RunDir

  if (Test-PortListening -Port $Port) {
    $portProcessId = Get-ListeningProcessId -Port $Port
    $commandLine = Get-ProcessCommandLine -ProcessId $portProcessId
    if (Test-ProjectProcess -CommandLine $commandLine) {
      Write-Ok "$Name 已在运行：$Url"
      Start-Process $Url
      return
    }

    Fail "端口 $Port 被其他程序占用（PID $portProcessId），请先释放端口。`n命令：$commandLine"
  }

  $tracked = Get-TrackedProcessId -PidFile $PidFile
  if ($tracked) {
    Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
  }

  $nodeModules = Join-Path $script:ProjectRoot 'node_modules'
  if (-not (Test-Path -LiteralPath $nodeModules)) {
    Write-Step '首次启动，正在安装依赖（npm ci）...'
    Push-Location $script:ProjectRoot
    try {
      & npm.cmd ci
      if ($LASTEXITCODE -ne 0) {
        Fail '依赖安装失败，请检查 Node.js 与网络。'
      }
    } finally {
      Pop-Location
    }
  }

  if ($BuildIfMissing) {
    $indexFile = Join-Path $script:ProjectRoot 'apps\web\dist\index.html'
    if (-not (Test-Path -LiteralPath $indexFile)) {
      Write-Step '未找到生产构建，正在执行 npm run build...'
      Push-Location $script:ProjectRoot
      try {
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) {
          Fail '生产构建失败，请先修复构建错误。'
        }
      } finally {
        Pop-Location
      }
    }
  }

  Remove-Item -LiteralPath $LogFile -Force -ErrorAction SilentlyContinue

  $command = 'npm.cmd run ' + $NpmScript + ' -w @jiemu/web -- --host 127.0.0.1 --port ' + $Port + ' > "' + $LogFile + '" 2>&1'
  $startInfo = New-Object System.Diagnostics.ProcessStartInfo
  $startInfo.FileName = $env:ComSpec
  $startInfo.Arguments = '/d /s /c "' + $command + '"'
  $startInfo.WorkingDirectory = $script:ProjectRoot
  $startInfo.UseShellExecute = $false
  $startInfo.CreateNoWindow = $true

  $process = [System.Diagnostics.Process]::Start($startInfo)
  Set-Content -LiteralPath $PidFile -Value $process.Id -Encoding ASCII

  Write-Step "正在启动 $Name（端口 $Port）..."
  $deadline = (Get-Date).AddSeconds(60)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 500

    if (Test-PortListening -Port $Port) {
      Write-Ok "$Name 已启动：$Url"
      Write-Host "日志：$LogFile" -ForegroundColor DarkGray
      Start-Process $Url
      return
    }

    if ($process.HasExited) {
      Show-LogTail -LogFile $LogFile
      Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
      Fail "$Name 启动失败，进程已退出。"
    }
  }

  Show-LogTail -LogFile $LogFile
  & taskkill.exe /PID $process.Id /T /F | Out-Null
  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue
  Fail "$Name 启动超时（60 秒）。"
}

function Stop-AppProcess {
  param(
    [string]$Name,
    [int]$Port,
    [string]$PidFile
  )

  Initialize-RunDir

  $targets = @()
  $trackedProcessId = Get-TrackedProcessId -PidFile $PidFile
  if ($trackedProcessId) {
    if (Get-Process -Id $trackedProcessId -ErrorAction SilentlyContinue) {
      $commandLine = Get-ProcessCommandLine -ProcessId $trackedProcessId
      if (Test-ProjectProcess -CommandLine $commandLine) {
        $targets += $trackedProcessId
      }
    }
  }

  $portProcessId = Get-ListeningProcessId -Port $Port
  if ($portProcessId) {
    $commandLine = Get-ProcessCommandLine -ProcessId $portProcessId
    if (Test-ProjectProcess -CommandLine $commandLine) {
      if ($targets -notcontains $portProcessId) {
        $targets += $portProcessId
      }
    } else {
      Write-Warn "端口 $Port 被其他程序占用（PID $portProcessId），未结束。"
      if ($commandLine) {
        Write-Host "命令：$commandLine" -ForegroundColor DarkGray
      }
    }
  }

  Remove-Item -LiteralPath $PidFile -Force -ErrorAction SilentlyContinue

  if ($targets.Count -eq 0) {
    Write-Warn "$Name 没有在运行。"
    return
  }

  foreach ($target in $targets) {
    if (-not (Get-Process -Id $target -ErrorAction SilentlyContinue)) {
      continue
    }

    Write-Step "正在关闭 $Name（PID $target）..."
    & $env:ComSpec /d /s /c "taskkill.exe /PID $target /T /F >nul 2>&1"
    Start-Sleep -Milliseconds 300
  }

  Write-Ok "$Name 已关闭。"
}
