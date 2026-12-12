$ErrorActionPreference = 'Stop'
try {
    $project = Split-Path $PSScriptRoot -Parent
    Set-Location -LiteralPath $project
    $url = 'http://127.0.0.1:5173/'
    function Test-Lab {
        try { return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2).Content.Contains('name="application-name" content="Squishy Lab"') } catch { return $false }
    }
    if (!(Test-Lab)) {
        $listener = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
        if ($listener) { throw '5173 端口被其他程序占用，请先关闭该程序后重试。' }
        $node = (Get-Command node -ErrorAction SilentlyContinue).Source
        if (!$node -and (Test-Path -LiteralPath 'D:\Download\node.exe')) { $node = 'D:\Download\node.exe' }
        if (!$node) { throw '未找到 Node.js，请恢复 Node.js 后重试。' }
        $vite = Join-Path $project 'node_modules\vite\bin\vite.js'
        if (!(Test-Path -LiteralPath $vite)) { throw '项目依赖缺失，请联系开发者恢复依赖。' }
        if (!(Test-Path -LiteralPath 'public\models\lychee.glb')) { throw '荔枝模型文件缺失，请恢复 public/models/lychee.glb。' }
        $logDir = Join-Path $project 'outputs'
        New-Item -ItemType Directory -Force -Path $logDir | Out-Null
        $process = Start-Process -FilePath $node -ArgumentList @(('"' + $vite + '"'), '--host', '127.0.0.1', '--port', '5173', '--strictPort') -WorkingDirectory $project -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'server.log') -RedirectStandardError (Join-Path $logDir 'server-error.log') -PassThru
        $ready = $false
        for ($i = 0; $i -lt 40; $i++) {
            if (Test-Lab) { $ready = $true; break }
            if ($process.HasExited) { break }
            Start-Sleep -Milliseconds 500
        }
        if (!$ready) { throw '服务器未能启动，请查看 outputs/server-error.log。' }
    }
    Start-Process $url
    Write-Host '网页已打开。服务器将在后台运行；电脑重启后请再次双击桌面快捷方式。'
    exit 0
} catch {
    Write-Host ('启动失败：' + $_.Exception.Message) -ForegroundColor Red
    exit 1
}
