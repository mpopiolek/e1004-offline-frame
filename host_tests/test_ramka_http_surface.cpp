// Which HTTP routes a product build registers (ramka_http_surface.h).
// The same macros gate http_server.c, so LAN keeps upload, gallery, local
// config and rotate, and drops URL / Home Assistant / HTTPS OTA.

#include <gtest/gtest.h>

extern "C" {
#include "ramka_http_surface.h"
}

#if CONFIG_RAMKA_OFFLINE

TEST(RamkaHttpSurfaceOffline, ServerAndCloudStayOut)
{
    EXPECT_FALSE(ramka_http_local_routes_enabled());
    EXPECT_FALSE(ramka_http_cloud_routes_enabled());
}

#elif CONFIG_RAMKA_LAN

TEST(RamkaHttpSurfaceLan, LocalRoutesWithoutCloud)
{
    EXPECT_TRUE(ramka_http_local_routes_enabled());
    EXPECT_FALSE(ramka_http_cloud_routes_enabled());
}

#else

TEST(RamkaHttpSurfaceUpstream, LocalAndCloudRoutes)
{
    EXPECT_TRUE(ramka_http_local_routes_enabled());
    EXPECT_TRUE(ramka_http_cloud_routes_enabled());
}

#endif
