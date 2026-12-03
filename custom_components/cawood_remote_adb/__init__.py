"""Administrator-only ADB commands against the local Android tablet."""
import asyncio
from pathlib import Path

import voluptuous as vol

from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntryState

DOMAIN = "cawood_remote_adb"
PANEL_URL = f"/{DOMAIN}/panel.js"
ADB = "/usr/bin/adb"
OUTPUT_LIMIT = 65536


async def _adb(*arguments):
    """Run one bounded ADB operation without invoking a Debian shell."""
    process = await asyncio.create_subprocess_exec(
        ADB,
        *arguments,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        async with asyncio.timeout(20):
            data = await process.stdout.readexactly(OUTPUT_LIMIT + 1)
    except asyncio.IncompleteReadError as error:
        await process.wait()
        return process.returncode, error.partial.decode(errors="replace").strip()
    else:
        return 1, data[:OUTPUT_LIMIT].decode(errors="replace") + "\n[Output limit reached]"
    finally:
        if process.returncode is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
            await process.communicate()


async def async_setup(hass, config):
    """Register the assets and authenticated command handler once."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(PANEL_URL, str(Path(__file__).with_name("panel.js")), False)]
    )
    websocket_api.async_register_command(hass, _command)
    hass.data[DOMAIN] = asyncio.Lock()
    return True


async def async_setup_entry(hass, entry):
    """Add the sidebar panel."""
    frontend.async_register_built_in_panel(
        hass, "custom", "Remote ADB", "mdi:android-debug-bridge",
        frontend_url_path=DOMAIN,
        config={"_panel_custom": {"name": "cawood-remote-adb", "module_url": PANEL_URL}},
        require_admin=True,
    )
    return True


async def async_unload_entry(hass, entry):
    """Remove the sidebar panel and disable command access."""
    async with hass.data[DOMAIN]:
        frontend.async_remove_panel(hass, DOMAIN)
    return True


@websocket_api.websocket_command({
    vol.Required("type"): f"{DOMAIN}/run",
    vol.Required("port"): vol.All(int, vol.Range(min=1024, max=65535)),
    vol.Required("action"): vol.In(("check", "root", "shell")),
    vol.Optional("command", default=""): vol.All(str, vol.Length(max=4096)),
})
@websocket_api.async_response
async def _command(hass, connection, msg):
    """Run a command only for a Home Assistant administrator."""
    if not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Administrator access is required.")
        return

    lock = hass.data[DOMAIN]
    if lock.locked():
        connection.send_error(msg["id"], "busy", "An ADB operation is already running.")
        return

    async with lock:
        if not any(
            entry.state is ConfigEntryState.LOADED
            for entry in hass.config_entries.async_entries(DOMAIN)
        ):
            connection.send_error(msg["id"], "disabled", "Enable Cawood Remote ADB first.")
            return
        target = f"127.0.0.1:{msg['port']}"
        action = msg["action"]
        command = msg["command"].strip()
        if action == "shell" and (not command or "\x00" in command):
            connection.send_error(msg["id"], "invalid_command", "Enter a shell command.")
            return
        try:
            _, connect_output = await _adb("connect", target)
            status_code, status = await _adb("-s", target, "get-state")
            if status_code != 0 or status != "device":
                connection.send_error(msg["id"], "adb_disconnected", f"{connect_output}\n{status}".strip())
                return

            if action == "root":
                args = ("root",)
            else:
                args = ("shell", "-T", command if action == "shell" else "id")
            code, output = await _adb("-s", target, *args)
        except FileNotFoundError:
            connection.send_error(msg["id"], "adb_missing", "Install adb in Debian using apt.")
            return
        except TimeoutError:
            connection.send_error(msg["id"], "adb_timeout", "ADB exceeded the 20-second operation limit.")
            return
        except OSError as error:
            connection.send_error(msg["id"], "adb_error", str(error))
            return
        connection.send_result(msg["id"], {"exit_code": code, "output": output})
