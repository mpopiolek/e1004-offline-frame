#ifndef RAMKA_HTTP_SURFACE_H
#define RAMKA_HTTP_SURFACE_H

#include <stdbool.h>

#include "sdkconfig.h"

// Inbound HTTP surface for the three firmware products.
//
// Local routes (upload, gallery, local config, rotate) exist in every build
// that links http_server.c: the LAN product and the full upstream fork.
// Offline does not link the server.
//
// Cloud routes and config fields (URL fetch, certificate pin, Home Assistant,
// HTTPS OTA) exist only in the full upstream fork. The LAN product matches
// offline on that surface: those routes are not registered, and GET /api/config
// does not emit the cloud fields.

#if !CONFIG_RAMKA_OFFLINE && !CONFIG_RAMKA_LAN
#define RAMKA_HTTP_CLOUD_ROUTES 1
#else
#define RAMKA_HTTP_CLOUD_ROUTES 0
#endif

#if CONFIG_RAMKA_OFFLINE
#define RAMKA_HTTP_LOCAL_ROUTES 0
#else
#define RAMKA_HTTP_LOCAL_ROUTES 1
#endif

static inline bool ramka_http_cloud_routes_enabled(void)
{
#if RAMKA_HTTP_CLOUD_ROUTES
    return true;
#else
    return false;
#endif
}

static inline bool ramka_http_local_routes_enabled(void)
{
#if RAMKA_HTTP_LOCAL_ROUTES
    return true;
#else
    return false;
#endif
}

#endif
