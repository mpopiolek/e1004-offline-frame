#pragma once

// MSVC has no <arpa/inet.h>. Only the IPv4 parse used by the esp_netif stub.
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

#define AF_INET 2

struct in_addr {
    uint32_t s_addr;
};

static int inet_pton(int af, const char *src, void *dst)
{
    unsigned b0, b1, b2, b3;
    char tail;
    (void) af;
    if (src == NULL || dst == NULL) {
        return 0;
    }
    if (sscanf(src, "%u.%u.%u.%u%c", &b0, &b1, &b2, &b3, &tail) != 4) {
        return 0;
    }
    if (b0 > 255 || b1 > 255 || b2 > 255 || b3 > 255) {
        return 0;
    }
    ((struct in_addr *) dst)->s_addr = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
    return 1;
}
