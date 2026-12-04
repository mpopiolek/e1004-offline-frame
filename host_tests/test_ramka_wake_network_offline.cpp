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