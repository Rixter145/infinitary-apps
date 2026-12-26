import type {
  PanelAsks,
  PanelCard,
  PanelCardHeight,
  PanelCards,
  PanelCardWidth,
  PanelChangeSetting,
  PanelIntegrations,
  PanelIntegrationUse,
  PanelKeys,
  PanelPoint,
  PanelRail,
  PanelReadName,
  PanelReads,
  PanelSettingChanges,
  PanelStore,
  PanelTasks,
  PanelTheme,
  PanelView,
  ServerStore,
  SqlAnswer,
  SqlParam,
  SqlViewName,
  StoreValue,
} from "./contracts";

/**
 * The kinds of file the app's own viewer shows, as a file's own first bytes
 * say: a PDF, a video (MP4, MOV, M4V, WebM), a picture (PNG, JPEG, WebP,
 * GIF) or a sound (MP3, M4A, WAV).
 */
export type PanelKeptFileKind = "pdf" | "video" | "picture" | "sound";

/** One file a panel's `server.ts` kept (`context.files.keep`), for its pages to show. */
export type PanelKeptFile = {
  /** What `props.files.show` takes: 32 hex, the same for the same bytes. */
  id: string;
  /** The name the viewer shows and Save to Downloads gives it. */
  name: string;
  /** Its size in bytes. */
  size: number;
  kind: PanelKeptFileKind;
};

/**
 * Keeping a file for the panel's pages to show (docs/personal-panels.md,
 * "Files a panel shows"). `keep` copies the file at an absolute path on
 * this computer into the panel's own kept files and answers what to show
 * it by. It rejects with words saying why for a link, a folder, a file in
 * a place closed to the files command, an empty file, a file over 1 GB, a PDF over 256 MB
 * or a kind the viewer does not show, judged by the file's own bytes,
 * never its name. A panel keeps at most 2 GB: a keep past that lets its
 * oldest files go first. Keeping the same bytes again names them anew and
 * makes them the newest. The copies go when the panel is removed.
 */
export type ServerFiles = {
  keep: (path: string, options?: { name?: string }) => Promise<PanelKeptFile>;
};

/**
 * Showing a kept file (`PanelProps.files`): `show` opens it in the app's own
 * viewer over the window, only while this page holds the window's focus
 * after the captain's own click or key in it, and answers whether it opened.
 * Call it from that click's or key's own handler: once the captain has
 * moved elsewhere it opens nothing and answers false, and so does an id
 * this panel's server does not keep. It rejects in a panel with no
 * `server.ts` and for a value that is not a kept file's id.
 */
export type PanelShownFiles = {
  show: (id: string) => Promise<boolean>;
};

/** What the host hands a panel component on every render. */
export type PanelProps = {
  /** The extension's id: its directory name in the personal workspace. */
  id: string;
  /** The extension's slice of the shared store, already bound to `id`. */
  store: PanelStore;
  /**
   * Runs one of the extension's `server.ts` actions in the core and returns
   * what it returned. Rejects with the action's error message.
   */
  invoke: <T = unknown>(action: string, input?: unknown) => Promise<T>;
  /** The app's own reads the manifest declared (`reads`), read-only. */
  reads: PanelReads;
  /** The integrations the manifest names (`integrations`), under each action's own rule. */
  integrations: PanelIntegrations;
  /** Showing a file its `server.ts` kept in the app's own viewer, on the captain's press. */
  files: PanelShownFiles;
  /** The shell's theme; the design tokens already follow it. */
  theme: PanelTheme;
  /** The cards this panel puts up on the main card stack (emitCard). */
  cards: PanelCards;
  /** Presses of its header buttons that ask the panel itself. */
  asks: PanelAsks;
  /** Pointing at the app's own tasks and cards; a panel that reads `tasks.board` may. */
  point: PanelPoint;
  /** What the captain has open, for a panel that reads `tasks.board`. */
  view: PanelView;
  /** The keys its own commands have now, by command id, for the controls that do the same. */
  keys: PanelKeys;
  /** Set only for a panel whose manifest asks for `moves`, and one from elsewhere the captain agreed to. */
  tasks?: PanelTasks;
  /** Set only for a panel whose manifest names `actions`, and one from elsewhere the captain agreed to. */
  settings?: PanelSettingChanges;
  /** Set only in the panel itself, never in a card view: the panel on its rail. */
  rail?: PanelRail;
  /**
   * Set only in a card view (`cards/<view>.tsx`): the card it draws. The
   * view gets every other prop its panel gets, so a card can put up cards
   * of its own.
   */
  card?: PanelCard;
};

/**
 * `panel.tsx` default-exports a React function component taking
 * `PanelProps`; nothing else is read from the module, and each card view
 * (`cards/<view>.tsx`) has the same shape. Typed structurally so the
 * contract needs no React types on disk.
 */
export type PanelComponent = (props: PanelProps) => unknown;

export type PanelModule = {
  default: PanelComponent;
};

// --- the server -----------------------------------------------------------------

export type ServerContext = {
  /** The extension's id. */
  id: string;
  /** The extension's slice of the shared store, bound to `id`. */
  db: ServerStore;
  /**
   * A line for the panel log, `logs/panels.log` in the app's data folder, where
   * what the code prints goes too; never a user surface.
   */
  log: (message: string) => void;
  /**
   * The same read-only query a panel runs, over the views `manifest.json`
   * `sql` names, answered once (no subscription).
   */
  sql: (sql: string, params?: SqlParam[]) => Promise<SqlAnswer>;
  /** The integrations `manifest.json` `integrations` names, the same verbs the drawing gets. */
  integrations: PanelIntegrations;
  /** Keeping a file for the panel's pages to show in the app's own viewer. */
  files: ServerFiles;
};

export type ServerAction = (input: unknown, context: ServerContext) => unknown;

/**
 * A task the host runs on its own timer. `everyMs` under the floor
 * (`MIN_BACKGROUND_INTERVAL_MS`, 60 s) is clamped up to it; a task still
 * running when its next tick arrives is skipped, never overlapped; a throw
 * is logged and the timer keeps going.
 */
export type BackgroundTask = {
  everyMs: number;
  /** Run once as soon as the module loads (default true). */
  runOnStart?: boolean;
  run: (context: ServerContext) => unknown;
};

/** `server.ts` exports these two records by name; anything else is ignored. */
export type ServerModule = {
  actions?: Record<string, ServerAction>;
  background?: Record<string, BackgroundTask>;
};

// --- the manifest -----------------------------------------------------------------

/**
 * When the panel is on the rail. `always` (the default when `manifest.json` says nothing) shows it
 * whenever it compiles; `store` shows it only while the named key of the extension's store slice is
 * non-empty (a value other than `null`, `""`, `[]` or `{}`), so an empty list docks nothing; `code`
 * lets its own code decide (`rail.show`): its page runs out of sight until it says to show.
 */
export type PersonalPresence =
  | { always: true }
  | { store: string; when: "nonEmpty" }
  | { code: true };

/**
 * A card the manifest names (`cards`), for a header button or a command to
 * put up: the view it draws, its title and width, and the data it starts
 * with. Its name is the card's id, so a second press brings the same card
 * forward rather than a copy.
 */
export type PanelCardDeclaration = {
  view: string;
  title: string;
  width?: PanelCardWidth;
  height?: PanelCardHeight;
  data?: StoreValue;
};

/**
 * The icons a header button may wear, drawn by the app: `open` (a card
 * opened large), `search`, `add`, `list`, `note`, `filter`, `clock`, `chart`.
 */
export type PanelHeaderIcon =
  | "open"
  | "search"
  | "add"
  | "list"
  | "note"
  | "filter"
  | "clock"
  | "chart";

/**
 * A button the app draws in the panel's header, collapsed or not, with
 * the key of the command that does the same. One that `emits` puts up that
 * named card itself, even while the panel is collapsed, with `data` in
 * place of the card's own; one that emits nothing is pushed into the panel
 * as an ask (`PanelAsks`).
 */
export type PanelHeaderButton = {
  /** kebab-case, unique among the panel's buttons. */
  id: string;
  icon: PanelHeaderIcon;
  /** What a person reads on rest, sentence case, at most 40 characters. */
  label: string;
  emits?: string;
  data?: StoreValue;
};

/**
 * A command in command search, listed under the panel's title: it puts up
 * one of the named cards (`emits`, with `data` in place of the card's own)
 * or presses one of the header buttons (`presses`) - exactly one of them.
 */
export type PanelCommandDeclaration = {
  /** kebab-case, unique among the panel's commands; how a key of your own is kept. */
  id: string;
  /** What it does, sentence case, at most 60 characters. */
  label: string;
  emits?: string;
  presses?: string;
  /**
   * Instead of `emits` or `presses`: a name of the panel's own, with no
   * button, that the command asks the panel by, heard as a header button's
   * press (`asks.subscribe`); it opens the panel first.
   */
  asks?: string;
  data?: StoreValue;
  /**
   * A key it suggests, as a Mac writes it: `⌘B`, `⇧⌘F`, `⌃⌥N`, `F7`. The
   * app gives it only where no other command already uses it, and Keyboard
   * settings can give the command another.
   */
  key?: string;
  /** Other words command search finds it by, beside its label and the panel's title. */
  words?: string[];
};

/**
 * `manifest.json`, every field optional: the ONE plugin manifest, whether
 * the panel is the captain's own (their personal workspace) or one they added
 * (npm, a git address, a folder). Where it came from is the host's to
 * stamp and never a field here. `reads`, `sql`, `moves`, `integrations`
 * and `storage` are its capabilities: what it is served, and - for one they
 * added - what they are asked to agree to. Undeclared is unserved.
 */
export type PersonalManifest = {
  /**
   * The version of the panel API this folder is written for. This app
   * serves 1, the default, and 2; a folder naming another mounts nothing.
   * A `server.ts` runs only under 2, where `context.db` answers
   * asynchronously from the panel's own process; a panel without one is
   * the same under either.
   */
  api?: 1 | 2;
  /**
   * Who a plugin is by, at most 40 characters: the name on the header of a
   * panel the captain added (their own always read "yours"). Required to add one.
   */
  name?: string;
  /** Semver (`1.2.0`). Required to add a plugin; an update is a new version. */
  version?: string;
  /** Host-rendered panel title, sentence case, at most 40 characters; defaults to the id. */
  title?: string;
  /** A preference the host honours in v1; defaults to the left rail, top. */
  placement?: { x: "left" | "right"; y: "top" | "bottom" };
  /** Lower sorts first within a rail stack; defaults to 100. */
  order?: number;
  /** `content` hugs what it shows; `fill` takes the rail height its siblings leave. */
  size?: "content" | "fill";
  /** Reads newest last: when the app gives the panel less room than its page asks, it shows the page's end. */
  newestLast?: boolean;
  presence?: PersonalPresence;
  /** Cards its header buttons and commands put up, by name; each names a `cards/<view>.tsx`. */
  cards?: Record<string, PanelCardDeclaration>;
  /** Buttons the app draws in its header, at most three. */
  header?: PanelHeaderButton[];
  /** Commands it adds to command search, at most sixteen. */
  commands?: PanelCommandDeclaration[];
  /**
   * The app's own reads this panel is served through `PanelProps.reads`
   * (`quota.snapshot`, `tasks.board`, `tasks.detail`, `feed.recent`,
   * `forge.changes`). Undeclared is unserved.
   */
  reads?: PanelReadName[];
  /**
   * It moves the captain's tasks (`PanelProps.tasks`), each move only on their
   * click or key in it. A panel from elsewhere asks them once, when they add it.
   */
  moves?: true;
  /**
   * The app settings it changes (`PanelProps.settings`), each only on their
   * click or key in it, as a move is. A panel from elsewhere
   * asks them once, when they add it, and its approval card names each one.
   */
  actions?: PanelChangeSetting[];
  /**
   * The views of the app's own record this extension may query, by their
   * exact versioned names (`v_usage_v1`), through `PanelProps.reads`
   * (`"sql"`) and `ServerContext.sql`. Undeclared is unreachable.
   */
  sql?: SqlViewName[];
  /**
   * The integrations it uses (Settings -> Integrations), each by the connection's name or id, with
   * the actions it calls, the events it hears and one line of why. A call or event it does not name
   * is refused. Each call follows that action's own rule in Settings, the same rule the first mate
   * and every crewmate follow. A panel brings no host, key or sign-in of its own: a service outside
   * your projects is reached only through an integration.
   */
  integrations?: PanelIntegrationUse[];
  /**
   * How much of its own store it may keep, in bytes of JSON, at most
   * 1,048,576 (the default and the cap).
   */
  storage?: { kv: { maxBytes: number } };
  /** The task that built this extension; while it is active the panel's header shows a running dot. */
  origin?: { taskId?: string };
};
