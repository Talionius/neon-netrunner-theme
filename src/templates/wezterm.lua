-- Neon Netrunner for WezTerm.
-- Load it from ~/.wezterm.lua with:
--   NETRUNNER_DIR = "<this folder>"
--   return dofile(NETRUNNER_DIR .. "/wezterm.lua")
-- Pick a variant with the NETRUNNER_VARIANT env var (any key in neon_netrunner.lua's _order),
-- or press Ctrl+Alt+T to cycle through them.
local wezterm = require("wezterm")
local here = NETRUNNER_DIR or wezterm.config_dir
local themes = dofile(here .. "/neon_netrunner.lua")

-- Cycle order and default variant are generated from the palette into neon_netrunner.lua.
local order = themes._order
local default_variant = os.getenv("NETRUNNER_VARIANT") or themes._default
if not (type(themes[default_variant]) == "table" and themes[default_variant].colors) then
  default_variant = themes._default
end

-- The variant each window is showing, keyed by window id. It is stored explicitly because variants
-- can share colors (Dim reuses Red's backgrounds), so it can't be inferred from the config.
local function variant_for(window_id)
  local by_window = wezterm.GLOBAL.netrunner_variant or {}
  local v = by_window[tostring(window_id)]
  if type(themes[v]) == "table" and themes[v].colors then return v end
  return default_variant
end

local function set_variant(window_id, v)
  local by_window = wezterm.GLOBAL.netrunner_variant or {}
  by_window[tostring(window_id)] = v
  wezterm.GLOBAL.netrunner_variant = by_window
end

local function frame_for(t)
  local a = t.accents
  return {
    active_titlebar_bg = a.bgDeep,
    inactive_titlebar_bg = a.bgDeep,
    active_titlebar_fg = a.primary,
    inactive_titlebar_fg = a.dim,
    button_bg = a.bgDeep,
    button_fg = a.primary,
    button_hover_bg = a.bar,
    button_hover_fg = a.barText,
    border_left_width = "1px",
    border_right_width = "1px",
    border_bottom_height = "1px",
    border_top_height = "1px",
    border_left_color = a.primary,
    border_right_color = a.primary,
    border_bottom_color = a.primary,
    border_top_color = a.primary,
  }
end

local function background_for(t)
  local layers = { { source = { Color = t.accents.bgDeep }, width = "100%", height = "100%" } }
  local scanlines = wezterm.home_dir .. "/.wezterm/cyberbrain-scanlines.png"
  local f = io.open(scanlines, "rb")
  if f then
    f:close()
    table.insert(layers, { source = { File = scanlines }, repeat_x = "Repeat", repeat_y = "Repeat", opacity = 0.08 })
  end
  return layers
end

local config = wezterm.config_builder()
local theme = themes[default_variant]

config.font = wezterm.font_with_fallback({ "JetBrainsMono Nerd Font", "Cascadia Mono" })
config.font_size = 12.0
config.line_height = 1.05
config.harfbuzz_features = { "calt=0", "clig=0", "liga=0" }

config.window_background_opacity = 0.9
config.window_decorations = "INTEGRATED_BUTTONS|RESIZE"
config.integrated_title_buttons = { "Hide", "Maximize", "Close" }
config.integrated_title_button_alignment = "Right"

-- Windows-only settings: PowerShell 7 as the shell, the Acrylic backdrop and Windows-style title
-- buttons. Other platforms keep WezTerm's defaults (your login shell, native buttons).
if wezterm.target_triple:find("windows") then
  config.default_prog = { "pwsh.exe", "-NoLogo" }
  config.win32_system_backdrop = "Acrylic"
  config.integrated_title_button_style = "Windows"
end
config.integrated_title_button_color = theme.accents.primary

config.default_cursor_style = "SteadyBlock"
config.scrollback_lines = 10000
config.hide_mouse_cursor_when_typing = true
config.status_update_interval = 1000

config.initial_cols = 108
config.initial_rows = 34
config.window_padding = { left = 16, right = 16, top = 12, bottom = 12 }

config.use_fancy_tab_bar = false
config.hide_tab_bar_if_only_one_tab = false
config.tab_max_width = 28

config.colors = theme.colors
config.window_frame = frame_for(theme)
config.background = background_for(theme)

config.keys = {
  {
    key = "t",
    mods = "CTRL|ALT",
    action = wezterm.action_callback(function(window)
      local current = variant_for(window:window_id())
      local next_variant = order[1]
      for i, v in ipairs(order) do
        if v == current then next_variant = order[i % #order + 1] end
      end
      local t = themes[next_variant]
      set_variant(window:window_id(), next_variant)
      window:set_config_overrides({
        colors = t.colors,
        window_frame = frame_for(t),
        background = background_for(t),
        integrated_title_button_color = t.accents.primary,
      })
      window:toast_notification("Neon Netrunner", t.name, nil, 1500)
    end),
  },
}

wezterm.on("format-tab-title", function(tab, tabs, panes, cfg, hover, max_width)
  local a = themes[variant_for(tab.window_id)].accents
  local title = tab.active_pane.title:gsub("^.*[\\/]", "")
  local max_title = math.max(6, max_width - 9)
  -- Measure and cut by display columns, not bytes, so multi-byte titles (accents, CJK, ✳) never get split.
  if wezterm.column_width(title) > max_title then title = wezterm.truncate_right(title, max_title - 1) .. "~" end

  local bg, fg = a.bgAlt, a.dim
  if tab.is_active then
    bg, fg = a.bar, a.barText
  elseif hover then
    bg, fg = a.bgHi, a.primary
  end
  return {
    { Background = { Color = bg } },
    { Foreground = { Color = fg } },
    { Attribute = { Intensity = tab.is_active and "Bold" or "Normal" } },
    { Text = string.format(" //%02d %s ", tab.tab_index + 1, title) },
  }
end)

wezterm.on("update-status", function(window)
  local a = themes[variant_for(window:window_id())].accents
  window:set_right_status(wezterm.format({
    { Foreground = { Color = a.dim } },
    { Text = " NET::" },
    { Foreground = { Color = a.primary } },
    { Text = "JACKED-IN " },
    { Background = { Color = a.bar } },
    { Foreground = { Color = a.barText } },
    { Text = " " .. wezterm.strftime("%H:%M:%S") .. " " },
  }))
end)

return config
