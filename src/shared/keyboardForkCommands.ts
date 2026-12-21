import * as m from "./i18n/messages.generated.ts";
import { type KeyboardCommand, searchWords } from "./keyboardCommands.ts";

/*
 * The fork's own commands, kept out of keyboardCommands.ts so that file stays
 * under the size warning line. They are spread into KEYBOARD_COMMANDS where
 * command search lists them; the getters read `searchWords` only when asked,
 * so the import cycle is never run while the modules load.
 */
export const RAIL_COMMANDS = {
  "rails.resize-left": {
    get label() {
      return m.commandRailsResizeLeft();
    },
    scope: "window",
    runs: "shell",
    repeat: false,
    risk: "navigate",
    keys: [],
    get searchWords() {
      return searchWords(m.commandRailsResizeWords());
    },
  },
  "rails.resize-right": {
    get label() {
      return m.commandRailsResizeRight();
    },
    scope: "window",
    runs: "shell",
    repeat: false,
    risk: "navigate",
    keys: [],
    get searchWords() {
      return searchWords(m.commandRailsResizeWords());
    },
  },
} as const satisfies Record<string, KeyboardCommand>;

export const CREW_PROCESSOR_COMMANDS = {
  // A Windows computer's processor limit for crew work, on its row in Devices.
  "devices.crew-cap": {
    get label() {
      return m.commandDevicesCrewCap();
    },
    scope: "window",
    runs: "shell",
    repeat: false,
    risk: "navigate",
    keys: [],
    get searchWords() {
      return searchWords(m.commandDevicesCrewCapWords());
    },
    section: "devices",
  },
} as const satisfies Record<string, KeyboardCommand>;
