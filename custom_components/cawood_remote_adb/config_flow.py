"""Set up the Cawood Remote ADB sidebar panel."""
from homeassistant import config_entries


class CawoodRemoteADBConfigFlow(config_entries.ConfigFlow, domain="cawood_remote_adb"):
    """Configure one local tablet."""

    async def async_step_user(self, user_input=None):
        """Confirm installation."""
        await self.async_set_unique_id("local_tablet")
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Cawood Remote ADB", data={})
        return self.async_show_form(step_id="user")
