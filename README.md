![A glass drop merging with a calendar and a music player, over a dusk sky](media/anyglass.jpg)

# Anyglass components

71 liquid glass components for React and Tailwind CSS.

They run on Anyglass, a WebGL2 engine that bends and blurs what is behind each surface, in Chrome, Edge and Safari, iPhone included. The engine, `@anyglass/react`, is a paid package. It is not in this repository, and almost every component needs it. A license is paid once: $99 for one developer and their own projects, commercial ones included, or $299 for up to 10 developers and client work.

![A mouse drags the numbers of the code, and the glass next to it follows: its edge bends more, it frosts, then the square becomes a circle](media/live.webp)

Recorded in a browser, not a video effect. Each number in the code drives the glass next to it, and the same component runs on your own site.

[Website](https://anyglass.dev) · [Live components](https://anyglass.dev/components) · [Playground](https://anyglass.dev/playground) · [Pricing](https://anyglass.dev/#pricing) · [Changelog](https://anyglass.dev/docs/changelog)

## Usage

With [the engine installed](https://anyglass.dev/docs/installation), add a component:

```bash
npx shadcn@latest add Tristan-stack/anyglass-components/button
```

The file lands in `components/anyglass/` and is yours to change. The [examples](examples) show many of them in use. The images and videos they load are not included.

## Does it work in Safari and on iPhone?

Yes. The engine draws with WebGL2, so the edge bends in Safari too. Firefox is not fully supported yet. See [browser support](https://anyglass.dev/browser-support), [why liquid glass breaks in Safari](https://anyglass.dev/guides/liquid-glass-safari) and [how the React libraries compare](https://anyglass.dev/compare).

## Components

**Actions**

[Button](https://anyglass.dev/components/button) · [Icon Button](https://anyglass.dev/components/icon-button) · [Slide to Confirm](https://anyglass.dev/components/slide-to-confirm) · [Drop Menu](https://anyglass.dev/components/drop-menu)

**Forms**

[Text Field](https://anyglass.dev/components/text-field) · [Amount Field](https://anyglass.dev/components/amount-field) · [Code Field](https://anyglass.dev/components/code-field) · [Switch](https://anyglass.dev/components/switch) · [Slider](https://anyglass.dev/components/slider) · [Segmented Control](https://anyglass.dev/components/segmented-control) · [Choice Group](https://anyglass.dev/components/choice-group) · [Check Button](https://anyglass.dev/components/check-button) · [Prompt Input](https://anyglass.dev/components/prompt-input) · [Sign In Card](https://anyglass.dev/components/sign-in-card) · [Dial](https://anyglass.dev/components/dial) · [Wheel Picker](https://anyglass.dev/components/wheel-picker) · [Color Drop](https://anyglass.dev/components/color-drop) · [Appearance Picker](https://anyglass.dev/components/appearance-picker) · [File Drop](https://anyglass.dev/components/file-drop) · [Range Filter](https://anyglass.dev/components/range-filter) · [Number Field](https://anyglass.dev/components/number-field) · [Select](https://anyglass.dev/components/select) · [Date Range](https://anyglass.dev/components/date-range)

**Navigation**

[Navbar](https://anyglass.dev/components/nav-bar) · [Tab Bar](https://anyglass.dev/components/tab-bar) · [Sidebar](https://anyglass.dev/components/sidebar) · [Tabs](https://anyglass.dev/components/tabs) · [Floating Toolbar](https://anyglass.dev/components/floating-toolbar) · [Stepper](https://anyglass.dev/components/stepper)

**Overlays**

[Dialog](https://anyglass.dev/components/dialog) · [Drawer](https://anyglass.dev/components/drawer) · [Sheet](https://anyglass.dev/components/sheet) · [Dropdown Menu](https://anyglass.dev/components/dropdown-menu) · [Popover](https://anyglass.dev/components/popover) · [Tooltip](https://anyglass.dev/components/tooltip) · [Toast](https://anyglass.dev/components/toast) · [Command Palette](https://anyglass.dev/components/command-palette) · [Notification Stack](https://anyglass.dev/components/notification-stack) · [Edge Tab](https://anyglass.dev/components/edge-tab)

**Display**

[Card](https://anyglass.dev/components/card) · [Card Light](https://anyglass.dev/components/card-light) · [Chip](https://anyglass.dev/components/chip) · [Avatar](https://anyglass.dev/components/avatar) · [Stat](https://anyglass.dev/components/stat) · [Dot Progress](https://anyglass.dev/components/dot-progress) · [Accordion](https://anyglass.dev/components/accordion) · [Announcement](https://anyglass.dev/components/announcement) · [Testimonial Card](https://anyglass.dev/components/testimonial-card) · [Privacy Glass](https://anyglass.dev/components/privacy-glass) · [Compare](https://anyglass.dev/components/compare) · [Line Chart](https://anyglass.dev/components/line-chart) · [World Clock](https://anyglass.dev/components/world-clock) · [Activity Sky](https://anyglass.dev/components/activity-sky) · [Chat Bubbles](https://anyglass.dev/components/chat-bubbles) · [Carousel](https://anyglass.dev/components/carousel)

**Widgets**

[Calendar Card](https://anyglass.dev/components/calendar-card) · [Planner Card](https://anyglass.dev/components/planner-card) · [Player Card](https://anyglass.dev/components/player-card) · [Profile Card](https://anyglass.dev/components/profile-card) · [Weather Card](https://anyglass.dev/components/weather-card) · [Countdown Card](https://anyglass.dev/components/countdown-card) · [Ticker Card](https://anyglass.dev/components/ticker-card) · [Now Playing](https://anyglass.dev/components/now-playing) · [Voice Orb](https://anyglass.dev/components/voice-orb) · [Drop Timer](https://anyglass.dev/components/drop-timer) · [Video Player](https://anyglass.dev/components/video-player)

**Blocks**

[Pricing Plans](https://anyglass.dev/components/pricing-plans) · [Email Capture](https://anyglass.dev/components/email-capture) · [Logo Row](https://anyglass.dev/components/logo-row) · [Feature Grid](https://anyglass.dev/components/feature-grid) · [Consent](https://anyglass.dev/components/consent)

## License

Public to read, not open source. Using the components requires an Anyglass license: see [LICENSE.md](LICENSE.md).

## Issues

Found a bug? Open an issue with the browser, the device and a short example. Pull requests are not accepted: the components are developed in another repository.
