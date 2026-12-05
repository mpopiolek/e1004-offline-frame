// Wake-time WiFi policy for offline vs online builds (ramka_wake_network.c).

#include <gtest/gtest.h>

extern "C" {
#include "config.h"
#include "ramka_wake_network.h"
}

namespace
{

TEST(RamkaWakeNetwork, OnlineUrlModeNeedsWifi)
{
    EXPECT_TRUE(ramka_wake_needs_wifi(ROTATION_MODE_URL, false, false));
}

TEST(RamkaWakeNetwork, OnlineStorageSkipsWhenHaAndOtaIdle)
{
    EXPECT_FALSE(ramka_wake_needs_wifi(ROTATION_MODE_STORAGE, false, false));
}

TEST(RamkaWakeNetwork, OnlineStorageWakesForHa)
{
    EXPECT_TRUE(ramka_wake_needs_wifi(ROTATION_MODE_STORAGE, true, false));
}

TEST(RamkaWakeNetwork, OnlineStorageWakesForOtaCheck)
{
    EXPECT_TRUE(ramka_wake_needs_wifi(ROTATION_MODE_STORAGE, false, true));
}

TEST(RamkaWakeNetwork, OnlineUrlModeFetches)
{
    EXPECT_TRUE(ramka_rotation_fetches_url(ROTATION_MODE_URL));
}

TEST(RamkaWakeNetwork, OnlineStorageDoesNotFetch)
{
    EXPECT_FALSE(ramka_rotation_fetches_url(ROTATION_MODE_STORAGE));
}

TEST(RamkaWakeNetwork, ColdBootUsesNetworkStack)
{
    EXPECT_TRUE(ramka_cold_boot_uses_network());
}

}  // namespace