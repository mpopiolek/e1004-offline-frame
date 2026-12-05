// Offline build: network backoff never postpones a storage rotation.

#include <gtest/gtest.h>

#include <ctime>

#ifdef _WIN32
extern "C" struct tm *localtime_r(const time_t *t, struct tm *out)
{
    return localtime_s(out, t) == 0 ? out : nullptr;
}
#endif

extern "C" {
#include "cron.h"
#include "network_backoff.h"
#include "wake_policy.h"
}

TEST(WakePolicyOffline, FailureClearsInsteadOfArming)
{
    uint32_t failures = 4;
    time_t retry_after = 50;
    wake_policy_record_network(false, 1000, &failures, &retry_after);
    EXPECT_EQ(failures, 0u);
    EXPECT_EQ(retry_after, 0);
    EXPECT_EQ(network_backoff_delay_sec(8), 0);
}

TEST(WakePolicyOffline, SleepKeepsTheScheduledWait)
{
    const time_t now = 1700000000;
    time_t retry_after = now + 10000;
    cron_rule_t every5;
    ASSERT_TRUE(cron_parse("*/5 * *", &every5));
    EXPECT_EQ(wake_policy_sleep_seconds(now, 100, 5, &retry_after, &every5, 1), 100);
    EXPECT_EQ(retry_after, now + 10000);
}
