set(SOURCES_CORE
    "album_manager.c"
    "color_palette.c"
    "config_apply.c"
    "config_manager.c"
    "crash_log.c"
    "crash_record.c"
    "debug_log.c"
    "display_flow.c"
    "display_type.c"
    "display_manager.c"
    "dns_server.c"
    "hostname.c"
    "image_pick.c"
    "image_processor.c"
    "image_routes.c"
    "jpeg_header.c"
    "main.c"
    "mdns_service.c"
    "ota_policy.c"
    "panel_hint.c"
    "panel_hint_format.c"
    "panel_store.c"
    "periodic_tasks.c"
    "png_decoder.c"
    "power_manager.c"
    "processing_settings.c"
    "ramka_wake_network.c"
    "rtc_clock.c"
    "splash_screen.c"
    "storage.c"
    "cron.c"
    "utils.c"
    "http_auth.c"
    "http_upload.c"
    "request_guard.c"
    "album_name.c"
    "remote_config.c"
    "tls_error.c"
    "url_util.c"
    "version.c"
    "wake_policy.c"
    "network_backoff.c"
    "wifi_qr.c"
    "wifi_manager.c"
    "wifi_provisioning.c"
    "wifi_retry_policy.c"
)

set(SOURCES_NETWORK
    "cert_pin.c"
    "ha_integration.c"
    "http_server.c"
    "ota_manager.c"
)

set(SOURCES_LAN
    "http_server.c"
)

set(SOURCES ${SOURCES_CORE})

if(CONFIG_RAMKA_OFFLINE)
    list(APPEND SOURCES "ramka_offline_stubs.c")
elseif(CONFIG_RAMKA_LAN)
    list(APPEND SOURCES ${SOURCES_LAN})
    list(APPEND SOURCES "ramka_offline_stubs.c")
else()
    list(APPEND SOURCES ${SOURCES_NETWORK})
endif()

set(INCLUDE_DIRS ".")

set(PRIV_REQUIRES
    app_update
    board_hal
    espressif__qrcode
    epaper
    epaper_src
    esp_app_format
    esp_driver_gpio
    esp_event
    esp_http_server
    esp-tls
    esp_netif
    esp_timer
    esp_wifi
    espressif__cjson
    espressif__esp_jpeg
    espressif__libpng
    espressif__zlib
    espressif__mdns
    fatfs
    mbedtls
    memfs
    nvs_flash
    sdcard
    espcoredump
)

if(NOT CONFIG_RAMKA_OFFLINE)
    list(APPEND PRIV_REQUIRES esp_http_client)
    if(NOT CONFIG_RAMKA_LAN)
        list(APPEND PRIV_REQUIRES esp_https_ota)
    endif()
endif()

set(WEBAPP_EMBED_CORE
    "webapp/index.html.gz"
    "webapp/icon.svg.gz"
    "webapp/assets/index.css.gz"
    "webapp/assets/index.js.gz"
)

# Gallery / upload chunks shared by the LAN product and the upstream dev UI.
# Offline embeds WEBAPP_EMBED_CORE only. The LAN vite build fills these same
# names with a smaller index.js (local panels, no landing page, no OTA).
set(WEBAPP_EMBED_GALLERY
    "webapp/assets/index2.js.gz"
    "webapp/assets/exif-reader.js.gz"
    "webapp/assets/browser.js.gz"
    "webapp/assets/__vite-browser-external.js.gz"
    "resources/measurement_sample.jpg"
)

set(WEBAPP_EMBED ${WEBAPP_EMBED_CORE})

if(CONFIG_RAMKA_LAN)
    list(APPEND WEBAPP_EMBED ${WEBAPP_EMBED_GALLERY})
elseif(NOT CONFIG_RAMKA_OFFLINE)
    list(APPEND WEBAPP_EMBED ${WEBAPP_EMBED_GALLERY})
endif()

idf_component_register(
    SRCS ${SOURCES}
    INCLUDE_DIRS "."
    REQUIRES ""
    PRIV_REQUIRES ${PRIV_REQUIRES}
    EMBED_FILES ${WEBAPP_EMBED}
)

# Embed splash screen EPDGZ files (generated at build time by generate_splash.py)
target_add_binary_data(${COMPONENT_LIB} "splash_data/splash.epdgz" BINARY)
target_add_binary_data(${COMPONENT_LIB} "splash_data/setup_complete.epdgz" BINARY)
target_add_binary_data(${COMPONENT_LIB} "splash_data/wifi_rejected.epdgz" BINARY)