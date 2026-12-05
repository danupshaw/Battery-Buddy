"""UI setup for Battery Buddy."""
from homeassistant import config_entries

class BatteryBuddyConfigFlow(config_entries.ConfigFlow, domain="battery_buddy"):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id("battery_buddy")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="Battery Buddy", data={})
