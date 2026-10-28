$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$projectRoot = Split-Path $PSScriptRoot -Parent
$audioRoot = Join-Path $projectRoot 'audio-source'
New-Item -ItemType Directory -Force -Path $audioRoot | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$speaker.SelectVoice('Microsoft Zira Desktop')
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
try {
  $words = Get-Content -Raw -Encoding UTF8 (Join-Path $projectRoot 'miniprogram/data/words.json') | ConvertFrom-Json
  $lessons = Get-Content -Raw -Encoding UTF8 (Join-Path $projectRoot 'miniprogram/data/lessons.json') | ConvertFrom-Json
  foreach ($item in $words) {
    $speaker.SetOutputToWaveFile((Join-Path $audioRoot ($item.word + '.wav')), $format)
    $speaker.Speak($item.word)
  }
  foreach ($item in $lessons) {
    if ($item.kind -eq 'listening') {
      $speaker.SetOutputToWaveFile((Join-Path $audioRoot ($item.id + '.wav')), $format)
      $speaker.Speak($item.transcript)
    }
  }
} finally { $speaker.Dispose() }
Write-Output 'English WAV generation complete.'
