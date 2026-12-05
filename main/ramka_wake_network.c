#include "ramka_wake_network.h"

#include "sdkconfig.h"

bool ramka_wake_needs_wifi(rotation_mode_t mode, bool ha_configured, bool update_check_due)
{
#if CONFIG_RAMKA_OFFLINE || CONFIG_RAMKA_LAN
    (void) mode;
    (void) ha_configured;
    (void) update_check_due;
    return false;
#else
    return mode == ROTATION_MODE_URL || ha_configured || update_check_due;
#endif
}

bool ramka_rotation_fetches_url(rotation_mode_t mode)
{
#if CONFIG_RAMKA_OFFLINE || CONFIG_RAMKA_LAN
    (void) mode;
    return false;
#else
    return mode == ROTATION_MODE_URL;
#endif
}

bool ramka_cold_boot_uses_network(void)
{
#if CONFIG_RAMKA_OFFLINE
    return false;
#elif CONFIG_RAMKA_LAN
    return true;
#else
    return true;
#endif
}