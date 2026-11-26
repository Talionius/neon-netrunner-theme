-- Neon Netrunner color schemes for an existing WezTerm config.
-- Point color_scheme_dirs at this folder, then pick a scheme by name.
local wezterm = require("wezterm")
local config = wezterm.config_builder()

config.color_scheme_dirs = { "/path/to/neon-netrunner-theme/dist/wezterm" }
config.color_scheme = "Neon Netrunner: Red"
-- Other schemes: "Neon Netrunner: Yellow", "Neon Netrunner: Ice Blue", "Neon Netrunner: Dim"

return config
