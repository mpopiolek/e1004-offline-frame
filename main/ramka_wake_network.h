#ifndef RAMKA_WAKE_NETWORK_H
#define RAMKA_WAKE_NETWORK_H

#include <stdbool.h>

#include "config.h"

/**
 * Whether a scheduled or button wake should bring up WiFi before rotating.
 * Offline and LAN product builds never wake the radio for HA, daily OTA, or
 * URL mode. Full-upstream-in-fork builds still do when URL, HA, or a due
 * automatic OTA check require the network.
 */
bool ramka_wake_needs_wifi(rotation_mode_t mode, bool ha_configured, bool update_check_due);

/**
 * Whether image rotation should fetch a remote URL. Offline and LAN product
 * builds always rotate from local storage, even when a saved mode says URL.
 */
bool ramka_rotation_fetches_url(rotation_mode_t mode);

/**
 * Whether an interactive cold boot (USB power-on, BOOT-button wake) should
 * bring up WiFi, provisioning, and the HTTP config server. True for LAN
 * product and full-upstream-in-fork; false for offline.
 */
bool ramka_cold_boot_uses_network(void);

#endif