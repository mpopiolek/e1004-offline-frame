#ifndef RAMKA_WAKE_NETWORK_H
#define RAMKA_WAKE_NETWORK_H

#include <stdbool.h>

#include "config.h"

/**
 * Whether a scheduled or button wake should bring up WiFi before rotating.
 * Compile-time offline builds never wake the radio; otherwise URL mode, HA,
 * or a due automatic OTA check require the network.
 */
bool ramka_wake_needs_wifi(rotation_mode_t mode, bool ha_configured, bool update_check_due);

#endif