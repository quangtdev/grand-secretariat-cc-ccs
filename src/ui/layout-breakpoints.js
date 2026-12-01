// The one registry of layout breakpoints, in px. CSS media/container queries cannot read variables,
// so the stylesheets repeat these literals; test/layout-breakpoints-parity.test.js fails when a width
// in any @media / @container query under src/styles is not a value of its file's group here (court-*,
// standup-call-*, order-rail-*) with the same inclusiveness. The name says it: `...AtOrBelow` is an
// inclusive max (max-width / <=), `...Below` an exclusive max (width <), `...From` / `...MinWidth` an
// inclusive min. Values ending `MinHeight` are JS-only.
// JS that needs a breakpoint imports it from here, never a second constant.
export const BREAKPOINTS = Object.freeze({
  shell: Object.freeze({
    dockOverlayAtOrBelow: 1100, // window: the dock covers the stage instead of squeezing it
    railStripAtOrBelow: 820, // window: the rail becomes a top strip
    railCollapsedDefaultAtOrBelow: 900, // window, at load only: the rail starts hidden unless the user chose
    compactDockHeaderAtOrBelow: 480, // window: the dock header drops the Remove label
  }),
  standupCall: Object.freeze({
    filmMinWidth: 700, // main area: narrowest stage that still fits a shared-screen filmstrip
    filmMinHeight: 480, // main area: shortest stage that still fits one
    filmFullStripFrom: 1100, // main area: full-size film strip from here
    filmSideFrom: 1600, // main area: strip moves beside the screen from here
    gridCompactBelow: 900, // stage container: compact tiles
    headerSlimBelow: 640, // stage container: slim header
    gridListBelow: 480, // stage container: list mode
  }),
  orderRail: Object.freeze({
    stackedBelow: 704, // stage container (44rem): stations stack
    phoneBelow: 480, // stage container: phone sizing
  }),
});
