// Wake-time WiFi policy for the LAN product build (ramka_wake_network.c).

#include <gtest/gtest.h>

extern "C" {
#include "config.h"
#include "ramka_wake_network.h"
}

TEST(RamkaWakeNetworkLan, NeverNeedsWifiForHaOtaOrUrl)
{
    EXPECT_FALSE(ramka_wake_needs_wifi(ROTATION_MODE_URL, true, true));
    EXPECT_FALSE(ramka_wake_needs_wifi(ROTATION_MODE_STORAGE, true, true));
}

TEST(RamkaWakeNetworkLan, NeverFetchesUrl)
{
    EXPECT_FALSE(ramka_rotation_fetches_url(ROTATION_MODE_URL));
    EXPECT_FALSE(ramka_rotation_fetches_url(ROTATION_MODE_STORAGE));
}

TEST(RamkaWakeNetworkLan, ColdBootUsesNetworkStack)
{
    EXPECT_TRUE(ramka_cold_boot_uses_network());
}
