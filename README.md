# Cawood Remote ADB

This package targets Home Assistant Core in Termux Debian on the Galaxy Tab S5e. It provides an administrator-only, one-command-at-a-time Android shell, a UID check, and a button to request root ADB. For interactive sessions, use Windows Platform Tools. Anyone with a Home Assistant administrator session can use the panel to run Android commands with the permissions of the ADB daemon. Keep administrator accounts and tokens protected.

## Install with HACS

1. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Add `https://github.com/Davorin940720/csh-core-remote-adb` with category **Integration**.
3. Open **CSH Core - Cawood Remote ADB** in HACS and select **Download**.
4. In Termux Debian, run `apt update && apt install -y adb` to install the ADB binary used by the integration.
5. Restart Home Assistant. Open **Settings → Devices & services → Add integration**, choose **Cawood Remote ADB**, and open **Remote ADB** in the sidebar.

## Pair and connect in Home Assistant

1. On Android, open **Developer options → Wireless debugging** and turn it on.
2. In the **Remote ADB** sidebar panel, enter the tablet's private IPv4 address under **Tablet IP**.
3. Tap **Pair device with pairing code** on Android. While the dialog is open, enter its pairing port and six-digit code in the panel and select **Pair device**. The panel clears the code from the form when submitted and saves only the tablet IP and connection port.
4. Close the Android pairing dialog. Enter the port shown on the main **Wireless debugging** screen in **Connection port** and select **Connect & check UID**. The pairing port and connection port are separate.
5. If needed, choose **Restart ADB as root**. Check whether Android changed the connection port, then run the UID check again. UID 0 confirms root access.

Use **Quick commands** for device details, uptime, battery, storage, memory, installed user apps, recent logs, or network interfaces. **Android shell** accepts individual commands. Commands are time-limited and the panel caps output.

## Connect from Windows away from home

1. Install current Android SDK Platform Tools on Windows and open PowerShell in the Platform Tools folder. While Windows and the tablet are on your trusted home Wi-Fi, open a fresh **Pair device with pairing code** dialog on Android and run:

```powershell
$cawoodPairAddress = Read-Host 'Enter the Android pairing IP address and port'
.\adb.exe pair $cawoodPairAddress
```

2. Install Tailscale on Windows and Android, sign them into your private tailnet and restrict tablet access to your authorised Windows device through your tailnet policy. Keep router port forwarding for ADB disabled. Use the tablet's **IPv4 Tailscale address** and the **connection port** from the main Android Wireless debugging screen:

```powershell
$cawoodTabletAddress = Read-Host 'Enter the tablet Tailscale IPv4 address'
$cawoodAdbPort = Read-Host 'Enter the Android wireless debugging connection port'
$cawoodAdbTarget = "${cawoodTabletAddress}:${cawoodAdbPort}"
.\adb.exe connect $cawoodAdbTarget
.\adb.exe -s $cawoodAdbTarget shell id
```

   Once that check passes, use the same PowerShell window:

```powershell
.\adb.exe -s $cawoodAdbTarget shell
```

3. Test from a different network, such as a phone hotspot, before relying on it. Connection via the VPN address depends on whether the tablet's Wireless debugging listener is reachable over the Android VPN. If the VPN connection fails while local ADB works, the HA panel can still run commands when HA is reachable, and the Windows path needs a separate private forwarding setup.

## Recover after a reboot

Unlock Android, check that the tablet is connected to Wi-Fi and Tailscale is connected, then turn Wireless debugging back on if needed. Check the current connection port, update it in the panel and Windows, reconnect, and check the UID. Re-pair if Android no longer trusts the client. If HA has not started, start it using your existing Termux Debian workflow. This release uses manual recovery after a reboot or a Wi-Fi change. Before-first-unlock operation and the tablet's actual VPN reachability require device testing.
