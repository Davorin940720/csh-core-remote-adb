# Cawood Remote ADB

This package targets Home Assistant Core in Termux Debian on the Galaxy Tab S5e. It provides an administrator-only, one-command-at-a-time Android shell, a UID check, and a button to request root ADB. For interactive sessions, use Windows Platform Tools. Anyone with a Home Assistant administrator session can use the panel to run Android commands with the permissions of the ADB daemon. Keep administrator accounts and tokens protected.

## Install with HACS

1. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Add `https://github.com/Davorin940720/csh-core-remote-adb` with category **Integration**.
3. Open **CSH Core - Cawood Remote ADB** in HACS and select **Download**.
4. In Termux Debian, run `apt update && apt install -y adb` to install the ADB binary used by the integration.
5. Restart Home Assistant. Open **Settings → Devices & services → Add integration**, choose **Cawood Remote ADB**, and open **Remote ADB** in the sidebar.

## Pair Debian to the tablet

1. On Android, go to **Developer options → Wireless debugging**. Enable it while on your trusted home Wi-Fi. Open **Pair device with pairing code**.
2. In Debian, run the following block. Enter the temporary pairing port when prompted, then enter the code when ADB asks.

```bash
read -r -p 'Android wireless debugging pairing port: ' cawood_pair_port
adb pair "127.0.0.1:${cawood_pair_port}"
```

   If loopback pairing fails, retry with the Android Wi-Fi address displayed on the pairing screen using the prompted block below. The panel still uses loopback for the regular ADB connection.

```bash
read -r -p 'Android pairing address and port, exactly as displayed: ' cawood_pair_address
adb pair "${cawood_pair_address}"
```

3. Close the pairing dialog. Enter the **connection port** from the main Wireless debugging screen in the HA panel and select **Check connection and UID**. Use **Restart ADB as root** if required. That can interrupt the connection. Refresh the Android Wireless debugging screen, update the port if it changed, and repeat the UID check. UID 0 confirms root.
4. An ADB command in progress can take up to 20 seconds. The panel displays bounded output and supports commands that finish on their own. A client timeout can leave a command running on Android.

If HA runs as a different Debian user from the one that performed pairing, pair as the HA service user or have that user use the same local ADB server with the paired key. Verify the HA connection before relying on it remotely.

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
