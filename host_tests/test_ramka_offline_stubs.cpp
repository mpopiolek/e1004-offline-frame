// Cloud-module stubs shared by the offline build and the LAN product.
// LAN still links http_server.c, so this file must not define http_server_init
// when CONFIG_RAMKA_LAN is on.

#include <gtest/gtest.h>

#include <cstring>

extern "C" {
#include "cert_pin.h"
#include "esp_err.h"
#include "ha_integration.h"
#include "http_server.h"
#include "ota_manager.h"

#if !CONFIG_RAMKA_OFFLINE
// Distinct from the offline stub's ESP_ERR_NOT_SUPPORTED. A second definition
// of http_server_init in ramka_offline_stubs.c fails the link.
esp_err_t http_server_init(void)
{
    return (esp_err_t) 0x11;
}
#endif
}

TEST(RamkaOfflineStubs, HaStaysUnconfigured)
{
    EXPECT_FALSE(ha_is_configured());
    bool rotate = false;
    bool install = true;
    EXPECT_EQ(ha_notify_online(&rotate, &install), ESP_OK);
    EXPECT_TRUE(rotate);
    EXPECT_FALSE(install);
    EXPECT_EQ(ha_notify_offline(), ESP_OK);
    EXPECT_EQ(ha_notify_update(), ESP_OK);
}

TEST(RamkaOfflineStubs, OtaRefusesNetworkUpdate)
{
    bool available = true;
    EXPECT_EQ(ota_check_for_update(&available, 30), ESP_ERR_NOT_SUPPORTED);
    EXPECT_FALSE(available);
    EXPECT_EQ(ota_check_for_update_automatic(), ESP_ERR_NOT_SUPPORTED);
    EXPECT_EQ(ota_start_update(), ESP_ERR_NOT_SUPPORTED);
    EXPECT_EQ(ota_install_latest(), ESP_ERR_NOT_FOUND);
    EXPECT_FALSE(ota_should_check_daily());
    EXPECT_FALSE(ota_wake_start_pending_update());

    ota_status_t status;
    memset(&status, 0x5a, sizeof(status));
    ota_get_status(&status);
    EXPECT_EQ(status.state, OTA_STATE_IDLE);
    EXPECT_EQ(status.current_version[0], '\0');
    EXPECT_EQ(status.latest_version[0], '\0');
    EXPECT_EQ(status.error_message[0], '\0');
    EXPECT_EQ(status.progress_percent, 0);
    EXPECT_EQ(status.rolled_back_version[0], '\0');

#if CONFIG_RAMKA_LAN
    EXPECT_STREQ(ota_get_current_version(), "dev-lan");
#else
    EXPECT_STREQ(ota_get_current_version(), "dev-offline");
#endif
}

TEST(RamkaOfflineStubs, CertPinRefusesFetch)
{
    char err[96];
    err[0] = '\0';
    EXPECT_EQ(cert_pin_fetch_and_store("https://example.invalid/a.jpg", err, sizeof(err)),
              ESP_ERR_NOT_SUPPORTED);
    EXPECT_NE(strstr(err, "disabled"), nullptr);
    cert_pin_clear();
    EXPECT_EQ(cert_pin_accept_any(nullptr), ESP_OK);
}

#if CONFIG_RAMKA_OFFLINE

TEST(RamkaOfflineStubs, HttpServerIsUnsupported)
{
    EXPECT_EQ(http_server_init(), ESP_ERR_NOT_SUPPORTED);
    EXPECT_EQ(http_server_stop(), ESP_OK);
    http_server_set_ready();
}

#else

TEST(RamkaOfflineStubs, HttpServerIsNotStubbed)
{
    EXPECT_EQ(http_server_init(), (esp_err_t) 0x11);
}

#endif
