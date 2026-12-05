// Offline build of config_manager: a frame that used to fetch a URL, talk to
// Home Assistant, or store AI keys comes up in storage mode with those
// fields inactive, including on a board with no SD card.

#include <gtest/gtest.h>

#include <ctime>
#include <string>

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
#include "config.h"
#include "config_manager.h"

extern bool test_storage_persistent;
extern int test_semaphore_create_fails;
}

namespace
{

const std::string NS = NVS_NAMESPACE;

class ConfigManagerOfflineTest : public ::testing::Test
{
   protected:
    void SetUp() override
    {
        fake_nvs_reset();
        test_storage_persistent = false;
        test_semaphore_create_fails = 0;
    }

    void Init()
    {
        ASSERT_EQ(config_manager_init(), ESP_OK);
    }
};

TEST_F(ConfigManagerOfflineTest, NoStorageStillDefaultsToStorage)
{
    Init();
    EXPECT_EQ(config_manager_get_rotation_mode(), ROTATION_MODE_STORAGE);
    config_manager_set_rotation_mode(ROTATION_MODE_STORAGE);
    EXPECT_EQ(config_manager_get_rotation_mode(), ROTATION_MODE_STORAGE);
}

TEST_F(ConfigManagerOfflineTest, IgnoresSavedUrlHaAiAndUpdate)
{
    fake_nvs_put_u8(NS, NVS_ROTATION_MODE_KEY, ROTATION_MODE_URL);
    fake_nvs_put_str(NS, NVS_IMAGE_URL_KEY, "https://srv/image");
    fake_nvs_put_str(NS, NVS_HA_URL_KEY, "http://ha:8123");
    fake_nvs_put_str(NS, NVS_OPENAI_API_KEY_KEY, "sk-openai");
    fake_nvs_put_str(NS, NVS_GOOGLE_API_KEY_KEY, "g-key");
    fake_nvs_put_u8(NS, NVS_AUTO_UPDATE_KEY, 1);

    Init();

    EXPECT_EQ(config_manager_get_rotation_mode(), ROTATION_MODE_STORAGE);
    EXPECT_STREQ(config_manager_get_image_url(), "");
    EXPECT_STREQ(config_manager_get_ha_url(), "");
    EXPECT_STREQ(config_manager_get_openai_api_key(), "");
    EXPECT_STREQ(config_manager_get_google_api_key(), "");
    EXPECT_FALSE(config_manager_get_auto_update());
    EXPECT_FALSE(config_manager_has_ca_cert());

    config_manager_set_rotation_mode(ROTATION_MODE_URL);
    config_manager_set_image_url("https://other");
    config_manager_set_ha_url("http://ha");
    config_manager_set_openai_api_key("sk");
    config_manager_set_google_api_key("gk");
    config_manager_set_auto_update(true);
    config_manager_set_access_token("tok");
    config_manager_set_http_header_key("X-Auth");
    config_manager_set_http_header_value("secret");

    EXPECT_EQ(config_manager_get_rotation_mode(), ROTATION_MODE_STORAGE);
    EXPECT_STREQ(config_manager_get_image_url(), "");
    EXPECT_STREQ(config_manager_get_ha_url(), "");
    EXPECT_STREQ(config_manager_get_openai_api_key(), "");
    EXPECT_STREQ(config_manager_get_google_api_key(), "");
    EXPECT_FALSE(config_manager_get_auto_update());
    EXPECT_STREQ(config_manager_get_access_token(), "");
    EXPECT_STREQ(config_manager_get_http_header_key(), "");
    EXPECT_STREQ(config_manager_get_http_header_value(), "");

    std::string stored_url;
    uint8_t stored_mode = 0xFF;
    ASSERT_TRUE(fake_nvs_get_str_value(NS, NVS_IMAGE_URL_KEY, &stored_url));
    ASSERT_TRUE(fake_nvs_get_u8_value(NS, NVS_ROTATION_MODE_KEY, &stored_mode));
    EXPECT_EQ(stored_url, "https://srv/image");
    EXPECT_EQ(stored_mode, static_cast<uint8_t>(ROTATION_MODE_URL));
}

}  // namespace
