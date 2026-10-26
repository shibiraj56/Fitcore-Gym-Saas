Add-Type -AssemblyName System.Drawing

$srcPath = "D:\sr-code-labs-gym-saas\public\gymstack-logo.png"
$bmp = New-Object System.Drawing.Bitmap($srcPath)

# 1. Perfectly framed Symbol (Dumbbell + G mark with glow and balanced padding)
# Center X = 788, Center Y = 340
# X from 380 to 1196 (width = 816)
# Y from 20 to 560 (height = 540)
$rectSymbol = New-Object System.Drawing.Rectangle(380, 20, 816, 540)
$bmpSymbol = $bmp.Clone($rectSymbol, $bmp.PixelFormat)
$bmpSymbol.Save("D:\sr-code-labs-gym-saas\public\gymstack-symbol.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmpSymbol.Dispose()
Write-Host "Updated public\gymstack-symbol.png (816x540)"

# 2. Also prepare a square icon version: 640x640 for favicons or square tiles
$sqSize = 640
$sqBmp = New-Object System.Drawing.Bitmap($sqSize, $sqSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sqBmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

# Background color matching deep graphite vignette #0C0A15
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 12, 10, 21))
$g.FillRectangle($bgBrush, 0, 0, $sqSize, $sqSize)

# Draw the symbol centered: width 816->600, height 540->397
$destW = 600
$destH = [int](540 * (600 / 816)) # 397
$destX = [int](($sqSize - $destW) / 2) # 20
$destY = [int](($sqSize - $destH) / 2) # 121
$srcRect = New-Object System.Drawing.Rectangle(380, 20, 816, 540)
$destRect = New-Object System.Drawing.Rectangle($destX, $destY, $destW, $destH)
$g.DrawImage($bmp, $destRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

$g.Dispose()
$bgBrush.Dispose()
$sqBmp.Save("D:\sr-code-labs-gym-saas\public\gymstack-icon.png", [System.Drawing.Imaging.ImageFormat]::Png)
$sqBmp.Dispose()
Write-Host "Created public\gymstack-icon.png (640x640 square)"

# 3. Crop Wordmark (GymStack + GYM MANAGEMENT)
$rectWordmark = New-Object System.Drawing.Rectangle(250, 560, 1110, 260)
$bmpWordmark = $bmp.Clone($rectWordmark, $bmp.PixelFormat)
$bmpWordmark.Save("D:\sr-code-labs-gym-saas\public\gymstack-wordmark.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmpWordmark.Dispose()
Write-Host "Created public\gymstack-wordmark.png (1110x260)"

$bmp.Dispose()
