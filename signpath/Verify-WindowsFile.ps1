# Validate the exact executable allowed by the corresponding SignPath configuration.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('player','installer')][string]$Kind,
    [Parameter(Mandatory)][string]$Directory,
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [switch]$Signed
)

$ErrorActionPreference = 'Stop'
$product = 'YouTube Music Mini Player'
$name = if ($Kind -eq 'player') { "$product.exe" } else { "$product Setup $Version.exe" }
$file = Get-Item -LiteralPath (Join-Path $Directory $name)
$info = $file.VersionInfo
if ($info.ProductName -cne $product -or $info.ProductVersion -cne $Version -or $info.FileVersion -cne $Version) {
    throw "Unexpected product or version in $name"
}

$signature = Get-AuthenticodeSignature -LiteralPath $file.FullName
if ($Signed) {
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) {
        throw "Expected a valid, timestamped signature on $name. Found $($signature.Status)."
    }
    $publisher = $signature.SignerCertificate.GetNameInfo(
        [System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
    if ($publisher -cne 'SignPath Foundation') {
        throw "Unexpected signing identity on $name. Check the Foundation certificate before proceeding."
    }
} elseif ($signature.Status -ne 'NotSigned') {
    throw "Expected an unsigned input for $name. Found $($signature.Status)."
}

Write-Output "$name ($Version) - $($signature.Status)"
Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256 | Format-List Hash
