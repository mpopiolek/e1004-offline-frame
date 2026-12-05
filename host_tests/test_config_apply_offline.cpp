// Offline build of apply_config_from_json: URL, certificate pinning, Home
// Assistant and AI keys are ignored. Local settings still apply.

#include <gtest/gtest.h>

#include <ctime>

#include "fake_nvs.h"

#ifdef _WIN32
extern "C" {
int setenv(const char *name, const char *value, int overwrite)
{
    (void) overwrite;
    return _putenv_s(name, value == nullptr ? "" : value);
}

struct tm *localtime_r(const time_t *t, struct tm *out)
{
    return localtime_s(out, t) == 0 ? out : nullptr;
}

struct tm *gmtime_r(const time_t *t, struct tm *out)
{
    return gmtime_s(out, t) == 0 ? out : nullptr;
}
}
#endif

extern "C" {
#include "cJSON.h"
#include "cert_pin.h"
#include "config.h"
#include "config_manager.h"
#include "debug_log.h"
#include "display_manager.h"
#include "http_auth.h"
#include "mdns_service.h"
#include "periodic_tasks.h"
#include "power_manager.h"
#include "utils.h"
#include "wifi_manager.h"

extern bool test_storage_persistent;
}

namespace
{

struct Calls {
    int pins = 0;
    int pin_clears = 0;
    int mdns_hostname = 0;
};

Calls g;

}  // namespace

extern "C" {

esp_err_t mdns_service_update_hostname(void)
{
    g.mdns_hostname++;
    return ESP_OK;
}

esp_err_t wifi_manager_update_hostname(void)
{
    return ESP_OK;
}

esp_err_t wifi_manager_connect(const char *ssid, const char *password)
{
    (void) ssid;
    (void) password;
    return ESP_OK;
}

esp_err_t periodic_tasks_force_run(const char *task_name)
{
    (void) task_name;
    return ESP_OK;
}

esp_err_t periodic_tasks_check_and_run(void)
{
    return ESP_OK;
}

void display_manager_initialize_paint(void) {}

void power_manager_reset_rotate_timer(void) {}

void power_manager_set_deep_sleep_enabled(bool enabled)
{
    config_manager_set_deep_sleep_enabled(enabled);
}

esp_err_t cert_pin_fetch_and_store(const char *url, char *err_out, size_t err_out_len)
{
    (void) url;
    (void) err_out;
    (void) err_out_len;
    g.pins++;
    return ESP_FAIL;
}

void cert_pin_clear(void)
{
    g.pin_clears++;
}

void http_auth_limiter_reset(void) {}

void debug_log_set_enabled(bool enabled)
{
    (void) enabled;
}

}  // extern "C"

namespace
{

class ConfigApplyOfflineTest : public ::testing::Test
{
   protected:
    void SetUp() override
    {
        g = Calls();
        fake_nvs_reset();
        fake_nvs_put_str(NVS_NAMESPACE, "unrelated", "x");
        test_storage_persistent = false;
        ASSERT_EQ(config_manager_init(), ESP_OK);
    }

    esp_err_t Apply(const char *json)
    {
        cJSON *root = cJSON_Parse(json);
        EXPECT_NE(root, nullptr);
        esp_err_t err = apply_config_from_json(root, false);
        cJSON_Delete(root);
        return err;
    }
};

TEST_F(ConfigApplyOfflineTest, RemoteFieldsAreIgnoredAndLocalOnesApply)
{
    EXPECT_EQ(Apply(R"({
        "rotation_mode":"url",
        "image_url":"https://srv/image",
        "ha_url":"http://ha:8123",
        "openai_api_key":"sk",
        "google_api_key":"gk",
        "auto_update":true,
        "access_token":"tok",
        "sd_rotation_mode":"sequential",
        "device_name":"Kitchen"
    })"),
              ESP_OK);

    EXPECT_EQ(g.pins, 0);
    EXPECT_EQ(g.pin_clears, 0);
    EXPECT_EQ(config_manager_get_rotation_mode(), ROTATION_MODE_STORAGE);
    EXPECT_STREQ(config_manager_get_image_url(), "");
    EXPECT_STREQ(config_manager_get_ha_url(), "");
    EXPECT_STREQ(config_manager_get_openai_api_key(), "");
    EXPECT_STREQ(config_manager_get_google_api_key(), "");
    EXPECT_STREQ(config_manager_get_access_token(), "");
    EXPECT_FALSE(config_manager_get_auto_update());
    EXPECT_EQ(config_manager_get_sd_rotation_mode(), SD_ROTATION_SEQUENTIAL);
    EXPECT_STREQ(config_manager_get_device_name(), "Kitchen");
    EXPECT_EQ(g.mdns_hostname, 1);
}

}  // namespace
