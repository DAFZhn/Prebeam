param([Parameter(Mandatory=$true)][string]$Job)
$ErrorActionPreference = 'Stop'
$model = Get-Content "$PSScriptRoot/model.json" -Encoding UTF8 -Raw | ConvertFrom-Json
$changes = Get-Content "$Job/inputs.json" -Encoding UTF8 -Raw | ConvertFrom-Json
$allowed = @{}
foreach ($sheet in $model) {
    foreach ($cell in $sheet.cells) {
        if ($cell.edit) { $allowed["$($sheet.id):$($cell.a)"] = $cell }
    }
}
foreach ($change in $changes.PSObject.Properties) {
    $cell = $allowed[$change.Name]
    if (!$cell) { throw "Celda no editable: $($change.Name)" }
    if ($cell.v -is [string]) {
        if ($change.Value -isnot [string] -or $change.Value -cnotmatch '^TL-[1-6]$') { throw 'Nivel de prueba inválido.' }
    } elseif ($change.Value -isnot [ValueType] -or $change.Value -is [bool] -or [double]::IsInfinity($change.Value)) {
        throw "Valor numérico inválido: $($change.Name)"
    }
}
$values = @{}
$errors = @()
$excel = New-Object -ComObject Excel.Application
try {
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.AutomationSecurity = 3
    $excel.EnableEvents = $false
    $excel.AskToUpdateLinks = $false
    $book = $excel.Workbooks.Open((Join-Path $PSScriptRoot 'bridge-deck.xlsm'), 0, $true)
    try {
        foreach ($change in $changes.PSObject.Properties) {
            $sheetId, $address = $change.Name -split ':'
            $range = $book.Worksheets.Item([int]$sheetId).Range($address)
            if ($range.HasFormula) { throw "La celda $address contiene una fórmula." }
            if ($change.Value -is [string]) { $range.Value2 = $change.Value }
            else { $range.Value2 = [double]$change.Value }
        }
        $excel.CalculateFullRebuild()
        foreach ($sheet in $model) {
            $ws = $book.Worksheets.Item([int]$sheet.id)
            $matrix = $ws.Range('A1', 'AZ400').Value2
            foreach ($cell in $sheet.cells) {
                if (!$cell.f) { continue }
                $key = "$($sheet.id):$($cell.a)"
                $value = if ($cell.r -le 400 -and $cell.c -le 52) { $matrix[$cell.r,$cell.c] } else { $ws.Range($cell.a).Value2 }
                if ($value -is [int] -and $value -lt -2146800000) {
                    $value = $ws.Range($cell.a).Text
                    $errors += "$($sheet.name) · $($cell.a) · $value"
                }
                $values[$key] = $value
            }
        }
        $book.SaveCopyAs((Join-Path $Job 'resultado.xlsm'))
        $result = @{values=$values; errors=@($errors)} | ConvertTo-Json -Depth 4 -Compress
        [IO.File]::WriteAllText((Join-Path $Job 'result.json'), $result, [Text.UTF8Encoding]::new($false))
    } finally {
        $book.Close($false)
        [void][Runtime.InteropServices.Marshal]::ReleaseComObject($book)
    }
} finally {
    $excel.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
}