// No-op replacements for cloud modules when CONFIG_RAMKA_OFFLINE or
// CONFIG_RAMKA_LAN is on. Real implementations live in ha_integration.c,
// ota_manager.c, and cert_pin.c. The HTTP server is stubbed only for offline;
// the LAN product links http_server.c and omits the cloud routes itself
// (see ramka_http_surface.h). These HA / OTA / cert-pin symbols stay, because
// main.c and power_manager.c still call them.

#include <stdio.h>

#include "cert_pin.h"
#include "esp_err.h"
#include "ha_integration.h"
#include "http_server.h"
#include "ota_manager.h"
#include "sdkconfig.h"

bool ha_is_configured(void)
{
    return false;
}

esp_err_t ha_notify_online(bool *out_should_rotate, bool *out_install_update)
{
    if (out_should_rotate) {
        *out_should_rotate = true;
    }
    if (out_install_update) {
        *out_install_update = false;
    }
    return ESP_OK;
}

esp_err_t ha_notify_offline(void)
{
    return ESP_OK;
}

esp_err_t ha_notify_update(void)
{
    return ESP_OK;
}

void ota_trial_on_boot(void) {}

esp_err_t ota_manager_init(void)
{
    // Do not register the daily OTA periodic task: that callback starts HTTPS.
    return ESP_OK;
}

esp_err_t ota_check_for_update(bool *update_available, int timeout)
{
    (void) timeout;
    if (update_available) {
        *update_available = false;
    }
    return ESP_ERR_NOT_SUPPORTED;
}

esp_err_t ota_check_for_update_automatic(void)
{
    return ESP_ERR_NOT_SUPPORTED;
}

void ota_defer_to_wake(void) {}

esp_err_t ota_install_latest(void)
{
    return ESP_ERR_NOT_FOUND;
}

void ota_request_install(void) {}

bool ota_wake_start_pending_update(void)
{
    return false;
}

void ota_wait_for_install(int max_sec)
{
    (void) max_sec;
}

void ota_restart_if_installed(void) {}

bool ota_take_sleep_after_update(void)
{
    return false;
}

void ota_mark_healthy(void) {}

esp_err_t ota_start_update(void)
{
    return ESP_ERR_NOT_SUPPORTED;
}

void ota_get_status(ota_status_t *status)
{
    if (status == NULL) {
        return;
    }
    status->state = OTA_STATE_IDLE;
    status->current_version[0] = '\0';
    status->latest_version[0] = '\0';
    status->error_message[0] = '\0';
    status->progress_percent = 0;
    status->rolled_back_version[0] = '\0';
}

const char *ota_get_current_version(void)
{
#if CONFIG_RAMKA_LAN
    return "dev-lan";
#else
    return "dev-offline";
#endif
}

bool ota_should_check_daily(void)
{
    return false;
}

void ota_update_last_check_time(void) {}

esp_err_t cert_pin_fetch_and_store(const char *url, char *err_out, size_t err_out_len)
{
    (void) url;
    if (err_out != NULL && err_out_len > 0) {
        const char *msg = "Certificate pinning disabled in this product build";
        snprintf(err_out, err_out_len, "%s", msg);
    }
    return ESP_ERR_NOT_SUPPORTED;
}

void cert_pin_clear(void) {}

esp_err_t cert_pin_accept_any(void *conf)
{
    (void) conf;
    return ESP_OK;
}

#if CONFIG_RAMKA_OFFLINE
esp_err_t http_server_init(void)
{
    return ESP_ERR_NOT_SUPPORTED;
}

esp_err_t http_server_stop(void)
{
    return ESP_OK;
}

void http_server_set_ready(void) {}
#endif
