@echo off
echo Enter your OneMap API email and password in the local Windows credential prompt.
echo This helper sends them only to the official OneMap API over HTTPS. It does not save them.
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; try { $cred=Get-Credential -Message 'OneMap API credentials'; if(!$cred){exit 1}; $body=@{email=$cred.UserName;password=$cred.GetNetworkCredential().Password} | ConvertTo-Json -Compress; $token=Invoke-RestMethod -Method Post -Uri 'https://www.onemap.gov.sg/api/auth/post/getToken' -ContentType 'application/json' -Body $body -TimeoutSec 20; if(!$token.access_token){throw 'No token returned'}; Write-Host ''; Write-Host 'Copy the following line into the .env file. Do not send or post it:'; Write-Host ('ONEMAP_TOKEN='+$token.access_token); Write-Host 'The token expires after three days.' } catch { Write-Host 'Could not get a token. Confirm your OneMap API account is active and your credentials are correct.'; exit 1 }"
pause
