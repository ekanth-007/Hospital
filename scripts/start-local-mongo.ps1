$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dataPath = Join-Path $root '.local\mongodb'
New-Item -ItemType Directory -Path $dataPath -Force | Out-Null
$mongod = (Get-Command mongod -ErrorAction Stop).Source
& $mongod --dbpath $dataPath --bind_ip 127.0.0.1 --port 27017
