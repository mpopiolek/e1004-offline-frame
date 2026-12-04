#pragma once

// Host tests include firmware sources that use Kconfig symbols. Targets override
// CONFIG_RAMKA_OFFLINE via compile definitions when needed.

#ifndef CONFIG_RAMKA_OFFLINE
#define CONFIG_RAMKA_OFFLINE 0
#endif

#ifndef CONFIG_RAMKA_LAN
#define CONFIG_RAMKA_LAN 0
#endif