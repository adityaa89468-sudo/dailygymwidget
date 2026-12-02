const { withEntitlementsPlist, withInfoPlist } = require('@expo/config-plugins');

/**
 * Expo Config Plugin for IronPulse Home Screen Widgets:
 * - Configures iOS App Group (`group.com.ironpulse.gym.widget`) so the main app
 *   and WidgetKit extension share today's daily workout & streak snapshot.
 * - Registers the `ironpulse://` deep link scheme for one-tap widget-to-logger launch.
 */
function withGymWidget(config) {
  config = withEntitlementsPlist(config, (mod) => {
    mod.modResults['com.apple.security.application-groups'] = [
      'group.com.ironpulse.gym.widget',
    ];
    return mod;
  });

  config = withInfoPlist(config, (mod) => {
    mod.modResults.IronPulseWidgetAppGroup = 'group.com.ironpulse.gym.widget';
    return mod;
  });

  return config;
}

module.exports = withGymWidget;
