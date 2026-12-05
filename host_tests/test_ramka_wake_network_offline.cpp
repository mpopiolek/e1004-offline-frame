#include <gtest/gtest.h>

extern "C" {
#include "config.h"
#include "ramka_wake_network.h"
}

TEST(RamkaWakeNetworkOffline, NeverNeedsWifi)
{
    EXPECT_FALSE(ramka_wake_needs_wifi(ROTATION_MODE_URL, true, true));
    EXPECT_FALSE(ramka_wake_needs_wifi(ROTATION_MODE_STORAGE, true, true));
}

TEST(RamkaWakeNetworkOffline, NeverFetchesUrl)
{
    EXPECT_FALSE(ramka_rotation_fetches_url(ROTATION_MODE_URL));
    EXPECT_FALSE(ramka_rotation_fetches_url(ROTATION_MODE_STORAGE));
}

TEST(RamkaWakeNetworkOffline, ColdBootSkipsNetworkStack)
{
    EXPECT_FALSE(ramka_cold_boot_uses_network());
}