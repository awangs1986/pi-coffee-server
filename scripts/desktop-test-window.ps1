param([guid]$TestId)
Add-Type -AssemblyName System.Windows.Forms
$window=New-Object Windows.Forms.Form
$window.Text="PI Coffee fixture $TestId"
$button=New-Object Windows.Forms.Button
$button.Text='Verify'
$button.Add_Click({$button.Text='Done'})
$window.Controls.Add($button)
$other=New-Object Windows.Forms.Form
$other.Text="PI Coffee second $TestId"
$otherLabel=New-Object Windows.Forms.Button
$otherLabel.Text='Second'
$other.Controls.Add($otherLabel)
$window.Add_Shown({$other.Show()})
$timer=New-Object Windows.Forms.Timer
$timer.Interval=30000
$timer.Add_Tick({$window.Close()})
$timer.Start()
[Windows.Forms.Application]::Run($window)
