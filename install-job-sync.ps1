# Run once from the Handpick installation folder as the Windows user running the site.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$name = 'Handpick - Sri Lanka evening job refresh'
$nodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$folder = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$server = Join-Path $folder 'server.js'
if (-not (Test-Path -LiteralPath $server -PathType Leaf)) { throw 'Handpick server.js is missing.' }
$existing = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
if ($existing -and ($existing.Actions.WorkingDirectory -ne $folder -or $existing.Actions.Arguments -notlike '*server.js --scheduled-sync')) {
  throw 'A different task already uses this name.'
}
$action = New-ScheduledTaskAction -Execute $nodePath -Argument '--env-file-if-exists=.env server.js --scheduled-sync' -WorkingDirectory $folder
$zone = [TimeZoneInfo]::FindSystemTimeZoneById('Sri Lanka Standard Time')
$day = [TimeZoneInfo]::ConvertTimeFromUtc([DateTime]::UtcNow,$zone).Date
$triggers = foreach ($i in 0..7) {
  $time = [TimeZoneInfo]::ConvertTimeToUtc($day.AddHours(18).AddMinutes(15*$i),$zone)
  $t = New-ScheduledTaskTrigger -Daily -At $time.ToLocalTime()
  $t.StartBoundary = $time.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
  $t
}
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 2 -Minutes 5)
Register-ScheduledTask -TaskName $name -TaskPath '\' -Description 'Refresh pending Handpick feeds between 18:00 and 20:00 in Asia/Colombo and expire jobs after 30 days.' -Action $action -Trigger $triggers -Principal $principal -Settings $settings -Force | Select-Object TaskName, State
Get-ScheduledTaskInfo -TaskName $name -TaskPath '\' | Select-Object NextRunTime,LastTaskResult
