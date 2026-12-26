var PhoneSettingsWords = (function(exports) {
  "use strict";
  const SOURCE_LANGUAGE = "en";
  const PSEUDO_LANGUAGES = ["en-XA", "ar-XB"];
  function isPseudoLanguage(tag) {
    return PSEUDO_LANGUAGES.includes(tag);
  }
  function languageFormatTag(tag) {
    if (tag === SOURCE_LANGUAGE) return "en-US";
    if (isPseudoLanguage(tag)) return tag.slice(0, 2);
    return tag;
  }
  let language$1 = SOURCE_LANGUAGE;
  function currentLanguage() {
    return language$1;
  }
  const listeners = /* @__PURE__ */ new Set();
  function setCurrentLanguage(tag) {
    if (tag === language$1) return;
    language$1 = tag;
    for (const listener of listeners) listener(tag);
  }
  function languageLocale() {
    return languageFormatTag(language$1);
  }
  let computerLocale;
  function regionalLocale(tag = language$1) {
    return tag === SOURCE_LANGUAGE ? computerLocale : languageFormatTag(tag);
  }
  function isHigh(code) {
    return code >= 55296 && code <= 56319;
  }
  function isLow(code) {
    return code >= 56320 && code <= 57343;
  }
  function cutText(text, max) {
    if (text.length <= max) return text;
    const end = Math.max(0, max);
    if (end > 0 && isHigh(text.charCodeAt(end - 1)) && isLow(text.charCodeAt(end))) {
      return text.slice(0, end - 1);
    }
    return text.slice(0, end);
  }
  function getEnumValues(entries) {
    const numericValues = Object.values(entries).filter((v) => typeof v === "number");
    const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
    return values;
  }
  function joinValues(array2, separator = "|") {
    return array2.map((val) => stringifyPrimitive(val)).join(separator);
  }
  function jsonStringifyReplacer(_, value) {
    if (typeof value === "bigint")
      return value.toString();
    return value;
  }
  class Cached {
    constructor(getter) {
      this._getter = getter;
      this._value = void 0;
    }
    get value() {
      const getter = this._getter;
      if (getter !== void 0) {
        this._value = getter();
        this._getter = void 0;
      }
      return this._value;
    }
  }
  function cached(getter) {
    return new Cached(getter);
  }
  function nullish(input) {
    return input === null || input === void 0;
  }
  function cleanRegex(source) {
    const start = source.startsWith("^") ? 1 : 0;
    const end = source.endsWith("$") ? source.length - 1 : source.length;
    return source.slice(start, end);
  }
  function floatSafeRemainder(val, step) {
    const ratio = val / step;
    const roundedRatio = Math.round(ratio);
    const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
    if (Math.abs(ratio - roundedRatio) < tolerance)
      return 0;
    return ratio - roundedRatio;
  }
  const EVALUATING = /* @__PURE__ */ Symbol("evaluating");
  function defineLazy(object2, key, getter) {
    let value = void 0;
    Object.defineProperty(object2, key, {
      get() {
        if (value === EVALUATING) {
          return void 0;
        }
        if (value === void 0) {
          value = EVALUATING;
          value = getter();
        }
        return value;
      },
      set(v) {
        Object.defineProperty(object2, key, {
          value: v
          // configurable: true,
        });
      },
      configurable: true
    });
  }
  function assignProp(target, prop, value) {
    Object.defineProperty(target, prop, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  }
  function rawShape(def) {
    const desc = Object.getOwnPropertyDescriptor(def, "shape");
    return desc?.get ? desc.get.raw : desc?.value;
  }
  function sourceShape(schema) {
    return rawShape(schema._zod.def) ?? schema._zod.def.shape;
  }
  function deferProp(target, key, getter) {
    Object.defineProperty(target, key, {
      get() {
        const value = getter();
        assignProp(this, key, value);
        return value;
      },
      enumerable: true,
      configurable: true
    });
  }
  function putProp(target, key, value) {
    if (key in target)
      assignProp(target, key, value);
    else
      target[key] = value;
  }
  function mirrorShape(target, source, keys, wrap) {
    const raw = sourceShape(source);
    for (const key of keys) {
      const desc = Object.getOwnPropertyDescriptor(raw, key);
      if (!desc.enumerable)
        continue;
      if (desc.get) {
        deferProp(target, key, () => {
          const value = source._zod.def.shape[key];
          return wrap ? wrap(value, key) : value;
        });
      } else
        putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
    }
  }
  function mirrorProps(target, source) {
    for (const key of Reflect.ownKeys(source)) {
      const desc = Object.getOwnPropertyDescriptor(source, key);
      if (!desc.enumerable)
        continue;
      if (desc.get)
        deferProp(target, key, () => source[key]);
      else
        putProp(target, key, desc.value);
    }
  }
  function mergeDefs(...defs) {
    const mergedDescriptors = {};
    for (const def of defs) {
      const descriptors = Object.getOwnPropertyDescriptors(def);
      Object.assign(mergedDescriptors, descriptors);
    }
    return Object.defineProperties({}, mergedDescriptors);
  }
  function esc(str) {
    return JSON.stringify(str);
  }
  function slugify(input) {
    return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
  }
  const captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {
  };
  function isObject(data) {
    return typeof data === "object" && data !== null && !Array.isArray(data);
  }
  const allowsEval = /* @__PURE__ */ cached(() => {
    if (globalConfig.jitless) {
      return false;
    }
    if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
      return false;
    }
    try {
      const F = Function;
      new F("");
      return true;
    } catch (_) {
      return false;
    }
  });
  function isPlainObject(o) {
    if (isObject(o) === false)
      return false;
    const ctor = o.constructor;
    if (ctor === void 0)
      return true;
    if (typeof ctor !== "function")
      return true;
    const prot = ctor.prototype;
    if (isObject(prot) === false)
      return false;
    if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
      return false;
    }
    return true;
  }
  function shallowClone(o) {
    if (isPlainObject(o))
      return { ...o };
    if (Array.isArray(o))
      return [...o];
    if (o instanceof Map)
      return new Map(o);
    if (o instanceof Set)
      return new Set(o);
    return o;
  }
  const propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function clone(inst, def, params) {
    const cl = new inst._zod.constr(def ?? inst._zod.def);
    if (!def || params?.parent)
      cl._zod.parent = inst;
    return cl;
  }
  function normalizeParams(_params) {
    const params = _params;
    if (!params)
      return {};
    if (typeof params === "string")
      return { error: () => params };
    if (params?.message !== void 0) {
      if (params?.error !== void 0)
        throw new Error("Cannot specify both `message` and `error` params");
      params.error = params.message;
    }
    delete params.message;
    if (typeof params.error === "string")
      return { ...params, error: () => params.error };
    return params;
  }
  function stringifyPrimitive(value) {
    if (typeof value === "bigint")
      return value.toString() + "n";
    if (typeof value === "string")
      return `"${value}"`;
    return `${value}`;
  }
  function optionalKeys(shape) {
    return Object.keys(shape).filter((k) => {
      return shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional";
    });
  }
  const NUMBER_FORMAT_RANGES = /* @__PURE__ */ (() => ({
    safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
    int32: [-2147483648, 2147483647],
    uint32: [0, 4294967295],
    float32: [-34028234663852886e22, 34028234663852886e22],
    float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
  }))();
  const BIGINT_FORMAT_RANGES = {
    int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
    uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
  };
  function pick(schema, mask) {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(".pick() cannot be used on object schemas containing refinements");
    }
    const newShape = {};
    mirrorShape(newShape, schema, maskedKeys(schema, mask));
    return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
  }
  function maskedKeys(schema, mask) {
    const raw = sourceShape(schema);
    const keys = [];
    for (const key of Reflect.ownKeys(mask)) {
      if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) {
        throw new Error(`Unrecognized key: "${String(key)}"`);
      }
      if (mask[key])
        keys.push(key);
    }
    return keys;
  }
  function omit(schema, mask) {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(".omit() cannot be used on object schemas containing refinements");
    }
    const omitted = new Set(maskedKeys(schema, mask));
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
    return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
  }
  function extend(schema, shape) {
    if (!isPlainObject(shape)) {
      throw new Error("Invalid input to extend: expected a plain object");
    }
    const checks = schema._zod.def.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      const existingShape = sourceShape(schema);
      for (const key of Reflect.ownKeys(shape)) {
        if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) {
          throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
        }
      }
    }
    return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
  }
  function extended(schema, shape) {
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
    mirrorProps(newShape, shape);
    return newShape;
  }
  function safeExtend(schema, shape) {
    if (!isPlainObject(shape)) {
      throw new Error("Invalid input to safeExtend: expected a plain object");
    }
    return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
  }
  function merge(a, b) {
    if (!b?._zod?.def) {
      throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
    }
    if (a._zod.def.checks?.length) {
      throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
    }
    const newShape = {};
    mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
    mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
    const def = mergeDefs(a._zod.def, {
      shape: newShape,
      get catchall() {
        return b._zod.def.catchall;
      },
      checks: b._zod.def.checks ?? []
    });
    return clone(a, def);
  }
  function partial(Class, schema, mask, name = "partial") {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
    }
    const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({ type: "optional", innerType: value })));
    return clone(schema, mergeDefs(schema._zod.def, { shape: newShape, checks: [] }));
  }
  function required(Class, schema, mask) {
    const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => (
      // overwrite with non-optional
      selected && !selected.has(key) ? value : new Class({ type: "nonoptional", innerType: value })
    ));
    return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
  }
  function aborted(x, startIndex = 0) {
    if (x.aborted === true)
      return true;
    for (let i = startIndex; i < x.issues.length; i++) {
      if (x.issues[i]?.continue !== true) {
        return true;
      }
    }
    return false;
  }
  function explicitlyAborted(x, startIndex = 0) {
    if (x.aborted === true)
      return true;
    for (let i = startIndex; i < x.issues.length; i++) {
      if (x.issues[i]?.continue === false) {
        return true;
      }
    }
    return false;
  }
  function prefixIssues(path, issues) {
    return issues.map((iss) => {
      var _a2;
      (_a2 = iss).path ?? (_a2.path = []);
      iss.path.unshift(path);
      return iss;
    });
  }
  function unwrapMessage(message) {
    return typeof message === "string" ? message : message?.message;
  }
  function sizeCaps(defChecks) {
    const caps = [];
    for (const ch of defChecks ?? []) {
      const d = ch._zod.def;
      if (!/_(length|size)$|_equals$/.test(d.check))
        break;
      const max = d.maximum ?? d.length ?? d.size;
      if (max >= 0)
        caps.push([max, ch]);
    }
    return caps;
  }
  function attachSchema(issues, start, inst) {
    var _a2;
    for (let i = start; i < issues.length; i++) {
      (_a2 = issues[i]).schema ?? (_a2.schema = inst);
    }
  }
  function finalizeIssue(iss, ctx, config2) {
    var _a2;
    const traits = iss.inst?._zod?.traits;
    if (traits?.has("$ZodType")) {
      if (traits.has("$ZodCheck"))
        (_a2 = iss).schema ?? (_a2.schema = iss.inst);
      else
        iss.schema = iss.inst;
    }
    const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0;
    const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input";
    const full = {};
    for (const k of Object.keys(iss)) {
      if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__")
        continue;
      full[k] = iss[k];
    }
    full.path ?? (full.path = []);
    full.message = message;
    if (ctx?.reportInput) {
      full.input = iss.input;
    }
    return full;
  }
  const highSurrogate = /[\uD800-\uDBFF]/;
  function codePointLength(str) {
    const units = str.length;
    if (!highSurrogate.test(str))
      return units;
    let count = units;
    for (let i = 0; i < units - 1; i++) {
      if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
        count--;
        i++;
      }
    }
    return count;
  }
  function getLengthableOrigin(input) {
    if (Array.isArray(input))
      return "array";
    if (typeof input === "string")
      return "string";
    return "unknown";
  }
  function parsedType(data) {
    const t = typeof data;
    switch (t) {
      case "number": {
        return Number.isNaN(data) ? "nan" : "number";
      }
      case "object": {
        if (data === null) {
          return "null";
        }
        if (Array.isArray(data)) {
          return "array";
        }
        const obj = data;
        if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) {
          return obj.constructor.name;
        }
      }
    }
    return t;
  }
  function issue(...args) {
    const [iss, input, inst] = args;
    if (typeof iss === "string") {
      return {
        message: iss,
        code: "custom",
        input,
        inst
      };
    }
    return { ...iss };
  }
  function members(proto, table) {
    for (const key in table) {
      const desc = Object.getOwnPropertyDescriptor(table, key);
      if (desc.get)
        Object.defineProperty(proto, key, { ...desc, enumerable: false });
      else
        defineBound(proto, key, desc.value);
    }
  }
  function own(inst, key, value, enumerable = true) {
    Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value });
    return value;
  }
  function hide(inst, key, value) {
    return own(inst, key, value, false);
  }
  function derived(computes, table) {
    for (const key in computes) {
      const compute = computes[key];
      Object.defineProperty(table, key, {
        configurable: true,
        enumerable: true,
        get() {
          return own(this, key, compute(this));
        },
        set(value) {
          own(this, key, value);
        }
      });
    }
    return table;
  }
  function defineBound(proto, key, fn) {
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        return this == null ? fn : own(this, key, fn.bind(this));
      },
      set(value) {
        own(this, key, value);
      }
    });
  }
  function claim(inst, sentinel) {
    const proto = Object.getPrototypeOf(inst);
    return sentinel in proto ? void 0 : proto;
  }
  let installing;
  let broke = false;
  const breaker = {
    configurable: true,
    get() {
      broke = true;
      return void 0;
    }
  };
  function defineLazyInternal(inst, key, compute) {
    const proto = Object.getPrototypeOf(inst._zod);
    if (key in proto && installing !== inst._zod) {
      installing = void 0;
      return;
    }
    installing = inst._zod;
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        Object.defineProperty(this, key, breaker);
        const outer = broke;
        broke = false;
        try {
          const value = compute(this);
          if (broke)
            delete this[key];
          else
            Object.defineProperty(this, key, { configurable: true, writable: true, value });
          broke = broke || outer;
          return value;
        } catch (err) {
          delete this[key];
          broke = broke || outer;
          throw err;
        }
      },
      set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, value });
      }
    });
  }
  function installLazyProp(inst, key, make, enumerable) {
    const proto = claim(inst, key);
    if (!proto)
      return;
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        const desc = { configurable: true, writable: true, enumerable, value: void 0 };
        Object.defineProperty(this, key, desc);
        desc.value = make(this);
        Object.defineProperty(this, key, desc);
        return desc.value;
      },
      set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
      }
    });
  }
  const CONSTANT_CATCH = "~constantCatch";
  function constantCatch(value) {
    const fn = () => value;
    fn[CONSTANT_CATCH] = true;
    return fn;
  }
  var _a$1;
  const _zodDesc = { value: void 0, enumerable: false };
  let _E = "captureStackTrace" in Error ? Error : null;
  function newError(Definition) {
    const E = _E;
    if (E) {
      const saved = E.stackTraceLimit;
      if (typeof saved === "number") {
        try {
          E.stackTraceLimit = 0;
        } catch {
          _E = null;
          return new Definition();
        }
        try {
          return new Definition();
        } finally {
          E.stackTraceLimit = saved;
        }
      }
    }
    return new Definition();
  }
  function $constructor(name, initializer2, proto, params) {
    const zodProto = {};
    function Internals(def) {
      this.def = def;
      this.constr = _;
      this.traits = /* @__PURE__ */ new Set();
    }
    Internals.prototype = zodProto;
    const protoMembers = proto;
    const initialized = protoMembers && /* @__PURE__ */ new WeakSet();
    function init(inst, def) {
      if (!inst._zod) {
        _zodDesc.value = new Internals(def);
        try {
          Object.defineProperty(inst, "_zod", _zodDesc);
        } finally {
          _zodDesc.value = void 0;
        }
      } else if (inst._zod.traits.has(name)) {
        return;
      }
      inst._zod.traits.add(name);
      initializer2(inst, def);
      if (initialized) {
        const own2 = Object.getPrototypeOf(inst);
        const ctorProto = inst._zod.constr.prototype;
        let up = own2;
        while (up && up !== ctorProto)
          up = Object.getPrototypeOf(up);
        const target = up ?? own2;
        if (!initialized.has(target)) {
          initialized.add(target);
          members(target, protoMembers);
        }
      }
      const proto2 = _.prototype;
      for (const k in proto2) {
        if (!Object.prototype.hasOwnProperty.call(proto2, k))
          continue;
        if (!(k in inst)) {
          inst[k] = proto2[k].bind(inst);
        }
      }
    }
    const Parent = params?.Parent ?? Object;
    class Definition extends Parent {
    }
    Object.defineProperty(Definition, "name", { value: name });
    function _(def) {
      const inst = params?.Parent ? newError(Definition) : this;
      init(inst, def);
      const deferred = inst._zod.deferred;
      if (deferred) {
        for (const fn of deferred) {
          fn();
        }
        inst._zod.deferred = void 0;
      }
      const pp = globalThis.__zod_globalConfig?.postProcessor;
      if (pp)
        pp(inst);
      return inst;
    }
    Object.defineProperty(_, "init", { value: init });
    Object.defineProperty(_, Symbol.hasInstance, {
      value: (inst) => {
        if (params?.Parent && inst instanceof params.Parent)
          return true;
        return inst?._zod?.traits?.has(name);
      }
    });
    Object.defineProperty(_, "name", { value: name });
    return _;
  }
  class $ZodAsyncError extends Error {
    constructor() {
      super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
    }
  }
  class $ZodEncodeError extends Error {
    constructor(name) {
      super(`Encountered unidirectional transform during encode: ${name}`);
      this.name = "ZodEncodeError";
    }
  }
  (_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
  const globalConfig = globalThis.__zod_globalConfig;
  function config(newConfig) {
    if (newConfig)
      Object.assign(globalConfig, newConfig);
    return globalConfig;
  }
  function _getMessage() {
    const internals = this._zod;
    internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
    return internals.message;
  }
  function _setMessage(value) {
    this._zod.message = value;
  }
  const _messageDesc = {
    get: _getMessage,
    set: _setMessage,
    enumerable: true,
    configurable: true
  };
  const _issuesDesc = { value: void 0, enumerable: false };
  const _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
  const initializer$1 = (inst, def) => {
    inst.name = "$ZodError";
    _issuesDesc.value = def;
    Object.defineProperty(inst, "issues", _issuesDesc);
    _issuesDesc.value = void 0;
    Object.defineProperty(inst, "message", _messageDesc);
    const proto = Object.getPrototypeOf(inst);
    if (!_installedToString.has(proto)) {
      _installedToString.add(proto);
      Object.defineProperty(proto, "toString", {
        configurable: true,
        enumerable: false,
        get() {
          const value = () => this.message;
          Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
          return value;
        },
        set(value) {
          Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
        }
      });
    }
  };
  const $ZodError = $constructor("$ZodError", initializer$1);
  function node(obj, key, make) {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      if (key === "__proto__") {
        Object.defineProperty(obj, key, { value: make(), writable: true, enumerable: true, configurable: true });
      } else {
        obj[key] = make();
      }
    }
    return obj[key];
  }
  function flattenError(error2, mapper = (issue2) => issue2.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of error2.issues) {
      if (sub.path.length > 0) {
        node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  function formatError(error2, mapper = (issue2) => issue2.message) {
    const fieldErrors = { _errors: [] };
    const processError = (error3, path = []) => {
      for (const issue2 of error3.issues) {
        if (issue2.code === "invalid_union" && issue2.errors.length) {
          issue2.errors.map((issues) => processError({ issues }, [...path, ...issue2.path]));
        } else if (issue2.code === "invalid_key") {
          processError({ issues: issue2.issues }, [...path, ...issue2.path]);
        } else if (issue2.code === "invalid_element") {
          processError({ issues: issue2.issues }, [...path, ...issue2.path]);
        } else {
          const fullpath = [...path, ...issue2.path];
          if (fullpath.length === 0) {
            fieldErrors._errors.push(mapper(issue2));
          } else {
            let curr = fieldErrors;
            let i = 0;
            while (i < fullpath.length) {
              const el = fullpath[i];
              const terminal = i === fullpath.length - 1;
              if (el === "_errors") {
                if (terminal)
                  curr._errors.push(mapper(issue2));
                i++;
                continue;
              }
              if (!Object.prototype.hasOwnProperty.call(curr, el)) {
                Object.defineProperty(curr, el, {
                  value: { _errors: [] },
                  enumerable: true,
                  writable: true,
                  configurable: true
                });
              }
              const node2 = curr[el];
              if (terminal) {
                node2._errors.push(mapper(issue2));
              }
              curr = node2;
              i++;
            }
          }
        }
      }
    };
    processError(error2);
    return fieldErrors;
  }
  function finalizeParams(callee, params) {
    return { callee: params?.callee ?? callee, Err: params?.Err };
  }
  const _parse = (_Err) => {
    const fn = (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
      const result = schema._zod.run({ value, issues: [] }, ctx);
      if (result instanceof Promise) {
        throw new $ZodAsyncError();
      }
      if (result.issues.length) {
        const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
        captureStackTrace(e, _params?.callee ?? fn);
        throw e;
      }
      return result.value;
    };
    return fn;
  };
  const _parseAsync = (_Err) => {
    const fn = async (schema, value, _ctx, params) => {
      const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
      let result = schema._zod.run({ value, issues: [] }, ctx);
      if (result instanceof Promise)
        result = await result;
      if (result.issues.length) {
        const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
        captureStackTrace(e, params?.callee ?? fn);
        throw e;
      }
      return result.value;
    };
    return fn;
  };
  const _safeParse = (_Err) => (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
    const result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise) {
      throw new $ZodAsyncError();
    }
    return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
  };
  function failure(Err, issues, ctx) {
    let error2;
    return {
      success: false,
      get error() {
        if (!error2) {
          error2 = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
          issues = void 0;
          ctx = void 0;
        }
        return error2;
      },
      set error(e) {
        error2 = e;
        issues = void 0;
        ctx = void 0;
      }
    };
  }
  const _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
  };
  const COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
  const COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
  const validate = ((schema, value, _ctx) => {
    const validator = schema._zod.bag.validator;
    if (validator !== void 0) {
      if (validator(value) !== COMPILE_INVALID)
        return true;
      if (validator.definite === true && _ctx === void 0)
        return false;
    }
    return validateFallback(schema, value, _ctx);
  });
  function validateFallback(schema, value, _ctx) {
    const ctx = _ctx ? { ..._ctx, async: false, abortEarly: true } : { async: false, abortEarly: true };
    const fallbackRun = schema._zod.bag.fallbackRun;
    let result;
    if (fallbackRun) {
      ctx[COMPILE_FALLBACK] = true;
      result = fallbackRun({ value, issues: [] }, ctx);
    } else {
      result = schema._zod.run({ value, issues: [] }, ctx);
    }
    if (result instanceof Promise) {
      throw new $ZodAsyncError();
    }
    return result.issues.length === 0;
  }
  const validateAsync$1 = async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: true, abortEarly: true } : { async: true, abortEarly: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    return result.issues.length === 0;
  };
  const _encode = (_Err) => {
    const parse2 = _parse(_Err);
    const fn = (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return parse2(schema, value, ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _decode = (_Err) => {
    const parse2 = _parse(_Err);
    const fn = (schema, value, _ctx, _params) => {
      return parse2(schema, value, _ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _encodeAsync = (_Err) => {
    const parseAsync2 = _parseAsync(_Err);
    const fn = async (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return await parseAsync2(schema, value, ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _decodeAsync = (_Err) => {
    const parseAsync2 = _parseAsync(_Err);
    const fn = async (schema, value, _ctx, _params) => {
      return await parseAsync2(schema, value, _ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _safeEncode = (_Err) => (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return _safeParse(_Err)(schema, value, ctx);
  };
  const _safeDecode = (_Err) => (schema, value, _ctx) => {
    return _safeParse(_Err)(schema, value, _ctx);
  };
  const _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return _safeParseAsync(_Err)(schema, value, ctx);
  };
  const _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
    return _safeParseAsync(_Err)(schema, value, _ctx);
  };
  const cuid = /^[cC][0-9a-z]{6,}$/;
  const cuid2 = /^[0-9a-z]+$/;
  const ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
  const xid = /^[0-9a-vA-V]{20}$/;
  const ksuid = /^[A-Za-z0-9]{27}$/;
  const nanoid = /^[a-zA-Z0-9_-]{21}$/;
  function nanoidOfLength(length) {
    return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
  }
  const duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
  const guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
  const uuid$1 = (version2) => {
    if (!version2)
      return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
    return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
  };
  const email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
  const _emoji$1 = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
  function emoji() {
    return new RegExp(_emoji$1, "u");
  }
  const ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
  const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
  const cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
  const cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
  const base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
  const base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
  const httpProtocol = /^https?$/;
  const e164 = /^\+[1-9]\d{6,14}$/;
  const dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
  function anchor(source) {
    return new RegExp(`^${source}$`);
  }
  const date = /* @__PURE__ */ anchor(dateSource);
  function timeSource(args) {
    const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
    const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    return regex;
  }
  function time(args) {
    return new RegExp(`^${timeSource(args)}$`);
  }
  function datetime$1(args) {
    const opts = ["Z"];
    if (args.offset)
      opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
    const qualified = `${timeSource({ precision: args.precision, seconds: true })}(?:${opts.join("|")})`;
    const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
    return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
  }
  const anyString = /^[\s\S]{0,}$/;
  const integer = /^-?\d+$/;
  const number$1 = /^-?\d+(?:\.\d+)?$/;
  const boolean$1 = /^(?:true|false)$/i;
  const _null$2 = /^null$/i;
  const lowercase = /^[^A-Z]*$/;
  const uppercase = /^[^a-z]*$/;
  const $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
    var _a2;
    inst._zod ?? (inst._zod = {});
    inst._zod.def = def;
    (_a2 = inst._zod).onattach ?? (_a2.onattach = []);
  });
  const _whenHasLength = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  };
  const numericOriginMap = {
    number: "number",
    bigint: "bigint",
    object: "date"
  };
  const $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
    $ZodCheck.init(inst, def);
    const origin = numericOriginMap[typeof def.value];
    inst._zod.check = (payload) => {
      if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
        return;
      }
      payload.issues.push({
        origin: numericOriginMap[typeof payload.value] ?? origin,
        code: "too_big",
        maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
        input: payload.value,
        inclusive: def.inclusive,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
    $ZodCheck.init(inst, def);
    const origin = numericOriginMap[typeof def.value];
    inst._zod.check = (payload) => {
      if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
        return;
      }
      payload.issues.push({
        origin: numericOriginMap[typeof payload.value] ?? origin,
        code: "too_small",
        minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
        input: payload.value,
        inclusive: def.inclusive,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
    $ZodCheck.init(inst, def);
    inst._zod.check = (payload) => {
      if (typeof payload.value !== typeof def.value)
        throw new Error("Cannot mix number and bigint in multiple_of check.");
      const isMultiple = typeof payload.value === "bigint" ? (
        // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
        def.value !== BigInt(0) && payload.value % def.value === BigInt(0)
      ) : floatSafeRemainder(payload.value, def.value) === 0;
      if (isMultiple)
        return;
      payload.issues.push({
        origin: typeof payload.value,
        code: "not_multiple_of",
        divisor: def.value,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
    $ZodCheck.init(inst, def);
    def.format = def.format || "float64";
    const isInt = def.format?.includes("int");
    const origin = isInt ? "int" : "number";
    const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
    inst._zod.check = (payload) => {
      const input = payload.value;
      if (isInt) {
        if (!Number.isInteger(input)) {
          payload.issues.push({
            expected: origin,
            format: def.format,
            code: "invalid_type",
            continue: false,
            input,
            inst
          });
          return;
        }
        if (!Number.isSafeInteger(input)) {
          if (input > 0) {
            payload.issues.push({
              input,
              code: "too_big",
              maximum: Number.MAX_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              inst,
              origin,
              inclusive: true,
              continue: !def.abort
            });
          } else {
            payload.issues.push({
              input,
              code: "too_small",
              minimum: Number.MIN_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              inst,
              origin,
              inclusive: true,
              continue: !def.abort
            });
          }
          return;
        }
      }
      if (input < minimum) {
        payload.issues.push({
          origin: "number",
          input,
          code: "too_small",
          minimum,
          inclusive: true,
          inst,
          continue: !def.abort
        });
      }
      if (input > maximum) {
        payload.issues.push({
          origin: "number",
          input,
          code: "too_big",
          maximum,
          inclusive: true,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input = payload.value;
      const units = input.length;
      const length = typeof input === "string" && units > def.maximum ? codePointLength(input) : units;
      if (length <= def.maximum)
        return;
      const origin = getLengthableOrigin(input);
      payload.issues.push({
        origin,
        code: "too_big",
        maximum: def.maximum,
        inclusive: true,
        input,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input = payload.value;
      const units = input.length;
      const length = typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units;
      if (length >= def.minimum)
        return;
      const origin = getLengthableOrigin(input);
      payload.issues.push({
        origin,
        code: "too_small",
        minimum: def.minimum,
        inclusive: true,
        input,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input = payload.value;
      const units = input.length;
      const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
      if (length === def.length)
        return;
      const origin = getLengthableOrigin(input);
      const tooBig = length > def.length;
      payload.issues.push({
        origin,
        ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
        inclusive: true,
        exact: true,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
    var _a2, _b;
    $ZodCheck.init(inst, def);
    if (def.pattern)
      (_a2 = inst._zod).check ?? (_a2.check = (payload) => {
        def.pattern.lastIndex = 0;
        if (def.pattern.test(payload.value))
          return;
        payload.issues.push({
          origin: "string",
          code: "invalid_format",
          format: def.format,
          input: payload.value,
          ...def.pattern ? { pattern: def.pattern.toString() } : {},
          inst,
          continue: !def.abort
        });
      });
    else
      (_b = inst._zod).check ?? (_b.check = () => {
      });
  });
  const $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
    $ZodCheckStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "regex",
        input: payload.value,
        pattern: def.pattern.toString(),
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
    def.pattern ?? (def.pattern = lowercase);
    $ZodCheckStringFormat.init(inst, def);
  });
  const $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
    def.pattern ?? (def.pattern = uppercase);
    $ZodCheckStringFormat.init(inst, def);
  });
  const $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
    $ZodCheck.init(inst, def);
    const escapedRegex = escapeRegex(def.includes);
    const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
    def.pattern = pattern;
    inst._zod.check = (payload) => {
      if (payload.value.includes(def.includes, def.position))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "includes",
        includes: def.includes,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
    $ZodCheck.init(inst, def);
    const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
    def.pattern ?? (def.pattern = pattern);
    inst._zod.check = (payload) => {
      if (payload.value.startsWith(def.prefix))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "starts_with",
        prefix: def.prefix,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
    $ZodCheck.init(inst, def);
    const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
    def.pattern ?? (def.pattern = pattern);
    inst._zod.check = (payload) => {
      if (payload.value.endsWith(def.suffix))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "ends_with",
        suffix: def.suffix,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  function handleCheckPropertyResult(result, payload, property) {
    if (result.issues.length) {
      payload.issues.push(...prefixIssues(property, result.issues));
    }
  }
  const $ZodCheckProperties = /* @__PURE__ */ $constructor("$ZodCheckProperties", (inst, def) => {
    $ZodCheck.init(inst, def);
    hide(inst, Symbol.iterator, function* () {
      yield inst;
    });
    let entries;
    inst._zod.check = (payload) => {
      if (payload.value == null) {
        payload.issues.push({ expected: "object", code: "invalid_type", input: payload.value, inst });
        return void 0;
      }
      entries ?? (entries = Reflect.ownKeys(def.shape).map((key) => [key, def.shape[key]]));
      const input = payload.value;
      let proms;
      for (const [key, schema] of entries) {
        const result = schema._zod.run({ value: input[key], issues: [] }, {});
        if (result instanceof Promise) {
          proms ?? (proms = []);
          proms.push(result.then((result2) => handleCheckPropertyResult(result2, payload, key)));
        } else {
          handleCheckPropertyResult(result, payload, key);
        }
      }
      if (proms)
        return Promise.all(proms).then(() => void 0);
      return void 0;
    };
  });
  const $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
    $ZodCheck.init(inst, def);
    inst._zod.check = (payload) => {
      payload.value = def.tx(payload.value);
    };
  });
  class Doc {
    constructor(args = [], closed = {}) {
      this.content = [];
      this.indent = 0;
      this.args = args;
      this.closed = closed;
    }
    // the compiler catches a child's throw and keeps writing into this doc, so the indent has to unwind with it
    indented(fn) {
      this.indent += 1;
      try {
        fn(this);
      } finally {
        this.indent -= 1;
      }
    }
    write(arg) {
      if (typeof arg === "function") {
        arg(this, { execution: "sync" });
        arg(this, { execution: "async" });
        return;
      }
      const content = arg;
      const lines = content.split("\n").filter((x) => x);
      const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
      const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
      for (const line of dedented) {
        this.content.push(line);
      }
    }
    compile() {
      const F = Function;
      const content = this?.content ?? [``];
      const factory = new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${content.join("\n")}
};`);
      return factory(...Object.values(this.closed));
    }
  }
  const version = {
    major: 4,
    minor: 6,
    patch: 6
  };
  const $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
    var _a2;
    inst ?? (inst = {});
    inst._zod.def = def;
    inst._zod.bag = inst._zod.bag || {};
    inst._zod.version = version;
    const defChecks = inst._zod.def.checks;
    const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
    for (const ch of checks) {
      for (const fn of ch._zod.onattach) {
        fn(inst);
      }
    }
    if (checks.length === 0) {
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred?.push(() => {
        inst._zod.run = inst._zod.parse;
      });
    } else {
      const runChecks = (payload, checks2, ctx) => {
        if (payload.memo)
          return payload;
        let isAborted = aborted(payload);
        let asyncResult;
        for (const ch of checks2) {
          if (ch._zod.def.when) {
            if (explicitlyAborted(payload))
              continue;
            const shouldRun = ch._zod.def.when(payload);
            if (!shouldRun)
              continue;
          } else if (isAborted) {
            continue;
          }
          const currLen = payload.issues.length;
          const _ = ch._zod.check(payload);
          if (_ instanceof Promise && ctx?.async === false) {
            throw new $ZodAsyncError();
          }
          if (asyncResult || _ instanceof Promise) {
            asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
              await _;
              const nextLen = payload.issues.length;
              if (nextLen === currLen)
                return;
              attachSchema(payload.issues, currLen, inst);
              if (!isAborted)
                isAborted = aborted(payload, currLen);
            });
          } else {
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              continue;
            attachSchema(payload.issues, currLen, inst);
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          }
        }
        if (asyncResult) {
          return asyncResult.then(() => {
            return payload;
          });
        }
        return payload;
      };
      const handleCanaryResult = (canary, payload, ctx) => {
        if (aborted(canary)) {
          canary.aborted = true;
          return canary;
        }
        const checkResult = runChecks(payload, checks, ctx);
        if (checkResult instanceof Promise) {
          if (ctx.async === false)
            throw new $ZodAsyncError();
          return checkResult.then((checkResult2) => inst._zod.parse(checkResult2, ctx));
        }
        return inst._zod.parse(checkResult, ctx);
      };
      inst._zod.run = (payload, ctx) => {
        if (ctx.skipChecks) {
          return inst._zod.parse(payload, ctx);
        }
        if (ctx.direction === "backward") {
          const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
          if (canary instanceof Promise) {
            return canary.then((canary2) => {
              return handleCanaryResult(canary2, payload, ctx);
            });
          }
          return handleCanaryResult(canary, payload, ctx);
        }
        const result = inst._zod.parse(payload, ctx);
        if (result instanceof Promise) {
          if (ctx.async === false)
            throw new $ZodAsyncError();
          return result.then((result2) => runChecks(result2, checks, ctx));
        }
        return runChecks(result, checks, ctx);
      };
    }
  }, {
    // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
    get "~standard"() {
      return hide(this, "~standard", standardProps(this));
    },
    set "~standard"(value) {
      own(this, "~standard", value);
    }
  });
  const toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
  async function validateAsync(inst, value) {
    const ctx = { async: true };
    return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
  }
  function standardProps(inst) {
    return {
      validate: (value) => {
        const ctx = { async: false };
        try {
          const r = inst._zod.run({ value, issues: [] }, ctx);
          if (!(r instanceof Promise))
            return toStandardResult(r, ctx);
        } catch (_) {
        }
        return validateAsync(inst, value);
      },
      vendor: "zod",
      version: 1
    };
  }
  const $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = def.pattern ?? anyString;
    inst._zod.parse = (payload, _) => {
      if (def.coerce)
        try {
          payload.value = String(payload.value);
        } catch (_2) {
        }
      if (typeof payload.value === "string")
        return payload;
      payload.issues.push({
        expected: "string",
        code: "invalid_type",
        input: payload.value,
        inst
      });
      return payload;
    };
  });
  const $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
    $ZodCheckStringFormat.init(inst, def);
    $ZodString.init(inst, def);
  });
  const $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
    def.pattern ?? (def.pattern = guid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
    if (def.version) {
      const versionMap = {
        v1: 1,
        v2: 2,
        v3: 3,
        v4: 4,
        v5: 5,
        v6: 6,
        v7: 7,
        v8: 8
      };
      const v = versionMap[def.version];
      if (v === void 0)
        throw new Error(`Invalid UUID version: "${def.version}"`);
      def.pattern ?? (def.pattern = uuid$1(v));
    } else
      def.pattern ?? (def.pattern = uuid$1());
    $ZodStringFormat.init(inst, def);
  });
  const $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
    def.pattern ?? (def.pattern = email);
    $ZodStringFormat.init(inst, def);
  });
  const URL_BAD_FORMAT = 1;
  const URL_UNPARSEABLE = 2;
  function canParseURL(input) {
    try {
      if (typeof URL !== "undefined" && typeof URL.canParse === "function")
        return URL.canParse(input);
      new URL(input);
      return true;
    } catch {
      return false;
    }
  }
  function validateURL(trimmed, def) {
    if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) {
      return canParseURL(trimmed) || URL_UNPARSEABLE;
    }
    return parseURLObject(trimmed, def);
  }
  function parseURLObject(trimmed, def) {
    if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) {
      return URL_BAD_FORMAT;
    }
    try {
      if (typeof URL !== "undefined") {
        const URLStatic = URL;
        if (typeof URLStatic.parse === "function")
          return URLStatic.parse(trimmed) ?? URL_UNPARSEABLE;
      }
      return new URL(trimmed);
    } catch {
      return URL_UNPARSEABLE;
    }
  }
  const asciiTabOrNewline = /[\t\n\r]/g;
  function stripTabAndNewline(value) {
    return value.replace(asciiTabOrNewline, "");
  }
  function urlHostnameOk(url, hostname) {
    hostname.lastIndex = 0;
    return hostname.test(url.hostname);
  }
  function urlProtocolOk(url, protocol) {
    protocol.lastIndex = 0;
    return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
  }
  const $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      try {
        const trimmed = payload.value.trim();
        const url = validateURL(trimmed, def);
        if (url === URL_BAD_FORMAT) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
        if (url === URL_UNPARSEABLE) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
        if (url === true) {
          payload.value = stripTabAndNewline(trimmed);
          return;
        }
        if (def.hostname && !urlHostnameOk(url, def.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
        if (def.protocol && !urlProtocolOk(url, def.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
        payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
        return;
      } catch (_) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
    def.pattern ?? (def.pattern = emoji());
    $ZodStringFormat.init(inst, def);
  });
  const $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
    if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1))
      throw new Error(`Invalid nanoid length: ${def.length}`);
    def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
    def.pattern ?? (def.pattern = cuid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
    def.pattern ?? (def.pattern = cuid2);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
    def.pattern ?? (def.pattern = ulid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
    def.pattern ?? (def.pattern = xid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
    def.pattern ?? (def.pattern = ksuid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
    def.pattern ?? (def.pattern = datetime$1(def));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
    def.pattern ?? (def.pattern = date);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
    def.pattern ?? (def.pattern = time(def));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
    def.pattern ?? (def.pattern = duration);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
    def.pattern ?? (def.pattern = ipv4);
    $ZodStringFormat.init(inst, def);
  });
  const ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
  function isValidIPv6(value) {
    if (!ipv6Alphabet.test(value))
      return false;
    return canParseURL(`http://[${value}]`);
  }
  const $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
    def.pattern ?? (def.pattern = ipv6);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (!isValidIPv6(payload.value)) {
        payload.issues.push({
          code: "invalid_format",
          format: "ipv6",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
    def.pattern ?? (def.pattern = cidrv4);
    $ZodStringFormat.init(inst, def);
  });
  function isValidCIDRv6(value) {
    const parts = value.split("/");
    if (parts.length !== 2)
      return false;
    const [address, prefix] = parts;
    if (!prefix)
      return false;
    const prefixNum = Number(prefix);
    if (`${prefixNum}` !== prefix)
      return false;
    if (prefixNum < 0 || prefixNum > 128)
      return false;
    return isValidIPv6(address);
  }
  const $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
    def.pattern ?? (def.pattern = cidrv6);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (!isValidCIDRv6(payload.value)) {
        payload.issues.push({
          code: "invalid_format",
          format: "cidrv6",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  function isValidBase64(data) {
    if (data === "")
      return true;
    if (/\s/.test(data))
      return false;
    if (data.length % 4 !== 0)
      return false;
    try {
      atob(data);
      return true;
    } catch {
      return false;
    }
  }
  const base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
  const $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
    def.pattern ?? (def.pattern = base64Charset);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidBase64(payload.value))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "base64",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const base64urlCharset = /^[A-Za-z0-9_-]*$/;
  function isValidBase64URL(data) {
    if (!base64urlCharset.test(data))
      return false;
    const base642 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
    const padded = base642.padEnd(Math.ceil(base642.length / 4) * 4, "=");
    return isValidBase64(padded);
  }
  const $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
    def.pattern ?? (def.pattern = base64urlCharset);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidBase64URL(payload.value))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "base64url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
    def.pattern ?? (def.pattern = e164);
    $ZodStringFormat.init(inst, def);
  });
  function isValidJWT(token, algorithm = null) {
    try {
      const tokensParts = token.split(".");
      if (tokensParts.length !== 3)
        return false;
      const [header] = tokensParts;
      if (!header)
        return false;
      const parsedHeader = JSON.parse(atob(header));
      if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
        return false;
      if (!parsedHeader.alg)
        return false;
      if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
        return false;
      return true;
    } catch {
      return false;
    }
  }
  const $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidJWT(payload.value, def.alg))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "jwt",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = number$1;
    inst._zod.parse = (payload, _ctx) => {
      if (def.coerce)
        try {
          payload.value = Number(payload.value);
        } catch (_) {
        }
      const input = payload.value;
      if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
        return payload;
      }
      const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : void 0 : void 0;
      payload.issues.push({
        expected: "number",
        code: "invalid_type",
        input,
        inst,
        ...received ? { received } : {}
      });
      return payload;
    };
  });
  const $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
    $ZodCheckNumberFormat.init(inst, def);
    $ZodNumber.init(inst, def);
  });
  const $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = boolean$1;
    inst._zod.parse = (payload, _ctx) => {
      if (def.coerce)
        try {
          payload.value = Boolean(payload.value);
        } catch (_) {
        }
      const input = payload.value;
      if (typeof input === "boolean")
        return payload;
      payload.issues.push({
        expected: "boolean",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    };
  });
  const $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = _null$2;
    inst._zod.values = /* @__PURE__ */ new Set([null]);
    inst._zod.parse = (payload, _ctx) => {
      const input = payload.value;
      if (input === null)
        return payload;
      payload.issues.push({
        expected: "null",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    };
  });
  const $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload) => payload;
  });
  const $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, _ctx) => {
      payload.issues.push({
        expected: "never",
        code: "invalid_type",
        input: payload.value,
        inst
      });
      return payload;
    };
  });
  function capSize(inst, size) {
    const caps = sizeCaps(inst._zod.def.checks);
    if (!caps.length)
      return;
    const cap = Math.min(...caps.map((c) => c[0]));
    const parse2 = inst._zod.parse;
    inst._zod.parse = (payload, ctx) => {
      const n = size(payload.value);
      if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
        for (const [max, ch] of sizeCaps(inst._zod.def.checks)) {
          if (n > max && ch._zod.def.when(payload)) {
            const start = payload.issues.length;
            ch._zod.check(payload);
            payload.issues[start].continue = false;
            attachSchema(payload.issues, start, inst);
            return payload;
          }
        }
      }
      return parse2(payload, ctx);
    };
  }
  const arraySize = (input) => Array.isArray(input) ? input.length : -1;
  function handleArrayResult(result, final, index) {
    if (result.issues.length) {
      final.issues.push(...prefixIssues(index, result.issues));
    }
    final.value[index] = result.value;
  }
  const $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
    $ZodType.init(inst, def);
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      const input = payload.value;
      if (!Array.isArray(input)) {
        payload.issues.push({
          expected: "array",
          code: "invalid_type",
          input,
          inst
        });
        return payload;
      }
      payload.value = memo2 ? memo2.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
      const proms = [];
      const abortEarly = ctx?.abortEarly;
      for (let i = 0; i < input.length; i++) {
        const item = input[i];
        const result = def.element._zod.run({
          value: item,
          issues: []
        }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result2) => handleArrayResult(result2, payload, i)));
        } else {
          handleArrayResult(result, payload, i);
          if (abortEarly && result.issues.length !== 0 && aborted(result))
            break;
        }
      }
      if (proms.length) {
        return Promise.all(proms).then(() => payload);
      }
      return payload;
    };
    capSize(inst, arraySize);
  });
  function handlePropertyResult(result, final, key, input, optin, optout) {
    const isPresent = key in input;
    const isOptionalOut = optout === "optional";
    if (!isPresent && isOptionalOut && optin === "optional") {
      return;
    }
    if (result.issues.length) {
      if (optin !== void 0 && isOptionalOut && !isPresent) {
        return;
      }
      final.issues.push(...prefixIssues(key, result.issues));
    }
    if (!isPresent && optin === void 0) {
      if (!result.issues.length) {
        final.issues.push({
          code: "invalid_type",
          expected: "nonoptional",
          input: void 0,
          path: [key]
        });
      }
      return;
    }
    if (result.value === void 0) {
      if (isPresent || optin === "defaulted" && !isOptionalOut) {
        final.value[key] = void 0;
      }
    } else {
      final.value[key] = result.value;
    }
  }
  const NO_SYMBOL_KEYS = [];
  function normalizeDef(def) {
    const keys = Object.keys(def.shape);
    const ownSymbols = Object.getOwnPropertySymbols(def.shape);
    const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
    const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
    for (const k of allKeys) {
      if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
        throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
      }
    }
    const okeys = optionalKeys(def.shape);
    return {
      ...def,
      allKeys,
      symbolKeys,
      // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
      keySet: new Set(keys),
      numKeys: keys.length,
      optionalKeys: new Set(okeys)
    };
  }
  function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
    const unrecognized = [];
    const keySet = def.keySet;
    const _catchall = def.catchall._zod;
    const t = _catchall.def.type;
    const optin = _catchall.optin;
    const optout = _catchall.optout;
    let seen = 0;
    for (const key in input) {
      if (abortEarly && payload.issues.length !== seen) {
        if (aborted(payload, seen))
          break;
        seen = payload.issues.length;
      }
      if (keySet.has(key))
        continue;
      if (key === "__proto__") {
        if (t === "never")
          unrecognized.push(key);
        continue;
      }
      if (t === "never") {
        unrecognized.push(key);
        continue;
      }
      const r = _catchall.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, optin, optout)));
      } else {
        handlePropertyResult(r, payload, key, input, optin, optout);
      }
    }
    if (unrecognized.length) {
      payload.issues.push({
        code: "unrecognized_keys",
        keys: unrecognized,
        input,
        inst,
        // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
        continue: true
      });
    }
    if (!proms.length)
      return payload;
    return Promise.all(proms).then(() => {
      return payload;
    });
  }
  const $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
    $ZodType.init(inst, def);
    const desc = Object.getOwnPropertyDescriptor(def, "shape");
    const sh = desc?.get ? desc.get.raw : def.shape ?? {};
    if (sh) {
      const get = () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", { value: newSh });
        get.raw = newSh;
        return newSh;
      };
      get.raw = sh;
      Object.defineProperty(def, "shape", { get });
    }
    const _normalized = cached(() => normalizeDef(def));
    defineLazyInternal(inst, "propValues", (zod) => {
      const shape = zod.def.shape;
      const propValues = {};
      for (const key in shape) {
        const field = shape[key]._zod;
        if (field.values) {
          if (!Object.prototype.hasOwnProperty.call(propValues, key)) {
            assignProp(propValues, key, /* @__PURE__ */ new Set());
          }
          for (const v of field.values)
            propValues[key].add(v);
          if (field.optin !== void 0)
            propValues[key].add(void 0);
        }
      }
      return propValues;
    });
    const isObject$1 = isObject;
    const catchall = def.catchall;
    let value;
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      value ?? (value = _normalized.value);
      const input = payload.value;
      if (!isObject$1(input)) {
        payload.issues.push({
          expected: "object",
          code: "invalid_type",
          input,
          inst
        });
        return payload;
      }
      payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
      const proms = [];
      const shape = value.shape;
      const abortEarly = ctx?.abortEarly;
      let seen = payload.issues.length;
      for (const key of value.allKeys) {
        if (abortEarly && payload.issues.length !== seen) {
          if (aborted(payload, seen))
            break;
          seen = payload.issues.length;
        }
        if (key === "__proto__")
          continue;
        const el = shape[key];
        const optin = el._zod.optin;
        const optout = el._zod.optout;
        const r = el._zod.run({ value: input[key], issues: [] }, ctx);
        if (r instanceof Promise) {
          proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, optin, optout)));
        } else {
          handlePropertyResult(r, payload, key, input, optin, optout);
        }
      }
      if (!catchall) {
        return proms.length ? Promise.all(proms).then(() => payload) : payload;
      }
      return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
    };
  });
  const $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
    $ZodObject.init(inst, def);
    const superParse = inst._zod.parse;
    const _normalized = cached(() => normalizeDef(def));
    const memo2 = globalConfig.memoizer;
    const generateFastpass = (shape) => {
      const normalized = _normalized.value;
      const syms = normalized.symbolKeys;
      const doc = new Doc(["payload", "ctx"], { shape, inst, memo: memo2, syms });
      const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
      const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
      doc.write(`const input = payload.value;`);
      const ids = /* @__PURE__ */ Object.create(null);
      let counter = 0;
      for (const key of normalized.allKeys) {
        ids[key] = `key_${counter++}`;
      }
      doc.write(memo2 ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
      for (const key of normalized.allKeys) {
        if (key === "__proto__")
          continue;
        const id = ids[key];
        const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
        const isPresent = `${k} in input`;
        const schema = shape[key];
        const optin = schema?._zod?.optin;
        const isOptionalIn = optin !== void 0;
        const isOptionalOut = schema?._zod?.optout === "optional";
        doc.write(`const ${id} = ${parseStr(k)};`);
        if (isOptionalIn && isOptionalOut) {
          const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
          doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
        } else if (!isOptionalIn) {
          doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
        } else {
          doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
          if (optin === "defaulted") {
            doc.write(`newResult[${k}] = ${id}.value;`);
          } else {
            doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
          }
        }
      }
      doc.write(`payload.value = newResult;`);
      doc.write(`return payload;`);
      return doc.compile();
    };
    let fastpass;
    const isObject$1 = isObject;
    const jit = !globalConfig.jitless;
    const allowsEval$1 = allowsEval;
    const fastEnabled = jit && allowsEval$1.value;
    const catchall = def.catchall;
    let value;
    inst._zod.parse = (payload, ctx) => {
      value ?? (value = _normalized.value);
      const input = payload.value;
      if (!isObject$1(input)) {
        payload.issues.push({
          expected: "object",
          code: "invalid_type",
          input,
          inst
        });
        return payload;
      }
      if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
        if (!fastpass)
          fastpass = generateFastpass(def.shape);
        payload = fastpass(payload, ctx);
        if (!catchall)
          return payload;
        return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
      }
      return superParse(payload, ctx);
    };
  });
  function handleUnionResults(results, final, inst, ctx) {
    for (const result of results) {
      if (result.issues.length === 0) {
        final.value = result.value;
        return final;
      }
    }
    const nonaborted = results.filter((r) => !aborted(r));
    if (nonaborted.length === 1) {
      final.value = nonaborted[0].value;
      return nonaborted[0];
    }
    final.issues.push({
      code: "invalid_union",
      input: final.value,
      inst,
      errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
    });
    return final;
  }
  const $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0);
    defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
    defineLazyInternal(inst, "values", (zod) => {
      if (zod.def.options.every((o) => o._zod.values)) {
        return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
      }
      return void 0;
    });
    defineLazyInternal(inst, "pattern", (zod) => {
      if (zod.def.options.every((o) => o._zod.pattern)) {
        const patterns = zod.def.options.map((o) => o._zod.pattern);
        return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
      }
      return void 0;
    });
    const first = def.options.length === 1 ? def.options[0]._zod.run : null;
    inst._zod.parse = (payload, ctx) => {
      if (first) {
        return first(payload, ctx);
      }
      let async = false;
      const results = [];
      for (const option of def.options) {
        const result = option._zod.run({
          value: payload.value,
          issues: []
        }, ctx);
        if (result instanceof Promise) {
          results.push(result);
          async = true;
        } else {
          if (result.issues.length === 0)
            return result;
          results.push(result);
        }
      }
      if (!async)
        return handleUnionResults(results, payload, inst, ctx);
      return Promise.all(results).then((results2) => {
        return handleUnionResults(results2, payload, inst, ctx);
      });
    };
  });
  function discriminatorMap(def) {
    const map = /* @__PURE__ */ new Map();
    for (const option of def.options) {
      const values = option._zod.propValues?.[def.discriminator];
      if (!values || values.size === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
      for (const value of values) {
        if (map.has(value)) {
          if (value !== void 0)
            throw new Error(`Duplicate discriminator value "${String(value)}"`);
          map.set(value, null);
        } else {
          map.set(value, option);
        }
      }
    }
    return map;
  }
  const $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
    def.inclusive = false;
    $ZodUnion.init(inst, def);
    const _super = inst._zod.parse;
    defineLazyInternal(inst, "propValues", (zod) => {
      const propValues = {};
      let undefinedCount = 0;
      for (const option of zod.def.options) {
        const pv = option._zod.propValues;
        if (!pv || Object.keys(pv).length === 0)
          throw new Error(`Invalid discriminated union option at index "${zod.def.options.indexOf(option)}"`);
        if (pv[zod.def.discriminator]?.has(void 0))
          undefinedCount++;
        for (const [k, v] of Object.entries(pv)) {
          if (!Object.prototype.hasOwnProperty.call(propValues, k)) {
            assignProp(propValues, k, /* @__PURE__ */ new Set());
          }
          for (const val of v) {
            propValues[k].add(val);
          }
        }
      }
      if (!zod.def.unionFallback && undefinedCount > 1)
        propValues[zod.def.discriminator]?.delete(void 0);
      return propValues;
    });
    def.options.forEach((option, i) => {
      const propShape = rawShape(option._zod.def);
      if (propShape && !Object.prototype.hasOwnProperty.call(propShape, def.discriminator)) {
        throw new Error(`Invalid discriminated union option at index "${i}"`);
      }
    });
    const disc = cached(() => discriminatorMap(def));
    inst._zod.parse = (payload, ctx) => {
      const input = payload.value;
      if (!isObject(input)) {
        payload.issues.push({
          code: "invalid_type",
          expected: "object",
          input,
          inst
        });
        return payload;
      }
      const value = input?.[def.discriminator];
      const opt = disc.value.get(value);
      if (opt && (value !== void 0 || ctx.direction !== "backward")) {
        return opt._zod.run(payload, ctx);
      }
      if (def.unionFallback || ctx.direction === "backward") {
        return _super(payload, ctx);
      }
      payload.issues.push({
        code: "invalid_union",
        errors: [],
        note: "No matching discriminator",
        discriminator: def.discriminator,
        options: Array.from(disc.value.keys()).filter((value2) => disc.value.get(value2) !== null),
        input,
        path: [def.discriminator],
        inst
      });
      return payload;
    };
  });
  const $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, ctx) => {
      const input = payload.value;
      const left = def.left._zod.run({ value: input, issues: [] }, ctx);
      const right = def.right._zod.run({ value: input, issues: [] }, ctx);
      const async = left instanceof Promise || right instanceof Promise;
      if (async) {
        return Promise.all([left, right]).then(([left2, right2]) => {
          return handleIntersectionResults(payload, left2, right2);
        });
      }
      return handleIntersectionResults(payload, left, right);
    };
  });
  function mergeValues(a, b) {
    if (a === b) {
      return { valid: true, data: a };
    }
    if (a instanceof Date && b instanceof Date && +a === +b) {
      return { valid: true, data: a };
    }
    if (isPlainObject(a) && isPlainObject(b)) {
      const bKeys = Object.keys(b);
      const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
      const newObj = { ...a, ...b };
      if (Object.prototype.hasOwnProperty.call(newObj, "__proto__"))
        delete newObj.__proto__;
      for (const key of sharedKeys) {
        if (key === "__proto__")
          continue;
        const sharedValue = mergeValues(a[key], b[key]);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
          };
        }
        newObj[key] = sharedValue.data;
      }
      return { valid: true, data: newObj };
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) {
        return { valid: false, mergeErrorPath: [] };
      }
      const newArray = [];
      for (let index = 0; index < a.length; index++) {
        const itemA = a[index];
        const itemB = b[index];
        const sharedValue = mergeValues(itemA, itemB);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
          };
        }
        newArray.push(sharedValue.data);
      }
      return { valid: true, data: newArray };
    }
    return { valid: false, mergeErrorPath: [] };
  }
  function handleIntersectionResults(result, left, right) {
    const unrecKeys = /* @__PURE__ */ new Map();
    let unrecIssue;
    const keyIssues = /* @__PURE__ */ new Map();
    const collect = (iss, side) => {
      let keys;
      if (iss.code === "unrecognized_keys" && !iss.path?.length) {
        unrecIssue ?? (unrecIssue = iss);
        keys = iss.keys;
      } else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
        const k = String(iss.path[0]);
        if (!keyIssues.has(k))
          keyIssues.set(k, iss);
        keys = [k];
      } else {
        return false;
      }
      for (const k of keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k)[side] = true;
      }
      return true;
    };
    for (const iss of left.issues) {
      if (!collect(iss, "l"))
        result.issues.push(iss);
    }
    for (const iss of right.issues) {
      if (!collect(iss, "r"))
        result.issues.push(iss);
    }
    const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
    if (bothKeys.length) {
      const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
      if (aggregated.length)
        result.issues.push({ ...unrecIssue, keys: aggregated });
      for (const k of bothKeys) {
        if (!aggregated.includes(k) && keyIssues.has(k))
          result.issues.push(keyIssues.get(k));
      }
    }
    const merged = mergeValues(left.value, right.value);
    if (!merged.valid) {
      if (aborted(result))
        return result;
      throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
    }
    result.value = merged.data;
    return result;
  }
  const $ZodTuple = /* @__PURE__ */ $constructor("$ZodTuple", (inst, def) => {
    $ZodType.init(inst, def);
    const items = def.items;
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      const input = payload.value;
      if (!Array.isArray(input)) {
        payload.issues.push({
          input,
          inst,
          expected: "tuple",
          code: "invalid_type"
        });
        return payload;
      }
      payload.value = memo2 ? memo2.alloc(inst, payload, [], ctx) : [];
      const proms = [];
      const optinStart = getTupleOptStart(items, "optin");
      const optoutStart = getTupleOptStart(items, "optout");
      if (!def.rest) {
        if (input.length < optinStart) {
          payload.issues.push({
            code: "too_small",
            minimum: optinStart,
            inclusive: true,
            input,
            inst,
            origin: "array"
          });
          return payload;
        }
        if (input.length > items.length) {
          payload.issues.push({
            code: "too_big",
            maximum: items.length,
            inclusive: true,
            input,
            inst,
            origin: "array"
          });
        }
      }
      const itemResults = new Array(items.length);
      const abortEarly = def.rest ? ctx?.abortEarly : void 0;
      let itemAborted = false;
      for (let i = 0; i < items.length; i++) {
        const r = items[i]._zod.run({ value: input[i], issues: [] }, ctx);
        if (r instanceof Promise) {
          proms.push(r.then((rr) => {
            itemResults[i] = rr;
          }));
        } else {
          itemResults[i] = r;
          if (abortEarly && !itemAborted && r.issues.length)
            itemAborted = aborted(r);
        }
      }
      if (def.rest && !itemAborted) {
        let i = items.length - 1;
        const rest = input.slice(items.length);
        let seen = payload.issues.length;
        for (const el of rest) {
          if (abortEarly && payload.issues.length !== seen) {
            if (aborted(payload, seen))
              break;
            seen = payload.issues.length;
          }
          i++;
          const result = def.rest._zod.run({ value: el, issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((r) => handleTupleResult(r, payload, i)));
          } else {
            handleTupleResult(result, payload, i);
          }
        }
      }
      if (proms.length) {
        return Promise.all(proms).then(() => handleTupleResults(itemResults, payload, items, input, optoutStart));
      }
      return handleTupleResults(itemResults, payload, items, input, optoutStart);
    };
  });
  function getTupleOptStart(items, key) {
    for (let i = items.length - 1; i >= 0; i--) {
      const omittable = key === "optin" ? items[i]._zod.optin !== void 0 : items[i]._zod.optout === "optional";
      if (!omittable)
        return i + 1;
    }
    return 0;
  }
  function handleTupleResult(result, final, index) {
    if (result.issues.length) {
      final.issues.push(...prefixIssues(index, result.issues));
    }
    final.value[index] = result.value;
  }
  function handleTupleResults(itemResults, final, items, input, optoutStart) {
    for (let i = 0; i < items.length; i++) {
      const r = itemResults[i];
      const isPresent = i < input.length;
      if (!isPresent && i >= optoutStart && items[i]._zod.optin === "optional") {
        final.value.length = i;
        break;
      }
      if (r.issues.length) {
        if (!isPresent && i >= optoutStart) {
          final.value.length = i;
          break;
        }
        final.issues.push(...prefixIssues(i, r.issues));
      }
      final.value[i] = r.value;
    }
    for (let i = final.value.length - 1; i >= input.length; i--) {
      if (items[i]._zod.optout === "optional" && final.value[i] === void 0) {
        final.value.length = i;
      } else {
        break;
      }
    }
    return final;
  }
  const $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
    $ZodType.init(inst, def);
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      const input = payload.value;
      if (!isPlainObject(input)) {
        payload.issues.push({
          expected: "record",
          code: "invalid_type",
          input,
          inst
        });
        return payload;
      }
      const proms = [];
      const values = def.keyType._zod.values;
      if (values && !def.partial) {
        payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
        const recordKeys = /* @__PURE__ */ new Set();
        for (const key of values) {
          if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
            recordKeys.add(typeof key === "number" ? key.toString() : key);
            if (key === "__proto__")
              continue;
            const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
            if (keyResult instanceof Promise) {
              throw new Error("Async schemas not supported in object keys currently");
            }
            if (keyResult.issues.length) {
              payload.issues.push({
                code: "invalid_key",
                origin: "record",
                issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
                input: key,
                path: [key],
                inst
              });
              continue;
            }
            const outKey = keyResult.value;
            if (outKey === "__proto__")
              continue;
            const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
            if (result instanceof Promise) {
              proms.push(result.then((result2) => {
                if (result2.issues.length) {
                  payload.issues.push(...prefixIssues(key, result2.issues));
                }
                payload.value[outKey] = result2.value;
              }));
            } else {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }
          }
        }
        let unrecognized;
        for (const key in input) {
          if (!recordKeys.has(key)) {
            if (def.mode === "loose") {
              if (key === "__proto__")
                continue;
              payload.value[key] = input[key];
            } else {
              unrecognized = unrecognized ?? [];
              unrecognized.push(key);
            }
          }
        }
        if (unrecognized && unrecognized.length > 0) {
          payload.issues.push({
            code: "unrecognized_keys",
            input,
            inst,
            keys: unrecognized,
            continue: true
          });
        }
      } else {
        payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
        let unrecognized;
        for (const key of Reflect.ownKeys(input)) {
          if (key === "__proto__")
            continue;
          if (!Object.prototype.propertyIsEnumerable.call(input, key))
            continue;
          let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          const checkNumericKey = typeof key === "string" && number$1.test(key) && keyResult.issues.length;
          if (checkNumericKey) {
            const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
            if (retryResult instanceof Promise) {
              throw new Error("Async schemas not supported in object keys currently");
            }
            if (retryResult.issues.length === 0) {
              keyResult = retryResult;
            }
          }
          if (keyResult.issues.length) {
            if (def.mode === "loose") {
              payload.value[key] = input[key];
            } else if (values) {
              unrecognized = unrecognized ?? [];
              unrecognized.push(key);
            } else {
              payload.issues.push({
                code: "invalid_key",
                origin: "record",
                issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
                input: key,
                path: [key],
                inst
              });
            }
            continue;
          }
          const outKey = keyResult.value;
          if (outKey === "__proto__")
            continue;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result2) => {
              if (result2.issues.length) {
                payload.issues.push(...prefixIssues(key, result2.issues));
              }
              payload.value[outKey] = result2.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
        if (unrecognized && unrecognized.length > 0) {
          payload.issues.push({
            code: "unrecognized_keys",
            input,
            inst,
            keys: unrecognized,
            continue: true
          });
        }
      }
      if (proms.length) {
        return Promise.all(proms).then(() => payload);
      }
      return payload;
    };
  });
  const $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
    $ZodType.init(inst, def);
    const values = getEnumValues(def.entries);
    const valuesSet = new Set(values);
    inst._zod.values = valuesSet;
    defineLazyInternal(inst, "pattern", (zod) => {
      const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
      return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
    });
    inst._zod.parse = (payload, _ctx) => {
      const input = payload.value;
      if (valuesSet.has(input)) {
        return payload;
      }
      payload.issues.push({
        code: "invalid_value",
        values,
        input,
        inst
      });
      return payload;
    };
  });
  const $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
    $ZodType.init(inst, def);
    const values = new Set(def.values);
    inst._zod.values = values;
    defineLazyInternal(inst, "pattern", (zod) => {
      const vals = zod.def.values;
      return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
    });
    inst._zod.parse = (payload, _ctx) => {
      const input = payload.value;
      if (values.has(input)) {
        return payload;
      }
      payload.issues.push({
        code: "invalid_value",
        values: def.values,
        input,
        inst
      });
      return payload;
    };
  });
  const $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "optional";
    globalConfig.memoizer?.guard(inst);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        throw new $ZodEncodeError(inst.constructor.name);
      }
      const _out = def.transform(payload.value, payload);
      if (ctx.async) {
        const output = _out instanceof Promise ? _out : Promise.resolve(_out);
        return output.then((output2) => {
          payload.value = output2;
          return payload;
        });
      }
      if (_out instanceof Promise) {
        throw new $ZodAsyncError();
      }
      payload.value = _out;
      return payload;
    };
  });
  function handleOptionalResult(payload, result) {
    payload.value = result.issues.length ? void 0 : result.value;
    return payload;
  }
  const $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
    inst._zod.optout = "optional";
    defineLazyInternal(inst, "values", (zod) => {
      const values = zod.def.innerType._zod.values;
      return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
    });
    defineLazyInternal(inst, "pattern", (zod) => {
      const pattern = zod.def.innerType._zod.pattern;
      return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      if (payload.value === void 0) {
        if (def.innerType._zod.optin !== "defaulted")
          return payload;
        const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
        if (result instanceof Promise)
          return result.then((result2) => handleOptionalResult(payload, result2));
        return handleOptionalResult(payload, result);
      }
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
    $ZodOptional.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
    inst._zod.parse = (payload, ctx) => {
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
    defineLazyInternal(inst, "pattern", (zod) => {
      const pattern = zod.def.innerType._zod.pattern;
      return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
    });
    defineLazyInternal(inst, "values", (zod) => {
      return zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      if (payload.value === null)
        return payload;
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "defaulted";
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      if (payload.value === void 0) {
        payload.value = def.defaultValue;
        return payload;
      }
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleDefaultResult(result2, def));
      }
      return handleDefaultResult(result, def);
    };
  });
  function handleDefaultResult(payload, def) {
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
    }
    return payload;
  }
  const $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "defaulted";
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      if (payload.value === void 0) {
        payload.value = def.defaultValue;
      }
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => {
      const v = zod.def.innerType._zod.values;
      return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleNonOptionalResult(result2, inst));
      }
      return handleNonOptionalResult(result, inst);
    };
  });
  function handleNonOptionalResult(payload, inst) {
    if (!payload.issues.length && payload.value === void 0) {
      payload.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: payload.value,
        inst
      });
    }
    return payload;
  }
  function handleCatchResult(payload, result, def, ctx) {
    if (!result.issues.length) {
      payload.value = result.value;
      if (result.memo)
        payload.memo = true;
      return payload;
    }
    payload.value = def.catchValue({
      ...result,
      value: payload.value,
      error: {
        issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
      },
      input: payload.value
    });
    return payload;
  }
  const $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleCatchResult(payload, result2, def, ctx));
      }
      return handleCatchResult(payload, result, def, ctx);
    };
  });
  const $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
    defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
    defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        const right = def.out._zod.run(payload, ctx);
        if (right instanceof Promise) {
          return right.then((right2) => handlePipeResult(right2, def.in, ctx));
        }
        return handlePipeResult(right, def.in, ctx);
      }
      const left = def.in._zod.run(payload, ctx);
      if (left instanceof Promise) {
        return left.then((left2) => handlePipeResult(left2, def.out, ctx));
      }
      return handlePipeResult(left, def.out, ctx);
    };
  });
  function handlePipeResult(left, next, ctx) {
    if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
      left.aborted = true;
      return left;
    }
    return next._zod.run({ value: left.value, issues: left.issues }, ctx);
  }
  const $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then(handleReadonlyResult);
      }
      return handleReadonlyResult(result);
    };
  });
  function handleReadonlyResult(payload) {
    if (!payload.memo)
      payload.value = Object.freeze(payload.value);
    return payload;
  }
  const $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazy(inst._zod, "innerType", () => {
      const d = def;
      if (!d._cachedInner)
        d._cachedInner = def.getter();
      return d._cachedInner;
    });
    defineLazyInternal(inst, "pattern", (zod) => zod.innerType?._zod?.pattern);
    defineLazyInternal(inst, "propValues", (zod) => zod.innerType?._zod?.propValues);
    defineLazyInternal(inst, "optin", (zod) => zod.innerType?._zod?.optin ?? void 0);
    defineLazyInternal(inst, "optout", (zod) => zod.innerType?._zod?.optout ?? void 0);
    inst._zod.parse = (payload, ctx) => {
      const inner = inst._zod.innerType;
      return inner._zod.run(payload, ctx);
    };
  });
  const $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
    $ZodCheck.init(inst, def);
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, _) => {
      return payload;
    };
    inst._zod.check = (payload) => {
      const input = payload.value;
      const r = def.fn(input);
      if (r instanceof Promise) {
        return r.then((r2) => handleRefineResult(r2, payload, input, inst));
      }
      handleRefineResult(r, payload, input, inst);
      return;
    };
  });
  function handleRefineResult(result, payload, input, inst) {
    if (!result) {
      const _iss = {
        code: "custom",
        input,
        inst,
        // incorporates params.error into issue reporting
        path: [...inst._zod.def.path ?? []],
        // incorporates params.error into issue reporting
        continue: !inst._zod.def.abort
        // params: inst._zod.def.params,
      };
      if (inst._zod.def.params)
        _iss.params = inst._zod.def.params;
      payload.issues.push(issue(_iss));
    }
  }
  class $ZodCyclicError extends Error {
    constructor() {
      super(`Cannot parse a reference cycle that closes through a transform`);
      this.name = "ZodCyclicError";
    }
  }
  const STATE = "~memo";
  const NO_ISSUES = [];
  function isRef(value) {
    return value !== null && typeof value === "object";
  }
  function cloneIssues(issues) {
    return issues.map((iss) => iss.path ? { ...iss, path: iss.path.slice() } : { ...iss });
  }
  const recursive = /* @__PURE__ */ new WeakMap();
  const NONE = 0;
  const ASSUMED = 1;
  const PROVEN = 2;
  function isRecursive(inst, stack, resolve) {
    const cached2 = recursive.get(inst);
    if (cached2 !== void 0)
      return cached2 ? PROVEN : NONE;
    if (stack.has(inst))
      return PROVEN;
    stack.add(inst);
    let result = NONE;
    const check = (child) => {
      if (result !== PROVEN && child?._zod) {
        const answer = isRecursive(child, stack);
        if (answer > result)
          result = answer;
      }
    };
    const shape = (sh, spread) => {
      let answer = NONE;
      for (const key of Reflect.ownKeys(sh)) {
        const desc = Object.getOwnPropertyDescriptor(sh, key);
        if (!desc.enumerable)
          continue;
        const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack) : NONE;
        if (child > answer)
          answer = child;
      }
      return answer;
    };
    const merge2 = (answer) => {
      if (answer > result)
        result = answer;
    };
    const def = inst._zod.def;
    const kind = def.type;
    switch (kind) {
      case "object": {
        const raw = rawShape(def);
        merge2(raw ? shape(raw) : ASSUMED);
        check(def.catchall);
        break;
      }
      case "array":
        check(def.element);
        break;
      case "tuple":
        for (const el of def.items)
          check(el);
        check(def.rest);
        break;
      case "record":
      case "map":
        check(def.keyType);
        check(def.valueType);
        break;
      case "set":
        check(def.valueType);
        break;
      case "union":
        for (const el of def.options)
          check(el);
        break;
      case "intersection":
        check(def.left);
        check(def.right);
        break;
      case "optional":
      case "nullable":
      case "default":
      case "prefault":
      case "catch":
      case "readonly":
      case "nonoptional":
      case "promise":
      case "success":
        check(def.innerType);
        break;
      case "pipe":
        check(def.in);
        check(def.out);
        break;
      case "function":
        check(def.input);
        check(def.output);
        break;
      // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
      case "lazy": {
        const inner = def._cachedInner ?? void 0;
        merge2(inner ? isRecursive(inner, stack) : ASSUMED);
        break;
      }
      // a leaf by choice: `parts` are regex fragments, not data positions
      case "template_literal":
      // leaves
      case "string":
      case "number":
      case "int":
      case "boolean":
      case "bigint":
      case "symbol":
      case "undefined":
      case "null":
      case "void":
      case "never":
      case "any":
      case "unknown":
      case "date":
      case "nan":
      case "enum":
      case "literal":
      case "file":
      case "transform":
      case "custom":
        break;
      default: {
        for (const key in def) {
          const desc = Object.getOwnPropertyDescriptor(def, key);
          if (!desc || desc.get)
            continue;
          const value = desc.value;
          if (!value || typeof value !== "object")
            continue;
          if (value._zod)
            check(value);
          else if (Array.isArray(value))
            for (const el of value)
              check(el);
        }
      }
    }
    stack.delete(inst);
    return settle(inst, result);
  }
  function settle(inst, answer) {
    if (answer !== ASSUMED)
      recursive.set(inst, answer === PROVEN);
    return answer;
  }
  function bucketFor(state, inst) {
    let bucket = state.buckets.get(inst);
    if (!bucket) {
      bucket = /* @__PURE__ */ new WeakMap();
      state.buckets.set(inst, bucket);
    }
    return bucket;
  }
  let handoff;
  const open = [];
  const memo = {
    alloc(_inst, payload, empty) {
      const bucket = handoff;
      if (!bucket)
        return empty;
      handoff = void 0;
      const entry = { value: empty, issues: null };
      bucket.set(payload.value, entry);
      open.push(entry);
      return empty;
    },
    guard(inst) {
      var _a2;
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred.push(() => {
        const base = inst._zod.parse;
        const wrapped = (payload, ctx) => {
          if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value))
            throw new $ZodCyclicError();
          return base(payload, ctx);
        };
        inst._zod.parse = wrapped;
        if (inst._zod.run === base)
          inst._zod.run = wrapped;
      });
    },
    attach(inst) {
      var _a2;
      let isRecursiveInst;
      let rechecked = false;
      let lastCtx;
      let lastBucket;
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred.push(() => {
        const base = inst._zod.parse;
        const wrapped = (payload, ctx) => {
          if (isRecursiveInst === void 0) {
            const walked = isRecursive(inst, /* @__PURE__ */ new Set());
            if (walked === NONE) {
              inst._zod.parse = base;
              if (inst._zod.run === wrapped)
                inst._zod.run = base;
              return base(payload, ctx);
            }
            if (walked === PROVEN || rechecked)
              isRecursiveInst = true;
            else
              rechecked = true;
          }
          const input = payload.value;
          if (!isRef(input))
            return base(payload, ctx);
          let state = ctx[STATE];
          if (!state) {
            state = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 };
            ctx[STATE] = state;
          }
          let bucket;
          if (lastCtx === ctx) {
            bucket = lastBucket;
          } else {
            bucket = bucketFor(state, inst);
            lastCtx = ctx;
            lastBucket = bucket;
          }
          const hit = bucket.get(input);
          if (hit) {
            payload.value = hit.value;
            if (hit.issues) {
              if (hit.issues.length)
                payload.issues.push(...cloneIssues(hit.issues));
            } else {
              payload.memo = true;
              state.backEdges ?? (state.backEdges = /* @__PURE__ */ new WeakSet());
              state.backEdges.add(hit.value);
            }
            return payload;
          }
          handoff = bucket;
          const depth = open.length;
          const result = base(payload, ctx);
          handoff = void 0;
          const entry = open.length > depth ? open.pop() : void 0;
          if (result instanceof Promise) {
            return result.then((r) => {
              if (entry)
                entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
              return r;
            });
          }
          if (entry)
            entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
          return result;
        };
        inst._zod.parse = wrapped;
        if (inst._zod.run === base)
          inst._zod.run = wrapped;
      });
    }
  };
  function memoizer() {
    return memo;
  }
  function isBackEdge(ctx, value) {
    const backEdges = ctx[STATE]?.backEdges;
    return backEdges !== void 0 && isRef(value) && backEdges.has(value);
  }
  const error = () => {
    const Sizable = {
      string: { unit: "characters", verb: "to have" },
      file: { unit: "bytes", verb: "to have" },
      array: { unit: "items", verb: "to have" },
      set: { unit: "items", verb: "to have" },
      map: { unit: "entries", verb: "to have" }
    };
    function getSizing(origin) {
      return Sizable[origin] ?? null;
    }
    const FormatDictionary = {
      regex: "input",
      email: "email address",
      url: "URL",
      emoji: "emoji",
      uuid: "UUID",
      uuidv4: "UUIDv4",
      uuidv6: "UUIDv6",
      nanoid: "nanoid",
      guid: "GUID",
      cuid: "cuid",
      cuid2: "cuid2",
      ulid: "ULID",
      xid: "XID",
      ksuid: "KSUID",
      datetime: "ISO datetime",
      date: "ISO date",
      time: "ISO time",
      duration: "ISO duration",
      ipv4: "IPv4 address",
      ipv6: "IPv6 address",
      mac: "MAC address",
      cidrv4: "IPv4 range",
      cidrv6: "IPv6 range",
      base64: "base64-encoded string",
      base64url: "base64url-encoded string",
      json_string: "JSON string",
      e164: "E.164 number",
      currency_code: "currency code",
      credit_card: "credit card number",
      iban: "IBAN",
      jwt: "JWT",
      template_literal: "input"
    };
    const TypeDictionary = {
      // Compatibility: "nan" -> "NaN" for display
      nan: "NaN"
      // All other type names omitted - they fall back to raw values via ?? operator
    };
    function getTypeName(type, input) {
      if (type === "number" && typeof input === "number" && !Number.isFinite(input)) {
        return String(input);
      }
      return TypeDictionary[type] ?? type;
    }
    return (issue2) => {
      switch (issue2.code) {
        case "invalid_type": {
          const expected = getTypeName(issue2.expected);
          const receivedType = parsedType(issue2.input);
          const received = getTypeName(receivedType, issue2.input);
          return `Invalid input: expected ${expected}, received ${received}`;
        }
        case "invalid_value":
          if (issue2.values.length === 1)
            return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
          return `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
        case "too_big": {
          const adj = issue2.exact ? "exactly " : issue2.inclusive ? "<=" : "<";
          const sizing = getSizing(issue2.origin);
          if (sizing)
            return `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
          return `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
        }
        case "too_small": {
          const adj = issue2.exact ? "exactly " : issue2.inclusive ? ">=" : ">";
          const sizing = getSizing(issue2.origin);
          if (sizing) {
            return `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
          }
          return `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
        }
        case "invalid_format": {
          const _issue = issue2;
          if (_issue.format === "starts_with") {
            return `Invalid string: must start with "${_issue.prefix}"`;
          }
          if (_issue.format === "ends_with")
            return `Invalid string: must end with "${_issue.suffix}"`;
          if (_issue.format === "includes")
            return `Invalid string: must include "${_issue.includes}"`;
          if (_issue.format === "regex")
            return `Invalid string: must match pattern ${_issue.pattern}`;
          return `Invalid ${FormatDictionary[_issue.format] ?? issue2.format}`;
        }
        case "not_multiple_of":
          return `Invalid number: must be a multiple of ${issue2.divisor}`;
        case "unrecognized_keys":
          return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
        case "invalid_key":
          return `Invalid key in ${issue2.origin}`;
        case "invalid_union":
          if (issue2.options && Array.isArray(issue2.options) && issue2.options.length > 0) {
            const opts = issue2.options.map((o) => `'${o}'`).join(" | ");
            return `Invalid discriminator value. Expected ${opts}`;
          }
          if (issue2.inclusive === false) {
            return "Invalid input: more than one option matched";
          }
          return "Invalid input";
        case "invalid_element":
          return `Invalid value in ${issue2.origin}`;
        default:
          return `Invalid input`;
      }
    };
  };
  function en() {
    return {
      localeError: error()
    };
  }
  var _a;
  class $ZodRegistry {
    constructor() {
      this._map = /* @__PURE__ */ new WeakMap();
      this._idmap = /* @__PURE__ */ new Map();
    }
    add(schema, ..._meta) {
      const meta = _meta[0];
      this._map.set(schema, meta);
      if (meta && typeof meta === "object" && "id" in meta) {
        this._idmap.set(meta.id, schema);
      }
      return this;
    }
    clear() {
      this._map = /* @__PURE__ */ new WeakMap();
      this._idmap = /* @__PURE__ */ new Map();
      return this;
    }
    remove(schema) {
      const meta = this._map.get(schema);
      if (meta && typeof meta === "object" && "id" in meta) {
        this._idmap.delete(meta.id);
      }
      this._map.delete(schema);
      return this;
    }
    get(schema) {
      const p = schema._zod.parent;
      if (p) {
        const pm = { ...this.get(p) ?? {} };
        delete pm.id;
        const f = { ...pm, ...this._map.get(schema) };
        return Object.keys(f).length ? f : void 0;
      }
      return this._map.get(schema);
    }
    has(schema) {
      return this._map.has(schema);
    }
  }
  function registry() {
    return new $ZodRegistry();
  }
  (_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
  const globalRegistry = globalThis.__zod_globalRegistry;
  function snapshotChecks(def) {
    if (def.checks)
      def.checks = [...def.checks];
    return def;
  }
  // @__NO_SIDE_EFFECTS__
  function _string(Class, params) {
    return new Class(snapshotChecks({ type: "string", ...normalizeParams(params) }));
  }
  // @__NO_SIDE_EFFECTS__
  function _email(Class, params) {
    return new Class({
      type: "string",
      format: "email",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _guid(Class, params) {
    return new Class({
      type: "string",
      format: "guid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuid(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv4(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v4",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv6(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v6",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv7(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v7",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _url(Class, params) {
    return new Class({
      type: "string",
      format: "url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _emoji(Class, params) {
    return new Class({
      type: "string",
      format: "emoji",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _nanoid(Class, params) {
    return new Class({
      type: "string",
      format: "nanoid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cuid(Class, params) {
    return new Class({
      type: "string",
      format: "cuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cuid2(Class, params) {
    return new Class({
      type: "string",
      format: "cuid2",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ulid(Class, params) {
    return new Class({
      type: "string",
      format: "ulid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _xid(Class, params) {
    return new Class({
      type: "string",
      format: "xid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ksuid(Class, params) {
    return new Class({
      type: "string",
      format: "ksuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ipv4(Class, params) {
    return new Class({
      type: "string",
      format: "ipv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ipv6(Class, params) {
    return new Class({
      type: "string",
      format: "ipv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cidrv4(Class, params) {
    return new Class({
      type: "string",
      format: "cidrv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cidrv6(Class, params) {
    return new Class({
      type: "string",
      format: "cidrv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _base64(Class, params) {
    return new Class({
      type: "string",
      format: "base64",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _base64url(Class, params) {
    return new Class({
      type: "string",
      format: "base64url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _e164(Class, params) {
    return new Class({
      type: "string",
      format: "e164",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _jwt(Class, params) {
    return new Class({
      type: "string",
      format: "jwt",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDateTime(Class, params) {
    return new Class({
      type: "string",
      format: "datetime",
      check: "string_format",
      offset: false,
      local: false,
      precision: null,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDate(Class, params) {
    return new Class({
      type: "string",
      format: "date",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoTime(Class, params) {
    return new Class({
      type: "string",
      format: "time",
      check: "string_format",
      precision: null,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDuration(Class, params) {
    return new Class({
      type: "string",
      format: "duration",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _number(Class, params) {
    return new Class(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
  }
  // @__NO_SIDE_EFFECTS__
  function _int(Class, params) {
    return new Class({
      type: "number",
      check: "number_format",
      abort: false,
      format: "safeint",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _boolean(Class, params) {
    return new Class({
      type: "boolean",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _null$1(Class, params) {
    return new Class({
      type: "null",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _unknown(Class) {
    return new Class({
      type: "unknown"
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _never(Class, params) {
    return new Class({
      type: "never",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lt(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lte(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _gt(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _gte(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _multipleOf(value, params) {
    return new $ZodCheckMultipleOf({
      check: "multiple_of",
      ...normalizeParams(params),
      value
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _maxLength(maximum, params) {
    const ch = new $ZodCheckMaxLength({
      check: "max_length",
      ...normalizeParams(params),
      maximum
    });
    return ch;
  }
  // @__NO_SIDE_EFFECTS__
  function _minLength(minimum, params) {
    return new $ZodCheckMinLength({
      check: "min_length",
      ...normalizeParams(params),
      minimum
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _length(length, params) {
    return new $ZodCheckLengthEquals({
      check: "length_equals",
      ...normalizeParams(params),
      length
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _regex(pattern, params) {
    return new $ZodCheckRegex({
      check: "string_format",
      format: "regex",
      ...normalizeParams(params),
      pattern
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lowercase(params) {
    return new $ZodCheckLowerCase({
      check: "string_format",
      format: "lowercase",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uppercase(params) {
    return new $ZodCheckUpperCase({
      check: "string_format",
      format: "uppercase",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _includes(includes, params) {
    return new $ZodCheckIncludes({
      check: "string_format",
      format: "includes",
      ...normalizeParams(params),
      includes
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _startsWith(prefix, params) {
    return new $ZodCheckStartsWith({
      check: "string_format",
      format: "starts_with",
      ...normalizeParams(params),
      prefix
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _endsWith(suffix, params) {
    return new $ZodCheckEndsWith({
      check: "string_format",
      format: "ends_with",
      ...normalizeParams(params),
      suffix
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _properties(shape, params) {
    return new $ZodCheckProperties({
      check: "properties",
      shape,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _overwrite(tx) {
    return new $ZodCheckOverwrite({
      check: "overwrite",
      tx
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _normalize(form) {
    return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
  }
  // @__NO_SIDE_EFFECTS__
  function _trim() {
    return /* @__PURE__ */ _overwrite((input) => input.trim());
  }
  // @__NO_SIDE_EFFECTS__
  function _toLowerCase() {
    return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
  }
  // @__NO_SIDE_EFFECTS__
  function _toUpperCase() {
    return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
  }
  // @__NO_SIDE_EFFECTS__
  function _slugify() {
    return /* @__PURE__ */ _overwrite((input) => slugify(input));
  }
  // @__NO_SIDE_EFFECTS__
  function _array(Class, element, params) {
    return new Class({
      type: "array",
      element,
      // get element() {
      //   return element;
      // },
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _refine(Class, fn, _params) {
    const schema = new Class({
      type: "custom",
      check: "custom",
      fn,
      ...normalizeParams(_params)
    });
    return schema;
  }
  // @__NO_SIDE_EFFECTS__
  function _superRefine(fn, params) {
    const ch = /* @__PURE__ */ _check((payload) => {
      payload.addIssue = (issue$1) => {
        if (typeof issue$1 === "string") {
          payload.issues.push(issue(issue$1, payload.value, ch._zod.def));
        } else {
          const _issue = issue$1;
          if (_issue.fatal)
            _issue.continue = false;
          _issue.code ?? (_issue.code = "custom");
          if (!("input" in _issue))
            _issue.input = payload.value;
          _issue.inst ?? (_issue.inst = ch);
          _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
          payload.issues.push(issue(_issue));
        }
      };
      return fn(payload.value, payload);
    }, params);
    return ch;
  }
  // @__NO_SIDE_EFFECTS__
  function _check(fn, params) {
    const ch = new $ZodCheck({
      check: "custom",
      ...normalizeParams(params)
    });
    ch._zod.check = fn;
    return ch;
  }
  function assignProps(target, ...sources) {
    for (const source of sources) {
      for (const key of Reflect.ownKeys(source)) {
        if (Object.prototype.propertyIsEnumerable.call(source, key)) {
          assignProp(target, key, source[key]);
        }
      }
    }
    return target;
  }
  function initializeContext(params) {
    let target = params?.target ?? "draft-2020-12";
    if (target === "draft-4")
      target = "draft-04";
    if (target === "draft-7")
      target = "draft-07";
    return {
      processors: params.processors ?? {},
      metadataRegistry: params?.metadata ?? globalRegistry,
      target,
      unrepresentable: params?.unrepresentable ?? "throw",
      override: params?.override ?? (() => {
      }),
      io: params?.io ?? "output",
      counter: 0,
      seen: /* @__PURE__ */ new Map(),
      sharedDefsExtractedFor: void 0,
      sharedEmitDoneFor: void 0,
      cycles: params?.cycles ?? "ref",
      reused: params?.reused ?? "inline",
      intersections: [],
      deferred: [],
      external: params?.external ?? void 0
    };
  }
  function handleUnrepresentable(schema, ctx, json2, params, message) {
    const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({ zodSchema: schema, path: params.path, message }) : ctx.unrepresentable;
    if (result === "any")
      return false;
    if (result === void 0 || result === "throw")
      throw new Error(message);
    Object.assign(json2, result);
    return true;
  }
  function processSchema(schema, ctx, _params = { path: [], schemaPath: [] }) {
    var _a2;
    const def = schema._zod.def;
    const seen = ctx.seen.get(schema);
    if (seen) {
      seen.count++;
      const isCycle = _params.schemaPath.includes(schema);
      if (isCycle) {
        seen.cycle = _params.path;
      }
      return seen.schema;
    }
    const result = { schema: {}, count: 1, cycle: void 0, path: _params.path };
    ctx.seen.set(schema, result);
    ctx.sharedDefsExtractedFor = void 0;
    ctx.sharedEmitDoneFor = void 0;
    const overrideSchema = schema._zod.toJSONSchema?.();
    if (overrideSchema) {
      result.schema = overrideSchema;
    } else {
      const params = {
        ..._params,
        schemaPath: [..._params.schemaPath, schema],
        path: _params.path
      };
      if (schema._zod.processJSONSchema) {
        schema._zod.processJSONSchema(ctx, result.schema, params);
      } else {
        const _json = result.schema;
        const processor = ctx.processors[def.type];
        if (!processor) {
          throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
        }
        processor(schema, ctx, _json, params);
      }
      const parent = schema._zod.parent;
      if (parent) {
        if (!result.ref)
          result.ref = parent;
        processSchema(parent, ctx, params);
        ctx.seen.get(parent).isParent = true;
      }
    }
    const meta = ctx.metadataRegistry.get(schema);
    if (meta)
      assignProps(result.schema, meta);
    if (ctx.io === "input" && isTransforming(schema)) {
      delete result.schema.examples;
      delete result.schema.default;
    }
    if (ctx.io === "input" && "_prefault" in result.schema)
      (_a2 = result.schema).default ?? (_a2.default = result.schema._prefault);
    delete result.schema._prefault;
    const _result = ctx.seen.get(schema);
    return _result.schema;
  }
  function encodeJSONPointerSegment(segment) {
    return segment.replace(/~/g, "~0").replace(/\//g, "~1");
  }
  function extractDefs(ctx, schema) {
    const root2 = ctx.seen.get(schema);
    if (!root2)
      throw new Error("Unprocessed schema. This is a bug in Zod.");
    if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external)
      return;
    const idToSchema = /* @__PURE__ */ new Map();
    for (const entry of ctx.seen.entries()) {
      const id = ctx.metadataRegistry.get(entry[0])?.id;
      if (id) {
        const existing = idToSchema.get(id);
        if (existing && existing !== entry[0]) {
          throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
        }
        idToSchema.set(id, entry[0]);
      }
    }
    const makeURI = (entry) => {
      const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
      if (ctx.external) {
        const externalId = ctx.external.registry.get(entry[0])?.id;
        const uriGenerator = ctx.external.uri ?? ((id2) => id2);
        if (externalId) {
          return { ref: uriGenerator(externalId) };
        }
        const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
        entry[1].defId = id;
        return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}` };
      }
      const uriPrefix = `#`;
      const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
      if (entry[1] === root2 && !entry[1].schema.id) {
        return { ref: uriPrefix };
      }
      const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
      return { defId, ref: defUriPrefix + encodeJSONPointerSegment(defId) };
    };
    const extractToDef = (entry) => {
      if (entry[1].schema.$ref) {
        return;
      }
      const seen = entry[1];
      const { ref, defId } = makeURI(entry);
      seen.def = { ...seen.schema };
      if (defId)
        seen.defId = defId;
      const schema2 = seen.schema;
      for (const key in schema2) {
        delete schema2[key];
      }
      schema2.$ref = ref;
    };
    if (ctx.cycles === "throw") {
      for (const entry of ctx.seen.entries()) {
        const seen = entry[1];
        if (seen.cycle) {
          throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
        }
      }
    }
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (schema === entry[0]) {
        extractToDef(entry);
        continue;
      }
      if (ctx.external) {
        const ext = ctx.external.registry.get(entry[0])?.id;
        if (schema !== entry[0] && ext) {
          extractToDef(entry);
          continue;
        }
      }
      const id = ctx.metadataRegistry.get(entry[0])?.id;
      if (id) {
        extractToDef(entry);
        continue;
      }
      if (seen.cycle) {
        extractToDef(entry);
        continue;
      }
      if (seen.count > 1) {
        if (ctx.reused === "ref") {
          extractToDef(entry);
        }
      }
    }
    if (ctx.external)
      ctx.sharedDefsExtractedFor = ctx.external;
  }
  function compactTypeUnion(schema) {
    const options = schema.anyOf;
    if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0)
      return;
    const types = [];
    for (const option of options) {
      if (!option || typeof option !== "object")
        return;
      compactTypeUnion(option);
      const keys = Object.keys(option);
      if (keys.length !== 1 || keys[0] !== "type")
        return;
      const type = option.type;
      for (const member of Array.isArray(type) ? type : [type]) {
        if (typeof member !== "string")
          return;
        if (!types.includes(member))
          types.push(member);
      }
    }
    delete schema.anyOf;
    schema.type = types.length === 1 ? types[0] : types;
  }
  const FOLDABLE_KEYS = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]);
  const UNION_KEYS = ["oneOf", "anyOf"];
  function undeclaredConstraint(member) {
    const extra = member.additionalProperties;
    if (extra === void 0 || extra === false || typeof extra !== "object" || extra === null)
      return null;
    return Object.keys(extra).length ? extra : null;
  }
  function foldObjects(members2) {
    const objects = [];
    for (const member of members2) {
      if (typeof member !== "object" || member.type !== "object")
        return null;
      for (const key in member) {
        if (!FOLDABLE_KEYS.has(key))
          return null;
      }
      objects.push(member);
    }
    const properties = {};
    const required2 = /* @__PURE__ */ new Set();
    for (const object2 of objects) {
      for (const key in object2.properties) {
        if (Object.prototype.hasOwnProperty.call(properties, key))
          continue;
        const parts = [];
        for (const other of objects) {
          const part = other.properties?.[key] ?? undeclaredConstraint(other);
          if (part === null || part === void 0)
            continue;
          if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part)))
            parts.push(part);
        }
        const merged = parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts };
        assignProp(properties, key, merged);
      }
      for (const key of object2.required ?? [])
        required2.add(key);
    }
    const folded = { type: "object", properties };
    if (required2.size)
      folded.required = [...required2];
    if (objects.every((object2) => object2.additionalProperties === false)) {
      folded.additionalProperties = false;
    } else {
      const constraints = [];
      for (const object2 of objects) {
        const constraint = undeclaredConstraint(object2);
        if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint)))
          constraints.push(constraint);
      }
      if (constraints.length === 1)
        folded.additionalProperties = constraints[0];
      else if (constraints.length > 1)
        folded.additionalProperties = { allOf: constraints };
    }
    return folded;
  }
  function foldIntersection(json2) {
    const allOf = json2.allOf;
    if (!Array.isArray(allOf) || allOf.length < 2)
      return;
    for (const key of FOLDABLE_KEYS)
      if (key in json2)
        return;
    const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
    let folded = null;
    if (!unions.length) {
      folded = foldObjects(allOf);
    } else {
      const union2 = unions[0];
      const keyword = UNION_KEYS.find((k) => Array.isArray(union2[k]));
      if (Object.keys(union2).length !== 1)
        return;
      const rest = allOf.filter((m) => m !== union2);
      const branches = union2[keyword].map((branch) => foldObjects([...rest, branch]));
      if (branches.some((b) => !b))
        return;
      folded = { [keyword]: branches };
    }
    if (!folded)
      return;
    delete json2.allOf;
    assignProps(json2, folded);
  }
  function finalize(ctx, schema) {
    const root2 = ctx.seen.get(schema);
    if (!root2)
      throw new Error("Unprocessed schema. This is a bug in Zod.");
    const flattenRef = (zodSchema) => {
      const seen = ctx.seen.get(zodSchema);
      if (seen.ref === null)
        return;
      const schema2 = seen.def ?? seen.schema;
      const _cached = { ...schema2 };
      const ref = seen.ref;
      seen.ref = null;
      if (ref) {
        flattenRef(ref);
        const refSeen = ctx.seen.get(ref);
        const refSchema = refSeen.schema;
        if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
          schema2.allOf = schema2.allOf ?? [];
          schema2.allOf.push(refSchema);
        } else {
          assignProps(schema2, refSchema);
        }
        assignProps(schema2, _cached);
        const isParentRef = zodSchema._zod.parent === ref;
        if (isParentRef) {
          for (const key in schema2) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (!(key in _cached)) {
              delete schema2[key];
            }
          }
        }
        if (refSchema.$ref && refSeen.def) {
          for (const key in schema2) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in refSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(refSeen.def[key])) {
              delete schema2[key];
            }
          }
        }
      }
      const parent = zodSchema._zod.parent;
      if (parent && parent !== ref) {
        flattenRef(parent);
        const parentSeen = ctx.seen.get(parent);
        if (parentSeen?.schema.$ref) {
          schema2.$ref = parentSeen.schema.$ref;
          if (parentSeen.def) {
            for (const key in schema2) {
              if (key === "$ref" || key === "allOf")
                continue;
              if (key in parentSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(parentSeen.def[key])) {
                delete schema2[key];
              }
            }
          }
        }
      }
      ctx.override({
        zodSchema,
        jsonSchema: schema2,
        path: seen.path ?? []
      });
    };
    if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
      for (const entry of [...ctx.seen.entries()].reverse()) {
        flattenRef(entry[0]);
      }
      if (ctx.target !== "openapi-3.0") {
        for (const entry of ctx.seen.entries()) {
          compactTypeUnion(entry[1].def ?? entry[1].schema);
        }
      }
      for (const rewrite of ctx.deferred)
        rewrite();
      if (ctx.intersections.length) {
        const carriers = /* @__PURE__ */ new Map();
        for (const seen of ctx.seen.values()) {
          for (const json2 of [seen.schema, seen.def]) {
            const allOf = json2?.allOf;
            if (!Array.isArray(allOf))
              continue;
            const existing = carriers.get(allOf);
            if (existing)
              existing.push(json2);
            else
              carriers.set(allOf, [json2]);
          }
        }
        for (const allOf of ctx.intersections) {
          for (const json2 of carriers.get(allOf) ?? [])
            foldIntersection(json2);
        }
      }
    }
    const result = {};
    if (ctx.target === "draft-2020-12") {
      result.$schema = "https://json-schema.org/draft/2020-12/schema";
    } else if (ctx.target === "draft-07") {
      result.$schema = "http://json-schema.org/draft-07/schema#";
    } else if (ctx.target === "draft-04") {
      result.$schema = "http://json-schema.org/draft-04/schema#";
    } else if (ctx.target === "openapi-3.0") ;
    else ;
    if (ctx.external?.uri) {
      const id = ctx.external.registry.get(schema)?.id;
      if (!id)
        throw new Error("Schema is missing an `id` property");
      result.$id = ctx.external.uri(id);
    }
    assignProps(result, root2.defId ? root2.schema : root2.def ?? root2.schema);
    const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
    if (rootMetaId !== void 0 && result.id === rootMetaId)
      delete result.id;
    const defs = ctx.external?.defs ?? {};
    if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
      for (const entry of ctx.seen.entries()) {
        const seen = entry[1];
        if (seen.def && seen.defId) {
          if (seen.def.id === seen.defId)
            delete seen.def.id;
          assignProp(defs, seen.defId, seen.def);
        }
      }
    }
    if (ctx.external)
      ctx.sharedEmitDoneFor = ctx.external;
    if (ctx.external) ;
    else {
      if (Object.keys(defs).length > 0) {
        if (ctx.target === "draft-2020-12") {
          result.$defs = defs;
        } else {
          result.definitions = defs;
        }
      }
    }
    try {
      const finalized = JSON.parse(JSON.stringify(result));
      Object.defineProperty(finalized, "~standard", {
        value: {
          ...schema["~standard"],
          jsonSchema: {
            input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
            output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
          }
        },
        enumerable: false,
        writable: false
      });
      return finalized;
    } catch (_err) {
      throw new Error("Error converting schema to JSON.");
    }
  }
  function isTransforming(_schema, _ctx) {
    const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
    if (ctx.seen.has(_schema))
      return false;
    ctx.seen.add(_schema);
    const def = _schema._zod.def;
    if (def.type === "transform")
      return true;
    if (def.type === "array")
      return isTransforming(def.element, ctx);
    if (def.type === "set")
      return isTransforming(def.valueType, ctx);
    if (def.type === "lazy")
      return isTransforming(def.getter(), ctx);
    if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") {
      return isTransforming(def.innerType, ctx);
    }
    if (def.type === "intersection") {
      return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
    }
    if (def.type === "record" || def.type === "map") {
      return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
    }
    if (def.type === "pipe") {
      if (_schema._zod.traits.has("$ZodCodec"))
        return true;
      return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
    }
    if (def.type === "object") {
      for (const key in def.shape) {
        if (isTransforming(def.shape[key], ctx))
          return true;
      }
      return false;
    }
    if (def.type === "union") {
      for (const option of def.options) {
        if (isTransforming(option, ctx))
          return true;
      }
      return false;
    }
    if (def.type === "tuple") {
      for (const item of def.items) {
        if (isTransforming(item, ctx))
          return true;
      }
      if (def.rest && isTransforming(def.rest, ctx))
        return true;
      return false;
    }
    return false;
  }
  const createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
    const ctx = initializeContext({ ...params, processors });
    processSchema(schema, ctx);
    extractDefs(ctx, schema);
    return finalize(ctx, schema);
  };
  const createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
    const { libraryOptions, target } = params ?? {};
    const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
    processSchema(schema, ctx);
    extractDefs(ctx, schema);
    return finalize(ctx, schema);
  };
  const narrowMin = (agg, key, value) => {
    if (agg[key] === void 0 || value > agg[key])
      agg[key] = value;
  };
  const narrowMax = (agg, key, value) => {
    if (agg[key] === void 0 || value < agg[key])
      agg[key] = value;
  };
  const narrowBoth = (agg, value) => {
    narrowMin(agg, "minimum", value);
    narrowMax(agg, "maximum", value);
  };
  const addDivisor = (agg, value) => {
    agg.multipleOf ?? (agg.multipleOf = []);
    if (!agg.multipleOf.includes(value))
      agg.multipleOf.push(value);
  };
  const addPattern = (agg, pattern) => {
    agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set());
    agg.patterns.add(pattern);
  };
  const intersectMime = (agg, mime) => {
    agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
  };
  const setFormat = (agg, format) => {
    agg.format = format;
    if (format.includes("int"))
      agg.isInt = true;
  };
  const minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
  const maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
  const formatContributor = (ranges) => (agg, def) => {
    setFormat(agg, def.format);
    const [minimum, maximum] = ranges[def.format];
    narrowMin(agg, "minimum", minimum);
    narrowMax(agg, "maximum", maximum);
  };
  const contributors = {
    greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
    less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
    multiple_of: (agg, def) => addDivisor(agg, def.value),
    number_format: formatContributor(NUMBER_FORMAT_RANGES),
    bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
    min_length: minContributor,
    max_length: maxContributor,
    length_equals: (agg, def) => narrowBoth(agg, def.length),
    min_size: minContributor,
    max_size: maxContributor,
    size_equals: (agg, def) => narrowBoth(agg, def.size),
    string_format: (agg, def) => {
      setFormat(agg, def.format);
      if (def.pattern)
        addPattern(agg, def.pattern);
      if (def.format === "base64" || def.format === "base64url")
        agg.contentEncoding = def.format;
      if (def.local || def.precision === -1)
        agg.laxFormat = true;
    },
    mime_type: (agg, def) => intersectMime(agg, def.mime)
  };
  function aggregateChecks(schema) {
    const agg = {};
    const def = schema._zod.def;
    const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
    for (const ch of list)
      contributors[ch._zod.def.check]?.(agg, ch._zod.def);
    const bag = schema._zod.bag;
    if (bag.minimum !== void 0)
      narrowMin(agg, "minimum", bag.minimum);
    if (bag.exclusiveMinimum !== void 0)
      narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
    if (bag.maximum !== void 0)
      narrowMax(agg, "maximum", bag.maximum);
    if (bag.exclusiveMaximum !== void 0)
      narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
    if (bag.multipleOf !== void 0)
      addDivisor(agg, bag.multipleOf);
    if (bag.format !== void 0) {
      agg.format ?? (agg.format = bag.format);
      if (bag.format.includes("int"))
        agg.isInt = true;
    }
    if (bag.mime)
      intersectMime(agg, bag.mime);
    for (const pattern of bag.patterns ?? [])
      addPattern(agg, pattern);
    return agg;
  }
  const formatMap = {
    guid: "uuid",
    url: "uri",
    datetime: "date-time",
    json_string: "json-string",
    regex: ""
    // do not set
  };
  const exactPatterns = /* @__PURE__ */ new Map([
    [base64Charset, base64],
    [base64urlCharset, base64url]
  ]);
  const exactPattern = (p) => exactPatterns.get(p) ?? p;
  const stringProcessor = (schema, ctx, _json, _params) => {
    const json2 = _json;
    json2.type = "string";
    const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
    if (typeof minimum === "number")
      json2.minLength = minimum;
    if (typeof maximum === "number")
      json2.maxLength = maximum;
    if (format) {
      json2.format = formatMap[format] ?? format;
      if (json2.format === "")
        delete json2.format;
      if (format === "time" || laxFormat) {
        delete json2.format;
      }
    }
    if (contentEncoding)
      json2.contentEncoding = contentEncoding;
    if (patterns && patterns.size > 0) {
      const patternList = [...patterns].map(exactPattern);
      if (patternList.length === 1)
        json2.pattern = patternList[0].source;
      else if (patternList.length > 1) {
        json2.allOf = [
          ...patternList.map((regex) => ({
            ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
            pattern: regex.source
          }))
        ];
      }
    }
  };
  const numberProcessor = (schema, ctx, _json, params) => {
    const json2 = _json;
    const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
    json2.type = isInt ? "integer" : "number";
    const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
    const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
    const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
    if (exMin) {
      if (legacy) {
        json2.minimum = exclusiveMinimum;
        json2.exclusiveMinimum = true;
      } else {
        json2.exclusiveMinimum = exclusiveMinimum;
      }
    } else if (typeof minimum === "number") {
      json2.minimum = minimum;
    }
    if (exMax) {
      if (legacy) {
        json2.maximum = exclusiveMaximum;
        json2.exclusiveMaximum = true;
      } else {
        json2.exclusiveMaximum = exclusiveMaximum;
      }
    } else if (typeof maximum === "number") {
      json2.maximum = maximum;
    }
    if (multipleOf) {
      const divisors = /* @__PURE__ */ new Set();
      for (const divisor of multipleOf) {
        if (Number.isFinite(divisor) && divisor !== 0)
          divisors.add(Math.abs(divisor));
        else
          handleUnrepresentable(schema, ctx, json2, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
      }
      const [first, ...rest] = divisors;
      if (first !== void 0)
        json2.multipleOf = first;
      if (rest.length)
        json2.allOf = [...json2.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
    }
  };
  const booleanProcessor = (_schema, _ctx, json2, _params) => {
    json2.type = "boolean";
  };
  const nullProcessor = (_schema, ctx, json2, _params) => {
    if (ctx.target === "openapi-3.0") {
      json2.type = "string";
      json2.nullable = true;
      json2.enum = [null];
    } else {
      json2.type = "null";
    }
  };
  const neverProcessor = (_schema, _ctx, json2, _params) => {
    json2.not = {};
  };
  const unknownProcessor = (_schema, _ctx, _json, _params) => {
  };
  const enumProcessor = (schema, _ctx, json2, _params) => {
    const def = schema._zod.def;
    const values = getEnumValues(def.entries);
    if (values.length === 0) {
      json2.not = {};
      return;
    }
    if (values.every((v) => typeof v === "number"))
      json2.type = "number";
    if (values.every((v) => typeof v === "string"))
      json2.type = "string";
    json2.enum = values;
  };
  const literalProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    if (def.values.length === 0) {
      json2.not = {};
      return;
    }
    const vals = [];
    for (const val of def.values) {
      if (val === void 0) {
        if (handleUnrepresentable(schema, ctx, json2, params, "Literal `undefined` cannot be represented in JSON Schema"))
          return;
      } else if (typeof val === "bigint") {
        if (handleUnrepresentable(schema, ctx, json2, params, "BigInt literals cannot be represented in JSON Schema"))
          return;
        vals.push(Number(val));
      } else {
        vals.push(val);
      }
    }
    if (vals.length === 0) ;
    else if (vals.length === 1) {
      const val = vals[0];
      json2.type = val === null ? "null" : typeof val;
      if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
        json2.enum = [val];
      } else {
        json2.const = val;
      }
    } else {
      if (vals.every((v) => typeof v === "number"))
        json2.type = "number";
      if (vals.every((v) => typeof v === "string"))
        json2.type = "string";
      if (vals.every((v) => typeof v === "boolean"))
        json2.type = "boolean";
      if (vals.every((v) => v === null))
        json2.type = "null";
      json2.enum = vals;
    }
  };
  const customProcessor = (schema, ctx, json2, params) => {
    handleUnrepresentable(schema, ctx, json2, params, "Custom types cannot be represented in JSON Schema");
  };
  const transformProcessor = (schema, ctx, json2, params) => {
    handleUnrepresentable(schema, ctx, json2, params, "Transforms cannot be represented in JSON Schema");
  };
  const arrayProcessor = (schema, ctx, _json, params) => {
    const json2 = _json;
    const def = schema._zod.def;
    const { minimum, maximum } = aggregateChecks(schema);
    if (typeof minimum === "number")
      json2.minItems = minimum;
    if (typeof maximum === "number")
      json2.maxItems = maximum;
    json2.type = "array";
    json2.items = processSchema(def.element, ctx, {
      ...params,
      path: [...params.path, "items"]
    });
  };
  function inputOptin(schema) {
    const def = schema._zod.def;
    if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) {
      return inputOptin(def.out);
    }
    if (def.type === "catch") {
      return inputOptin(def.innerType);
    }
    return schema._zod.optin;
  }
  const objectProcessor = (schema, ctx, _json, params) => {
    const json2 = _json;
    const def = schema._zod.def;
    const shape = def.shape;
    const symbolKeys = Object.getOwnPropertySymbols(shape);
    if (symbolKeys.length && handleUnrepresentable(schema, ctx, json2, params, "Symbol keys cannot be represented in JSON Schema")) {
      return;
    }
    json2.type = "object";
    json2.properties = {};
    for (const key in shape) {
      assignProp(json2.properties, key, processSchema(shape[key], ctx, {
        ...params,
        path: [...params.path, "properties", key]
      }));
    }
    const requiredKeys = [];
    for (const key of Object.keys(shape)) {
      const field = def.shape[key];
      if (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) {
        requiredKeys.push(key);
      }
    }
    if (requiredKeys.length > 0) {
      json2.required = requiredKeys;
    }
    if (def.catchall?._zod.def.type === "never") {
      json2.additionalProperties = false;
    } else if (!def.catchall) {
      if (ctx.io === "output")
        json2.additionalProperties = false;
    } else if (def.catchall) {
      json2.additionalProperties = processSchema(def.catchall, ctx, {
        ...params,
        path: [...params.path, "additionalProperties"]
      });
    }
  };
  const unionProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    const isExclusive = def.inclusive === false;
    const options = def.options.map((x, i) => processSchema(x, ctx, {
      ...params,
      path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
    }));
    if (isExclusive) {
      json2.oneOf = options;
    } else {
      json2.anyOf = options;
    }
  };
  const intersectionProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    const a = processSchema(def.left, ctx, {
      ...params,
      path: [...params.path, "allOf", 0]
    });
    const b = processSchema(def.right, ctx, {
      ...params,
      path: [...params.path, "allOf", 1]
    });
    const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
    const allOf = [
      ...isSimpleIntersection(a) ? a.allOf : [a],
      ...isSimpleIntersection(b) ? b.allOf : [b]
    ];
    json2.allOf = allOf;
    ctx.intersections.push(allOf);
  };
  const tupleProcessor = (schema, ctx, _json, params) => {
    const json2 = _json;
    const def = schema._zod.def;
    json2.type = "array";
    const prefixPath = ctx.target === "draft-2020-12" ? "prefixItems" : "items";
    const restPath = ctx.target === "draft-2020-12" ? "items" : ctx.target === "openapi-3.0" ? "items" : "additionalItems";
    const prefixItems = def.items.map((x, i) => processSchema(x, ctx, {
      ...params,
      path: [...params.path, prefixPath, i]
    }));
    const rest = def.rest ? processSchema(def.rest, ctx, {
      ...params,
      path: [...params.path, restPath, ...ctx.target === "openapi-3.0" ? [def.items.length] : []]
    }) : null;
    let minItems = def.items.length;
    while (minItems > 0) {
      const item = def.items[minItems - 1];
      const optional2 = ctx.io === "input" ? inputOptin(item) !== void 0 : item._zod.optout === "optional";
      if (!optional2)
        break;
      minItems--;
    }
    const maxItems = def.items.length;
    const isClosed = !def.rest;
    if (ctx.target === "draft-2020-12") {
      json2.prefixItems = prefixItems;
      if (isClosed) {
        json2.items = false;
      } else if (rest) {
        json2.items = rest;
      }
      if (minItems > 0)
        json2.minItems = minItems;
      if (isClosed)
        json2.maxItems = maxItems;
    } else if (ctx.target === "openapi-3.0") {
      json2.items = {
        anyOf: prefixItems
      };
      if (rest) {
        json2.items.anyOf.push(rest);
      }
      if (minItems > 0)
        json2.minItems = minItems;
      if (isClosed)
        json2.maxItems = maxItems;
    } else {
      json2.items = prefixItems;
      if (isClosed) {
        json2.additionalItems = false;
      } else if (rest) {
        json2.additionalItems = rest;
      }
      if (minItems > 0)
        json2.minItems = minItems;
      if (isClosed)
        json2.maxItems = maxItems;
    }
    const { minimum, maximum } = aggregateChecks(schema);
    if (typeof minimum === "number")
      json2.minItems = minimum;
    if (typeof maximum === "number")
      json2.maxItems = maximum;
  };
  function stringifyKeyNames(bySchema, json2, visited) {
    if (json2.$ref) {
      if (visited.has(json2))
        return json2;
      visited.add(json2);
      const def = bySchema.get(json2)?.def;
      if (!def)
        return json2;
      const inlined = stringifyKeyNames(bySchema, def, visited);
      return inlined === def ? json2 : inlined;
    }
    for (const keyword of ["anyOf", "oneOf"]) {
      const branches = json2[keyword];
      if (!Array.isArray(branches))
        continue;
      const mapped = branches.map((branch) => stringifyKeyNames(bySchema, branch, visited));
      if (mapped.some((branch, i) => branch !== branches[i]))
        json2 = { ...json2, [keyword]: mapped };
    }
    const types = Array.isArray(json2.type) ? json2.type : [json2.type];
    const numericType = !types.includes("string") && types.some((t) => t === "number" || t === "integer");
    const values = json2.enum ?? (json2.const !== void 0 ? [json2.const] : void 0);
    if (!numericType && !values?.some((v) => typeof v === "number"))
      return json2;
    const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, format, id, ...rest } = json2;
    if (rest.enum)
      rest.enum = rest.enum.map((v) => typeof v === "number" ? String(v) : v);
    else if (typeof rest.const === "number")
      rest.const = String(rest.const);
    if (!numericType)
      return rest;
    rest.type = "string";
    if (!values)
      rest.pattern = (types.includes("number") ? number$1 : integer).source;
    return rest;
  }
  const pendingRecords = /* @__PURE__ */ new WeakMap();
  function rewriteKeyNames(ctx) {
    const bySchema = /* @__PURE__ */ new Map();
    for (const entry of ctx.seen.values()) {
      if (entry.def && !bySchema.has(entry.schema))
        bySchema.set(entry.schema, entry);
    }
    const rewrites = /* @__PURE__ */ new Map();
    for (const record2 of pendingRecords.get(ctx) ?? []) {
      const seen = ctx.seen.get(record2);
      const names = (seen?.def ?? seen?.schema)?.propertyNames;
      if (!names || names === true || rewrites.has(names))
        continue;
      const rewritten = stringifyKeyNames(bySchema, names, /* @__PURE__ */ new Set());
      if (rewritten !== names)
        rewrites.set(names, rewritten);
    }
    if (!rewrites.size)
      return;
    for (const entry of ctx.seen.values()) {
      for (const carrier of [entry.schema, entry.def]) {
        const rewritten = carrier && rewrites.get(carrier.propertyNames);
        if (rewritten)
          carrier.propertyNames = rewritten;
      }
    }
  }
  const recordProcessor = (schema, ctx, _json, params) => {
    const json2 = _json;
    const def = schema._zod.def;
    json2.type = "object";
    const keyType = def.keyType;
    const patterns = aggregateChecks(keyType).patterns;
    if (def.mode === "loose" && patterns && patterns.size > 0) {
      const valueSchema = processSchema(def.valueType, ctx, {
        ...params,
        path: [...params.path, "patternProperties", "*"]
      });
      json2.patternProperties = {};
      for (const pattern of patterns) {
        assignProp(json2.patternProperties, exactPattern(pattern).source, valueSchema);
      }
    } else {
      if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
        json2.propertyNames = processSchema(def.keyType, ctx, {
          ...params,
          path: [...params.path, "propertyNames"]
        });
        let pending = pendingRecords.get(ctx);
        if (!pending) {
          pending = [];
          pendingRecords.set(ctx, pending);
          ctx.deferred.push(() => rewriteKeyNames(ctx));
        }
        pending.push(schema);
      }
      json2.additionalProperties = processSchema(def.valueType, ctx, {
        ...params,
        path: [...params.path, "additionalProperties"]
      });
    }
    const keyValues = keyType._zod.values;
    const omittableOnInput = ctx.io === "input" && inputOptin(def.valueType) !== void 0;
    if (keyValues && !def.partial && !omittableOnInput) {
      const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
      if (validKeyValues.length > 0) {
        json2.required = validKeyValues.map(String);
      }
    }
  };
  const nullableProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    const inner = processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    if (ctx.target === "openapi-3.0") {
      seen.ref = def.innerType;
      json2.nullable = true;
    } else {
      json2.anyOf = [inner, { type: "null" }];
    }
  };
  const nonoptionalProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
  };
  const UNREPRESENTABLE_DEFAULT = /* @__PURE__ */ Symbol();
  function serializeDefaultValue(value, schema, ctx, json2, params) {
    let unrepresentable = false;
    const serialized = JSON.stringify(value, (_, val) => {
      if (typeof val !== "bigint")
        return val;
      unrepresentable = true;
      return null;
    });
    if (!unrepresentable)
      return JSON.parse(serialized);
    handleUnrepresentable(schema, ctx, json2, params, "BigInt defaults cannot be represented in JSON Schema");
    return UNREPRESENTABLE_DEFAULT;
  }
  const defaultProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    const value = serializeDefaultValue(def.defaultValue, schema, ctx, json2, params);
    if (value !== UNREPRESENTABLE_DEFAULT)
      json2.default = value;
  };
  const prefaultProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    if (ctx.io !== "input")
      return;
    const value = serializeDefaultValue(def.defaultValue, schema, ctx, json2, params);
    if (value !== UNREPRESENTABLE_DEFAULT)
      json2._prefault = value;
  };
  const catchProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    let catchValue;
    try {
      catchValue = def.catchValue(void 0);
    } catch {
      handleUnrepresentable(schema, ctx, json2, params, "Dynamic catch values are not supported in JSON Schema");
      return;
    }
    json2.default = catchValue;
  };
  const pipeProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    const inIsTransform = def.in._zod.traits.has("$ZodTransform");
    const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
    processSchema(innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = innerType;
  };
  const readonlyProcessor = (schema, ctx, json2, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    json2.readOnly = true;
  };
  const optionalProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
  };
  const lazyProcessor = (schema, ctx, _json, params) => {
    const innerType = schema._zod.innerType;
    processSchema(innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = innerType;
  };
  const _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
  function _lazyMethod(proto, key, make) {
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const value = make(this);
        Object.defineProperty(this, key, { value, configurable: true, writable: true });
        return value;
      },
      set(value) {
        Object.defineProperty(this, key, { value, configurable: true, writable: true });
      }
    });
  }
  const initializer = (inst, issues) => {
    $ZodError.init(inst, issues);
    inst.name = "ZodError";
    const proto = Object.getPrototypeOf(inst);
    if (_installedErrorProtos.has(proto))
      return;
    _installedErrorProtos.add(proto);
    _lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
    _lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
    _lazyMethod(proto, "addIssue", (self) => (issue2) => {
      self.issues.push(issue2);
      self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
    });
    _lazyMethod(proto, "addIssues", (self) => (issues2) => {
      self.issues.push(...issues2);
      self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
    });
    Object.defineProperty(proto, "isEmpty", {
      configurable: true,
      enumerable: false,
      get() {
        return this.issues.length === 0;
      }
    });
  };
  const ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer, void 0, {
    Parent: Error
  });
  const parse = /* @__PURE__ */ _parse(ZodRealError);
  const parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
  const safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
  const safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
  const encode = /* @__PURE__ */ _encode(ZodRealError);
  const decode = /* @__PURE__ */ _decode(ZodRealError);
  const encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
  const decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
  const safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
  const safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
  const safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
  const safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
  function _ensureDefaultLocale() {
    if (!globalConfig.localeError)
      config(en());
  }
  function _ensureDefaultMemoizer() {
    if (!globalConfig.memoizer)
      config({ memoizer: memoizer() });
  }
  const ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
    _ensureDefaultLocale();
    $ZodType.init(inst, def);
    inst.def = def;
    inst.type = def.type;
    return inst;
  }, {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(/* @__PURE__ */ _overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(void 0).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn, ...args) {
      return args.length === 0 ? fn(this) : fn(this, ...args);
    },
    // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
    get "~standard"() {
      return hide(this, "~standard", {
        ...standardProps(this),
        jsonSchema: {
          input: createStandardJSONSchemaMethod(this, "input"),
          output: createStandardJSONSchemaMethod(this, "output")
        }
      });
    },
    set "~standard"(value) {
      own(this, "~standard", value);
    },
    parse: function _parse2(data, params) {
      return parse(this, data, params, { callee: _parse2 });
    },
    parseAsync: async function _parseAsync2(data, params) {
      return await parseAsync(this, data, params, { callee: _parseAsync2 });
    },
    safeParse(data, params) {
      return safeParse(this, data, params);
    },
    async safeParseAsync(data, params) {
      return safeParseAsync(this, data, params);
    },
    // `spa` is an alias: same function object as `safeParseAsync`, as before.
    get spa() {
      return this?.safeParseAsync;
    },
    set spa(value) {
      own(this, "spa", value);
    },
    validate(data, params) {
      return validate(this, data, params);
    },
    validateAsync(data, params) {
      return validateAsync$1(this, data, params);
    },
    encode: function _encode2(data, params) {
      return encode(this, data, params, { callee: _encode2 });
    },
    decode: function _decode2(data, params) {
      return decode(this, data, params, { callee: _decode2 });
    },
    encodeAsync: async function _encodeAsync2(data, params) {
      return await encodeAsync(this, data, params, { callee: _encodeAsync2 });
    },
    decodeAsync: async function _decodeAsync2(data, params) {
      return await decodeAsync(this, data, params, { callee: _decodeAsync2 });
    },
    safeEncode(data, params) {
      return safeEncode(this, data, params);
    },
    safeDecode(data, params) {
      return safeDecode(this, data, params);
    },
    async safeEncodeAsync(data, params) {
      return safeEncodeAsync(this, data, params);
    },
    async safeDecodeAsync(data, params) {
      return safeDecodeAsync(this, data, params);
    },
    toJSONSchema(params) {
      return createToJSONSchemaMethod(this, {})(params);
    },
    // Reads through to the registry on every access, so it must not cache.
    get description() {
      return globalRegistry.get(this)?.description;
    },
    // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
    get _def() {
      return this._zod.def;
    }
  });
  const _ZodString = /* @__PURE__ */ $constructor(
    "_ZodString",
    (inst, def) => {
      $ZodString.init(inst, def);
      ZodType.init(inst, def);
      inst._zod.processJSONSchema = (ctx, json2, params) => stringProcessor(inst, ctx, json2);
    },
    /* @__PURE__ */ derived({
      format: (inst) => aggregateChecks(inst).format ?? null,
      minLength: (inst) => aggregateChecks(inst).minimum ?? null,
      maxLength: (inst) => aggregateChecks(inst).maximum ?? null
    }, {
      regex(...args) {
        return this.check(/* @__PURE__ */ _regex(...args));
      },
      includes(...args) {
        return this.check(/* @__PURE__ */ _includes(...args));
      },
      startsWith(...args) {
        return this.check(/* @__PURE__ */ _startsWith(...args));
      },
      endsWith(...args) {
        return this.check(/* @__PURE__ */ _endsWith(...args));
      },
      min(...args) {
        return this.check(/* @__PURE__ */ _minLength(...args));
      },
      max(...args) {
        return this.check(/* @__PURE__ */ _maxLength(...args));
      },
      length(...args) {
        return this.check(/* @__PURE__ */ _length(...args));
      },
      nonempty(...args) {
        return this.check(/* @__PURE__ */ _minLength(1, ...args));
      },
      lowercase(params) {
        return this.check(/* @__PURE__ */ _lowercase(params));
      },
      uppercase(params) {
        return this.check(/* @__PURE__ */ _uppercase(params));
      },
      trim() {
        return this.check(/* @__PURE__ */ _trim());
      },
      normalize(...args) {
        return this.check(/* @__PURE__ */ _normalize(...args));
      },
      toLowerCase() {
        return this.check(/* @__PURE__ */ _toLowerCase());
      },
      toUpperCase() {
        return this.check(/* @__PURE__ */ _toUpperCase());
      },
      slugify() {
        return this.check(/* @__PURE__ */ _slugify());
      }
    })
  );
  const ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
    $ZodString.init(inst, def);
    _ZodString.init(inst, def);
  }, {
    email(params) {
      return this.check(/* @__PURE__ */ _email(ZodEmail, params));
    },
    url(params) {
      return this.check(/* @__PURE__ */ _url(ZodURL, params));
    },
    jwt(params) {
      return this.check(/* @__PURE__ */ _jwt(ZodJWT, params));
    },
    emoji(params) {
      return this.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
    },
    guid(params) {
      return this.check(/* @__PURE__ */ _guid(ZodGUID, params));
    },
    uuid(params) {
      return this.check(/* @__PURE__ */ _uuid(ZodUUID, params));
    },
    uuidv4(params) {
      return this.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
    },
    uuidv6(params) {
      return this.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
    },
    uuidv7(params) {
      return this.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
    },
    nanoid(params) {
      return this.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
    },
    cuid(params) {
      return this.check(/* @__PURE__ */ _cuid(ZodCUID, params));
    },
    cuid2(params) {
      return this.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
    },
    ulid(params) {
      return this.check(/* @__PURE__ */ _ulid(ZodULID, params));
    },
    base64(params) {
      return this.check(/* @__PURE__ */ _base64(ZodBase64, params));
    },
    base64url(params) {
      return this.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
    },
    xid(params) {
      return this.check(/* @__PURE__ */ _xid(ZodXID, params));
    },
    ksuid(params) {
      return this.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
    },
    ipv4(params) {
      return this.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
    },
    ipv6(params) {
      return this.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
    },
    cidrv4(params) {
      return this.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
    },
    cidrv6(params) {
      return this.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
    },
    e164(params) {
      return this.check(/* @__PURE__ */ _e164(ZodE164, params));
    },
    datetime(params) {
      return this.check(/* @__PURE__ */ _isoDateTime(ZodISODateTime, params));
    },
    date(params) {
      return this.check(/* @__PURE__ */ _isoDate(ZodISODate, params));
    },
    time(params) {
      return this.check(/* @__PURE__ */ _isoTime(ZodISOTime, params));
    },
    duration(params) {
      return this.check(/* @__PURE__ */ _isoDuration(ZodISODuration, params));
    }
  });
  function string(params) {
    return /* @__PURE__ */ _string(ZodString, params);
  }
  const ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    _ZodString.init(inst, def);
  });
  const ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
    $ZodISODateTime.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
    $ZodISODate.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
    $ZodISOTime.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
    $ZodISODuration.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
    $ZodEmail.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
    $ZodGUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
    $ZodUUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  function uuid(params) {
    return /* @__PURE__ */ _uuid(ZodUUID, params);
  }
  const ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
    $ZodURL.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
    $ZodEmoji.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
    $ZodNanoID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
    $ZodCUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
    $ZodCUID2.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
    $ZodULID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
    $ZodXID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
    $ZodKSUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
    $ZodIPv4.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
    $ZodIPv6.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
    $ZodCIDRv4.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
    $ZodCIDRv6.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
    $ZodBase64.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
    $ZodBase64URL.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
    $ZodE164.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
    $ZodJWT.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodNumber = /* @__PURE__ */ $constructor(
    "ZodNumber",
    (inst, def) => {
      $ZodNumber.init(inst, def);
      ZodType.init(inst, def);
      inst._zod.processJSONSchema = (ctx, json2, params) => numberProcessor(inst, ctx, json2, params);
      inst.isFinite = true;
    },
    /* @__PURE__ */ derived({
      minValue: (inst) => {
        const { minimum, exclusiveMinimum } = aggregateChecks(inst);
        return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
      },
      maxValue: (inst) => {
        const { maximum, exclusiveMaximum } = aggregateChecks(inst);
        return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
      },
      isInt: (inst) => {
        const { isInt, multipleOf } = aggregateChecks(inst);
        return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
      },
      format: (inst) => aggregateChecks(inst).format ?? null
    }, {
      gt(value, params) {
        return this.check(/* @__PURE__ */ _gt(value, params));
      },
      gte(value, params) {
        return this.check(/* @__PURE__ */ _gte(value, params));
      },
      min(value, params) {
        return this.check(/* @__PURE__ */ _gte(value, params));
      },
      lt(value, params) {
        return this.check(/* @__PURE__ */ _lt(value, params));
      },
      lte(value, params) {
        return this.check(/* @__PURE__ */ _lte(value, params));
      },
      max(value, params) {
        return this.check(/* @__PURE__ */ _lte(value, params));
      },
      int(params) {
        return this.check(int(params));
      },
      safe(params) {
        return this.check(int(params));
      },
      positive(params) {
        return this.check(/* @__PURE__ */ _gt(0, params));
      },
      nonnegative(params) {
        return this.check(/* @__PURE__ */ _gte(0, params));
      },
      negative(params) {
        return this.check(/* @__PURE__ */ _lt(0, params));
      },
      nonpositive(params) {
        return this.check(/* @__PURE__ */ _lte(0, params));
      },
      multipleOf(value, params) {
        return this.check(/* @__PURE__ */ _multipleOf(value, params));
      },
      step(value, params) {
        return this.check(/* @__PURE__ */ _multipleOf(value, params));
      },
      finite() {
        return this;
      }
    })
  );
  function number(params) {
    return /* @__PURE__ */ _number(ZodNumber, params);
  }
  const ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
    $ZodNumberFormat.init(inst, def);
    ZodNumber.init(inst, def);
  });
  function int(params) {
    return /* @__PURE__ */ _int(ZodNumberFormat, params);
  }
  const ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
    $ZodBoolean.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => booleanProcessor(inst, ctx, json2);
  });
  function boolean(params) {
    return /* @__PURE__ */ _boolean(ZodBoolean, params);
  }
  const ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
    $ZodNull.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => nullProcessor(inst, ctx, json2);
  });
  function _null(params) {
    return /* @__PURE__ */ _null$1(ZodNull, params);
  }
  const ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
    $ZodUnknown.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => unknownProcessor();
  });
  function unknown() {
    return /* @__PURE__ */ _unknown(ZodUnknown);
  }
  const ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
    $ZodNever.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => neverProcessor(inst, ctx, json2);
  });
  function never(params) {
    return /* @__PURE__ */ _never(ZodNever, params);
  }
  const ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodArray.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => arrayProcessor(inst, ctx, json2, params);
    inst.element = def.element;
  }, {
    min(n, params) {
      return this.check(/* @__PURE__ */ _minLength(n, params));
    },
    nonempty(params) {
      return this.check(/* @__PURE__ */ _minLength(1, params));
    },
    max(n, params) {
      return this.check(/* @__PURE__ */ _maxLength(n, params));
    },
    length(n, params) {
      return this.check(/* @__PURE__ */ _length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
  function array(element, params) {
    return /* @__PURE__ */ _array(ZodArray, element, params);
  }
  const ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodObjectJIT.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => objectProcessor(inst, ctx, json2, params);
    installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
  }, {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone(mergeDefs(this._zod.def, { catchall }));
    },
    passthrough() {
      return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
    },
    loose() {
      return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
    },
    strict() {
      return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
    },
    strip() {
      return this.clone(mergeDefs(this._zod.def, { catchall: void 0 }));
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    exactPartial(...args) {
      return partial(ZodExactOptional, this, args[0], "exactPartial");
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
  function object(shape, params) {
    const def = {
      type: "object",
      shape: shape ?? {},
      ...normalizeParams(params)
    };
    return new ZodObject(def);
  }
  function strictObject(shape, params) {
    return new ZodObject({
      type: "object",
      shape,
      catchall: never(),
      ...normalizeParams(params)
    });
  }
  const ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
    $ZodUnion.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => unionProcessor(inst, ctx, json2, params);
    inst.options = def.options;
  });
  function union(options, params) {
    return new ZodUnion({
      type: "union",
      options,
      ...normalizeParams(params)
    });
  }
  const ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
    ZodUnion.init(inst, def);
    $ZodDiscriminatedUnion.init(inst, def);
  });
  function discriminatedUnion(discriminator, options, params) {
    return new ZodDiscriminatedUnion({
      type: "union",
      options,
      discriminator,
      ...normalizeParams(params)
    });
  }
  const ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
    $ZodIntersection.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => intersectionProcessor(inst, ctx, json2, params);
  });
  function intersection(left, right) {
    return new ZodIntersection({
      type: "intersection",
      left,
      right
    });
  }
  const ZodTuple = /* @__PURE__ */ $constructor("ZodTuple", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodTuple.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => tupleProcessor(inst, ctx, json2, params);
  }, {
    rest(rest) {
      return this.clone({
        ...this._zod.def,
        rest
      });
    },
    partial() {
      const def = this._zod.def;
      if (def.checks?.length)
        throw new Error(".partial() cannot be used on tuple schemas containing refinements");
      return this.clone({
        ...def,
        items: def.items.map((item) => new ZodOptional({ type: "optional", innerType: item }))
      });
    }
  });
  function tuple(items, _paramsOrRest, _params) {
    const hasRest = _paramsOrRest instanceof $ZodType;
    const params = hasRest ? _params : _paramsOrRest;
    const rest = hasRest ? _paramsOrRest : null;
    return new ZodTuple({
      type: "tuple",
      items,
      rest,
      ...normalizeParams(params)
    });
  }
  const ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodRecord.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => recordProcessor(inst, ctx, json2, params);
    inst.keyType = def.keyType;
    inst.valueType = def.valueType;
  });
  function record(keyType, valueType, params) {
    if (!valueType || !valueType._zod) {
      return new ZodRecord({
        type: "record",
        keyType: string(),
        valueType: keyType,
        ...normalizeParams(valueType)
      });
    }
    return new ZodRecord({
      type: "record",
      keyType,
      valueType,
      ...normalizeParams(params)
    });
  }
  function partialRecord(keyType, valueType, params) {
    return new ZodRecord({
      type: "record",
      keyType,
      valueType,
      ...normalizeParams(params),
      partial: true
    });
  }
  const ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
    $ZodEnum.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => enumProcessor(inst, ctx, json2);
    inst.enum = def.entries;
    inst.options = [...inst._zod.values];
    const keys = new Set(Object.keys(def.entries));
    inst.extract = (values, params) => {
      const newEntries = {};
      for (const value of values) {
        if (keys.has(value)) {
          newEntries[value] = def.entries[value];
        } else
          throw new Error(`Key ${value} not found in enum`);
      }
      return new ZodEnum({
        ...def,
        checks: [],
        ...normalizeParams(params),
        entries: newEntries
      });
    };
    inst.exclude = (values, params) => {
      const newEntries = { ...def.entries };
      for (const value of values) {
        if (keys.has(value)) {
          delete newEntries[value];
        } else
          throw new Error(`Key ${value} not found in enum`);
      }
      return new ZodEnum({
        ...def,
        checks: [],
        ...normalizeParams(params),
        entries: newEntries
      });
    };
  });
  function _enum(values, params) {
    const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
    return new ZodEnum({
      type: "enum",
      entries,
      ...normalizeParams(params)
    });
  }
  const ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
    $ZodLiteral.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => literalProcessor(inst, ctx, json2, params);
    inst.values = new Set(def.values);
    Object.defineProperty(inst, "value", {
      get() {
        if (def.values.length > 1) {
          throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
        }
        return def.values[0];
      }
    });
  });
  function literal(value, params) {
    return new ZodLiteral({
      type: "literal",
      values: Array.isArray(value) ? value : [value],
      ...normalizeParams(params)
    });
  }
  const ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodTransform.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => transformProcessor(inst, ctx, json2, params);
    inst._zod.parse = (payload, _ctx) => {
      if (_ctx.direction === "backward") {
        throw new $ZodEncodeError(inst.constructor.name);
      }
      payload.addIssue = (issue$1) => {
        if (typeof issue$1 === "string") {
          payload.issues.push(issue(issue$1, payload.value, def));
        } else {
          const _issue = issue$1;
          if (_issue.fatal)
            _issue.continue = false;
          _issue.code ?? (_issue.code = "custom");
          if (!("input" in _issue))
            _issue.input = payload.value;
          _issue.inst ?? (_issue.inst = inst);
          payload.issues.push(issue(_issue));
        }
      };
      const output = def.transform(payload.value, payload);
      if (output instanceof Promise) {
        return output.then((output2) => {
          payload.value = output2;
          return payload;
        });
      }
      payload.value = output;
      return payload;
    };
  });
  function transform(fn) {
    return new ZodTransform({
      type: "transform",
      transform: fn
    });
  }
  const ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
    $ZodOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => optionalProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function optional(innerType) {
    return new ZodOptional({
      type: "optional",
      innerType
    });
  }
  const ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
    $ZodExactOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => optionalProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function exactOptional(innerType) {
    return new ZodExactOptional({
      type: "optional",
      innerType
    });
  }
  const ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
    $ZodNullable.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => nullableProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function nullable(innerType) {
    return new ZodNullable({
      type: "nullable",
      innerType
    });
  }
  const ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
    $ZodDefault.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => defaultProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
    inst.removeDefault = inst.unwrap;
  });
  function _default(innerType, defaultValue) {
    return new ZodDefault({
      type: "default",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
      }
    });
  }
  const ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
    $ZodPrefault.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => prefaultProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function prefault(innerType, defaultValue) {
    return new ZodPrefault({
      type: "prefault",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
      }
    });
  }
  const ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
    $ZodNonOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => nonoptionalProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function nonoptional(innerType, params) {
    return new ZodNonOptional({
      type: "nonoptional",
      innerType,
      ...normalizeParams(params)
    });
  }
  const ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
    $ZodCatch.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => catchProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
    inst.removeCatch = inst.unwrap;
  });
  function _catch(innerType, catchValue) {
    return new ZodCatch({
      type: "catch",
      innerType,
      catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
    });
  }
  const ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
    $ZodPipe.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => pipeProcessor(inst, ctx, json2, params);
    inst.in = def.in;
    inst.out = def.out;
  });
  function pipe(in_, out) {
    return new ZodPipe({
      type: "pipe",
      in: in_,
      out
      // ...util.normalizeParams(params),
    });
  }
  const ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
    $ZodReadonly.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => readonlyProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function readonly(innerType) {
    return new ZodReadonly({
      type: "readonly",
      innerType
    });
  }
  const ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
    $ZodLazy.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => lazyProcessor(inst, ctx, json2, params);
    inst.unwrap = () => inst._zod.def.getter();
  });
  function lazy(getter) {
    return new ZodLazy({
      type: "lazy",
      getter
    });
  }
  const ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
    $ZodCustom.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json2, params) => customProcessor(inst, ctx, json2, params);
  });
  function refine(fn, _params = {}) {
    return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
  }
  function superRefine(fn, params) {
    return /* @__PURE__ */ _superRefine(fn, params);
  }
  const ZodInstanceOf = /* @__PURE__ */ $constructor("ZodInstanceOf", (inst, def) => {
    ZodCustom.init(inst, def);
  }, {
    properties(shape, params) {
      return this.check(/* @__PURE__ */ _properties(shape, params));
    }
  });
  function _instanceof(cls, params = {}) {
    const inst = new ZodInstanceOf({
      type: "custom",
      check: "custom",
      fn: (data) => data instanceof cls,
      abort: true,
      ...normalizeParams(params)
    });
    inst._zod.bag.Class = cls;
    inst._zod.check = (payload) => {
      if (!(payload.value instanceof cls)) {
        payload.issues.push({
          code: "invalid_type",
          expected: cls.name,
          input: payload.value,
          inst,
          path: [...inst._zod.def.path ?? []]
        });
      }
    };
    return inst;
  }
  function json(params) {
    const jsonSchema = lazy(() => {
      return union([string(params), number(), boolean(), _null(), array(jsonSchema), record(string(), jsonSchema)]);
    });
    return jsonSchema;
  }
  function datetime(params) {
    return /* @__PURE__ */ _isoDateTime(ZodISODateTime, params);
  }
  function formatNumber(value, options) {
    return value.toLocaleString(languageLocale(), options);
  }
  function formatUsd(amount, fractionDigits) {
    const digits = fractionDigits ?? (Number.isInteger(amount) ? 0 : 2);
    return amount.toLocaleString(languageLocale(), {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }
  function formatDate(at, options) {
    return new Date(at).toLocaleDateString(regionalLocale(), options);
  }
  function formatTime(at, options) {
    return new Date(at).toLocaleTimeString(regionalLocale(), options);
  }
  function formatDateTime(at, options) {
    return new Date(at).toLocaleString(regionalLocale(), options);
  }
  function formatLanguageDate(at, options) {
    return new Date(at).toLocaleDateString(languageLocale(), options);
  }
  const SERVED_LOCALE = "en-US";
  const pluralRules = /* @__PURE__ */ new Map();
  function pluralCategory(count, locale = languageFormatTag(currentLanguage())) {
    let rules = pluralRules.get(locale);
    if (!rules) {
      rules = new Intl.PluralRules(locale);
      pluralRules.set(locale, rules);
    }
    return rules.select(count);
  }
  function formatList(items, join = "and") {
    if (currentLanguage() !== SOURCE_LANGUAGE) {
      const type = join === "and" ? "conjunction" : "disjunction";
      return new Intl.ListFormat(languageLocale(), { style: "long", type }).format(items);
    }
    if (items.length <= 1) return items.join("");
    return `${items.slice(0, -1).join(", ")} ${join} ${items.at(-1)}`;
  }
  const loaded = /* @__PURE__ */ new Map();
  function translated(tag) {
    return loaded.get(tag);
  }
  function accountsAntigravityLinkFaq() {
    const translation = translated(currentLanguage())?.accountsAntigravityLinkFaq;
    if (typeof translation === "string") return translation;
    return `Google's FAQ`;
  }
  function accountsAntigravityLinkReply() {
    const translation = translated(currentLanguage())?.accountsAntigravityLinkReply;
    if (typeof translation === "string") return translation;
    return `Google's reply on issue 2065`;
  }
  function accountsAntigravityLinkTerms() {
    const translation = translated(currentLanguage())?.accountsAntigravityLinkTerms;
    if (typeof translation === "string") return translation;
    return `Google's terms`;
  }
  function accountsAntigravityNotNow() {
    const translation = translated(currentLanguage())?.accountsAntigravityNotNow;
    if (typeof translation === "string") return translation;
    return `Not now`;
  }
  function accountsAntigravitySignInGo() {
    const translation = translated(currentLanguage())?.accountsAntigravitySignInGo;
    if (typeof translation === "string") return translation;
    return `Sign in with Google`;
  }
  function accountsAntigravityWarningAllowed() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningAllowed;
    if (typeof translation === "string") return translation;
    return `Google's terms allow other apps to run Antigravity unchanged, for example as a subagent, which is how Infinitary uses it.`;
  }
  function accountsAntigravityWarningClaude() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningClaude;
    if (typeof translation === "string") return translation;
    return `Claude models your plan offers start in Not in use, so crewmates spend your plan's Claude allowance only after you place one in a level in Settings.`;
  }
  function accountsAntigravityWarningCrewOnly() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningCrewOnly;
    if (typeof translation === "string") return translation;
    return `Only crewmates run on Antigravity, each handed a whole task, as Google's reply on its issue tracker allows. Your first mate runs on another subscription.`;
  }
  function accountsAntigravityWarningFaq() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningFaq;
    if (typeof translation === "string") return translation;
    return `Google's FAQ says the same as its terms.`;
  }
  function accountsAntigravityWarningRuns(input) {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningRuns;
    if (typeof translation === "function") return translation(input);
    const here = input.here;
    return `Crewmates run on the models your plan offers, Claude models included, through Antigravity on ${here} and your own Google sign-in.`;
  }
  function accountsAntigravityWarningSignIn() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningSignIn;
    if (typeof translation === "string") return translation;
    return `Infinitary uses the Google account Antigravity CLI is signed in to and saves no sign-in of its own, so it never sees your password or tokens.`;
  }
  function accountsAntigravityWarningSuspend() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningSuspend;
    if (typeof translation === "string") return translation;
    return `If Google decides a use breaks its terms, it can suspend your Antigravity access, and you can appeal. Your Google account is not affected.`;
  }
  function accountsAntigravityWarningTitle() {
    const translation = translated(currentLanguage())?.accountsAntigravityWarningTitle;
    if (typeof translation === "string") return translation;
    return `Use your Google AI plan`;
  }
  function automationDaysEveryDay() {
    const translation = translated(currentLanguage())?.automationDaysEveryDay;
    if (typeof translation === "string") return translation;
    return `Every day`;
  }
  function automationDaysFridays() {
    const translation = translated(currentLanguage())?.automationDaysFridays;
    if (typeof translation === "string") return translation;
    return `Fridays`;
  }
  function automationDaysMondays() {
    const translation = translated(currentLanguage())?.automationDaysMondays;
    if (typeof translation === "string") return translation;
    return `Mondays`;
  }
  function automationDaysSaturdays() {
    const translation = translated(currentLanguage())?.automationDaysSaturdays;
    if (typeof translation === "string") return translation;
    return `Saturdays`;
  }
  function automationDaysSundays() {
    const translation = translated(currentLanguage())?.automationDaysSundays;
    if (typeof translation === "string") return translation;
    return `Sundays`;
  }
  function automationDaysThursdays() {
    const translation = translated(currentLanguage())?.automationDaysThursdays;
    if (typeof translation === "string") return translation;
    return `Thursdays`;
  }
  function automationDaysTuesdays() {
    const translation = translated(currentLanguage())?.automationDaysTuesdays;
    if (typeof translation === "string") return translation;
    return `Tuesdays`;
  }
  function automationDaysWednesdays() {
    const translation = translated(currentLanguage())?.automationDaysWednesdays;
    if (typeof translation === "string") return translation;
    return `Wednesdays`;
  }
  function automationDaysWeekdays() {
    const translation = translated(currentLanguage())?.automationDaysWeekdays;
    if (typeof translation === "string") return translation;
    return `Weekdays`;
  }
  function automationDaysWeekends() {
    const translation = translated(currentLanguage())?.automationDaysWeekends;
    if (typeof translation === "string") return translation;
    return `Weekends`;
  }
  function automationEventsSkipped() {
    const translation = translated(currentLanguage())?.automationEventsSkipped;
    if (typeof translation === "string") return translation;
    return `Events skipped`;
  }
  function automationLooksFailing(input) {
    const translation = translated(currentLanguage())?.automationLooksFailing;
    if (typeof translation === "function") return translation(input);
    const since = input.since;
    return `Every look for new events has failed since ${since}, so nothing new reaches your first mate. It runs again by itself once a look works.`;
  }
  function automationLooksFailingAnswer(input) {
    const translation = translated(currentLanguage())?.automationLooksFailingAnswer;
    if (typeof translation === "function") return translation(input);
    const reason = input.reason;
    return `The newest answer: ${reason}`;
  }
  function automationRunAlsoSkipped(input) {
    const translation = translated(currentLanguage())?.automationRunAlsoSkipped;
    if (typeof translation === "function") return translation(input);
    const count = input.count;
    return `${count} skipped`;
  }
  function automationRunSkipped(input) {
    const translation = translated(currentLanguage())?.automationRunSkipped;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const date2 = input.date;
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} event, ${date2}`;
      default:
        return `${count} events, ${date2}`;
    }
  }
  function automationRunSkippedState() {
    const translation = translated(currentLanguage())?.automationRunSkippedState;
    if (typeof translation === "string") return translation;
    return `Skipped`;
  }
  function automationScreenedNote() {
    const translation = translated(currentLanguage())?.automationScreenedNote;
    if (typeof translation === "string") return translation;
    return `Not sent to your first mate: the decision model read these events as plainly not meeting this automation's Only if condition.`;
  }
  function automationStateCompleted() {
    const translation = translated(currentLanguage())?.automationStateCompleted;
    if (typeof translation === "string") return translation;
    return `Done`;
  }
  function automationStateDraft() {
    const translation = translated(currentLanguage())?.automationStateDraft;
    if (typeof translation === "string") return translation;
    return `Draft`;
  }
  function automationStateEnabled() {
    const translation = translated(currentLanguage())?.automationStateEnabled;
    if (typeof translation === "string") return translation;
    return `Running`;
  }
  function automationStateFailing() {
    const translation = translated(currentLanguage())?.automationStateFailing;
    if (typeof translation === "string") return translation;
    return `Failing`;
  }
  function automationStatePaused() {
    const translation = translated(currentLanguage())?.automationStatePaused;
    if (typeof translation === "string") return translation;
    return `Paused`;
  }
  function automationWaitsFor() {
    const translation = translated(currentLanguage())?.automationWaitsFor;
    if (typeof translation === "string") return translation;
    return `Only if`;
  }
  function automationWaitsForNote() {
    const translation = translated(currentLanguage())?.automationWaitsForNote;
    if (typeof translation === "string") return translation;
    return `Your first mate acts only on events that meet this. While the event screen is on in Settings, an event that plainly does not meet this skips your first mate and is still listed in this automation's history.`;
  }
  function automationWhenDaily(input) {
    const translation = translated(currentLanguage())?.automationWhenDaily;
    if (typeof translation === "function") return translation(input);
    const times = input.times;
    return `Every day at ${times}`;
  }
  function automationWhenEventUnknown() {
    const translation = translated(currentLanguage())?.automationWhenEventUnknown;
    if (typeof translation === "string") return translation;
    return `When something happens in an integration not connected now`;
  }
  function automationWhenEveryHour() {
    const translation = translated(currentLanguage())?.automationWhenEveryHour;
    if (typeof translation === "string") return translation;
    return `Every hour`;
  }
  function automationWhenEveryHours(input) {
    const translation = translated(currentLanguage())?.automationWhenEveryHours;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Every ${count} hour`;
      default:
        return `Every ${count} hours`;
    }
  }
  function automationWhenEveryMinutes(input) {
    const translation = translated(currentLanguage())?.automationWhenEveryMinutes;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Every minute`;
      default:
        return `Every ${count} minutes`;
    }
  }
  function automationWhenOnce(input) {
    const translation = translated(currentLanguage())?.automationWhenOnce;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    return `Once, ${date2}`;
  }
  function automationWhenWeekly(input) {
    const translation = translated(currentLanguage())?.automationWhenWeekly;
    if (typeof translation === "function") return translation(input);
    const days = input.days;
    const times = input.times;
    return `${days} at ${times}`;
  }
  function devicesAwayRestarting() {
    const translation = translated(currentLanguage())?.devicesAwayRestarting;
    if (typeof translation === "string") return translation;
    return `restarting`;
  }
  function devicesAwayUpdating() {
    const translation = translated(currentLanguage())?.devicesAwayUpdating;
    if (typeof translation === "string") return translation;
    return `updating`;
  }
  function feedCareQuick() {
    const translation = translated(currentLanguage())?.feedCareQuick;
    if (typeof translation === "string") return translation;
    return `Quick`;
  }
  function feedCareReviewed() {
    const translation = translated(currentLanguage())?.feedCareReviewed;
    if (typeof translation === "string") return translation;
    return `Careful`;
  }
  function feedCareStandard() {
    const translation = translated(currentLanguage())?.feedCareStandard;
    if (typeof translation === "string") return translation;
    return `Default`;
  }
  function panelAllow() {
    const translation = translated(currentLanguage())?.panelAllow;
    if (typeof translation === "string") return translation;
    return `Allow`;
  }
  function placeAs(input) {
    const translation = translated(currentLanguage())?.placeAs;
    if (typeof translation === "function") return translation(input);
    const user = input.user;
    return `as ${user}`;
  }
  function placeOn(input) {
    const translation = translated(currentLanguage())?.placeOn;
    if (typeof translation === "function") return translation(input);
    const computer = input.computer;
    return `on ${computer}`;
  }
  function placeOnOther() {
    const translation = translated(currentLanguage())?.placeOnOther;
    if (typeof translation === "string") return translation;
    return `on the other computer`;
  }
  function placeOther() {
    const translation = translated(currentLanguage())?.placeOther;
    if (typeof translation === "string") return translation;
    return `The other computer`;
  }
  function placeRunningAs(input) {
    const translation = translated(currentLanguage())?.placeRunningAs;
    if (typeof translation === "function") return translation(input);
    const user = input.user;
    return `Running as ${user}`;
  }
  function projectFilesAfter() {
    const translation = translated(currentLanguage())?.projectFilesAfter;
    if (typeof translation === "string") return translation;
    return `After`;
  }
  function projectFilesApply() {
    const translation = translated(currentLanguage())?.projectFilesApply;
    if (typeof translation === "string") return translation;
    return `Apply`;
  }
  function projectFilesBefore() {
    const translation = translated(currentLanguage())?.projectFilesBefore;
    if (typeof translation === "string") return translation;
    return `Before`;
  }
  function projectFilesPending(input) {
    const translation = translated(currentLanguage())?.projectFilesPending;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    return `The file changed at ${commit} in a change you did not merge. The automation runs the text you approved until you apply this change.`;
  }
  function projectFilesPendingRemoved(input) {
    const translation = translated(currentLanguage())?.projectFilesPendingRemoved;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    return `The files were removed at ${commit} in a change you did not merge. Apply deletes the automation.`;
  }
  function projectFilesSettingFrom(input) {
    const translation = translated(currentLanguage())?.projectFilesSettingFrom;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    const path = input.path;
    return `From ${path} at ${commit}. Change that file on the default branch to change this.`;
  }
  function projectFilesSetup(input) {
    const translation = translated(currentLanguage())?.projectFilesSetup;
    if (typeof translation === "function") return translation(input);
    const json2 = input.json;
    const md = input.md;
    return `This automation comes from the repository's files. To change its name, times or prompt, change ${json2} and ${md} on the default branch.`;
  }
  function projectFilesSource(input) {
    const translation = translated(currentLanguage())?.projectFilesSource;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    const file = input.file;
    return `From ${file} at ${commit}`;
  }
  function settingsAccountsCount(input) {
    const translation = translated(currentLanguage())?.settingsAccountsCount;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} account`;
      default:
        return `${count} accounts`;
    }
  }
  function settingsAccountsWaiting(input) {
    const translation = translated(currentLanguage())?.settingsAccountsWaiting;
    if (typeof translation === "function") return translation(input);
    const accounts = input.accounts;
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${accounts} · ${count} needs a sign-in`;
      default:
        return `${accounts} · ${count} need a sign-in`;
    }
  }
  function settingsAutomationBack() {
    const translation = translated(currentLanguage())?.settingsAutomationBack;
    if (typeof translation === "string") return translation;
    return `Back`;
  }
  function settingsAutomationBroughtNote(input) {
    const translation = translated(currentLanguage())?.settingsAutomationBroughtNote;
    if (typeof translation === "function") return translation(input);
    const runbook = input.runbook;
    return `Comes with the ${runbook} runbook. To change or remove it, turn the runbook off in Settings, Runbooks.`;
  }
  function settingsAutomationCancelCleared() {
    const translation = translated(currentLanguage())?.settingsAutomationCancelCleared;
    if (typeof translation === "string") return translation;
    return `Your first mate's conversation was cleared before it read this.`;
  }
  function settingsAutomationCancelEdited() {
    const translation = translated(currentLanguage())?.settingsAutomationCancelEdited;
    if (typeof translation === "string") return translation;
    return `Taken back before your first mate read it, because the automation was changed.`;
  }
  function settingsAutomationCancelPaused() {
    const translation = translated(currentLanguage())?.settingsAutomationCancelPaused;
    if (typeof translation === "string") return translation;
    return `Taken back before your first mate read it, because the automation was paused.`;
  }
  function settingsAutomationCard(input) {
    const translation = translated(currentLanguage())?.settingsAutomationCard;
    if (typeof translation === "function") return translation(input);
    const title = input.title;
    return `Card: ${title}`;
  }
  function settingsAutomationClockHere() {
    const translation = translated(currentLanguage())?.settingsAutomationClockHere;
    if (typeof translation === "string") return translation;
    return `This computer's clock`;
  }
  function settingsAutomationClockThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationClockThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `The clock on ${where}`;
  }
  function settingsAutomationCost() {
    const translation = translated(currentLanguage())?.settingsAutomationCost;
    if (typeof translation === "string") return translation;
    return `Cost`;
  }
  function settingsAutomationCostDay(input) {
    const translation = translated(currentLanguage())?.settingsAutomationCostDay;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Runs about once a day. Each run is a first mate turn, even when nothing changed.`;
      default:
        return `Runs about ${count} times a day. Each run is a first mate turn, even when nothing changed.`;
    }
  }
  function settingsAutomationCostOnce() {
    const translation = translated(currentLanguage())?.settingsAutomationCostOnce;
    if (typeof translation === "string") return translation;
    return `Runs once, as one first mate turn.`;
  }
  function settingsAutomationCostWatch(input) {
    const translation = translated(currentLanguage())?.settingsAutomationCostWatch;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const perHour = input.perHour;
    switch (pluralCategory(input.count)) {
      case "one":
        return `Looks every minute at no cost to your plan. Each change is one first mate turn, at most ${perHour} an hour.`;
      default:
        return `Looks every ${count} minutes at no cost to your plan. Each change is one first mate turn, at most ${perHour} an hour.`;
    }
  }
  function settingsAutomationCostWeek(input) {
    const translation = translated(currentLanguage())?.settingsAutomationCostWeek;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Runs about once a week. Each run is a first mate turn, even when nothing changed.`;
      default:
        return `Runs about ${count} times a week. Each run is a first mate turn, even when nothing changed.`;
    }
  }
  function settingsAutomationDeliveryCancelled() {
    const translation = translated(currentLanguage())?.settingsAutomationDeliveryCancelled;
    if (typeof translation === "string") return translation;
    return `Cancelled`;
  }
  function settingsAutomationDeliveryHandled() {
    const translation = translated(currentLanguage())?.settingsAutomationDeliveryHandled;
    if (typeof translation === "string") return translation;
    return `Handled`;
  }
  function settingsAutomationDeliveryRetrying() {
    const translation = translated(currentLanguage())?.settingsAutomationDeliveryRetrying;
    if (typeof translation === "string") return translation;
    return `Retrying`;
  }
  function settingsAutomationDeliverySent() {
    const translation = translated(currentLanguage())?.settingsAutomationDeliverySent;
    if (typeof translation === "string") return translation;
    return `Sent`;
  }
  function settingsAutomationDeliveryWaiting() {
    const translation = translated(currentLanguage())?.settingsAutomationDeliveryWaiting;
    if (typeof translation === "string") return translation;
    return `Waiting`;
  }
  function settingsAutomationDraftNote() {
    const translation = translated(currentLanguage())?.settingsAutomationDraftNote;
    if (typeof translation === "string") return translation;
    return `A draft never runs. Choose Turn on to check it and turn it on.`;
  }
  function settingsAutomationEnable() {
    const translation = translated(currentLanguage())?.settingsAutomationEnable;
    if (typeof translation === "string") return translation;
    return `Turn on…`;
  }
  function settingsAutomationEventsPreview() {
    const translation = translated(currentLanguage())?.settingsAutomationEventsPreview;
    if (typeof translation === "string") return translation;
    return `- (a summary of each event that arrived)`;
  }
  function settingsAutomationFirstMateGets() {
    const translation = translated(currentLanguage())?.settingsAutomationFirstMateGets;
    if (typeof translation === "string") return translation;
    return `Your first mate gets`;
  }
  function settingsAutomationFri() {
    const translation = translated(currentLanguage())?.settingsAutomationFri;
    if (typeof translation === "string") return translation;
    return `Fri`;
  }
  function settingsAutomationHistory() {
    const translation = translated(currentLanguage())?.settingsAutomationHistory;
    if (typeof translation === "string") return translation;
    return `History`;
  }
  function settingsAutomationInsertEvents() {
    const translation = translated(currentLanguage())?.settingsAutomationInsertEvents;
    if (typeof translation === "string") return translation;
    return `Events`;
  }
  function settingsAutomationInsertMissedRuns() {
    const translation = translated(currentLanguage())?.settingsAutomationInsertMissedRuns;
    if (typeof translation === "string") return translation;
    return `Missed runs`;
  }
  function settingsAutomationInsertScheduledTime() {
    const translation = translated(currentLanguage())?.settingsAutomationInsertScheduledTime;
    if (typeof translation === "string") return translation;
    return `Scheduled time`;
  }
  function settingsAutomationInsertTimeZone() {
    const translation = translated(currentLanguage())?.settingsAutomationInsertTimeZone;
    if (typeof translation === "string") return translation;
    return `Time zone`;
  }
  function settingsAutomationLedTo() {
    const translation = translated(currentLanguage())?.settingsAutomationLedTo;
    if (typeof translation === "string") return translation;
    return `Led to`;
  }
  function settingsAutomationLocalTimeNote() {
    const translation = translated(currentLanguage())?.settingsAutomationLocalTimeNote;
    if (typeof translation === "string") return translation;
    return `This automation follows this computer's clock, so it moves when you travel. Pick a time zone to keep it fixed.`;
  }
  function settingsAutomationLocalTimeNoteThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationLocalTimeNoteThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `This automation follows the clock on ${where}, so it moves when that computer travels. Pick a time zone to keep it fixed.`;
  }
  function settingsAutomationMissedEvent() {
    const translation = translated(currentLanguage())?.settingsAutomationMissedEvent;
    if (typeof translation === "string") return translation;
    return `If Infinitary is closed or the computer is asleep, what arrived meanwhile is sent once when it returns.`;
  }
  function settingsAutomationMissedEventThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationMissedEventThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `If Infinitary is closed on ${where} or the computer is asleep, what arrived meanwhile is sent once when it returns.`;
  }
  function settingsAutomationMissedOnce() {
    const translation = translated(currentLanguage())?.settingsAutomationMissedOnce;
    if (typeof translation === "string") return translation;
    return `If Infinitary is closed at that time, it runs once Infinitary opens.`;
  }
  function settingsAutomationMissedOnceThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationMissedOnceThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `If Infinitary is closed on ${where} at that time, it runs once Infinitary opens.`;
  }
  function settingsAutomationMissedRepeats() {
    const translation = translated(currentLanguage())?.settingsAutomationMissedRepeats;
    if (typeof translation === "string") return translation;
    return `If Infinitary is closed or the computer is asleep, the runs it missed happen once when it returns, with how many it missed.`;
  }
  function settingsAutomationMissedRepeatsThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationMissedRepeatsThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `If Infinitary is closed on ${where} or the computer is asleep, the runs it missed happen once when it returns, with how many it missed.`;
  }
  function settingsAutomationMissedTime() {
    const translation = translated(currentLanguage())?.settingsAutomationMissedTime;
    if (typeof translation === "string") return translation;
    return `A missed time`;
  }
  function settingsAutomationMon() {
    const translation = translated(currentLanguage())?.settingsAutomationMon;
    if (typeof translation === "string") return translation;
    return `Mon`;
  }
  function settingsAutomationNextRuns() {
    const translation = translated(currentLanguage())?.settingsAutomationNextRuns;
    if (typeof translation === "string") return translation;
    return `Next runs`;
  }
  function settingsAutomationNoProject() {
    const translation = translated(currentLanguage())?.settingsAutomationNoProject;
    if (typeof translation === "string") return translation;
    return `No project`;
  }
  function settingsAutomationNotSpecified() {
    const translation = translated(currentLanguage())?.settingsAutomationNotSpecified;
    if (typeof translation === "string") return translation;
    return `Not specified`;
  }
  function settingsAutomationNoteCancelled() {
    const translation = translated(currentLanguage())?.settingsAutomationNoteCancelled;
    if (typeof translation === "string") return translation;
    return `Taken back before your first mate read it.`;
  }
  function settingsAutomationNoteHandledAt(input) {
    const translation = translated(currentLanguage())?.settingsAutomationNoteHandledAt;
    if (typeof translation === "function") return translation(input);
    const time2 = input.time;
    return `Your first mate handled it at ${time2}.`;
  }
  function settingsAutomationNoteHandledOn(input) {
    const translation = translated(currentLanguage())?.settingsAutomationNoteHandledOn;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    return `Your first mate handled it on ${date2}.`;
  }
  function settingsAutomationNoteRetrying() {
    const translation = translated(currentLanguage())?.settingsAutomationNoteRetrying;
    if (typeof translation === "string") return translation;
    return `Your first mate could not take it yet. It is being tried again.`;
  }
  function settingsAutomationNoteWaiting() {
    const translation = translated(currentLanguage())?.settingsAutomationNoteWaiting;
    if (typeof translation === "string") return translation;
    return `Your first mate has not handled it yet.`;
  }
  function settingsAutomationNothingRun() {
    const translation = translated(currentLanguage())?.settingsAutomationNothingRun;
    if (typeof translation === "string") return translation;
    return `Nothing has run yet.`;
  }
  function settingsAutomationPassed() {
    const translation = translated(currentLanguage())?.settingsAutomationPassed;
    if (typeof translation === "string") return translation;
    return `That time has already passed.`;
  }
  function settingsAutomationPastCard(input) {
    const translation = translated(currentLanguage())?.settingsAutomationPastCard;
    if (typeof translation === "function") return translation(input);
    const title = input.title;
    return `Past card: ${title}`;
  }
  function settingsAutomationPause() {
    const translation = translated(currentLanguage())?.settingsAutomationPause;
    if (typeof translation === "string") return translation;
    return `Pause`;
  }
  function settingsAutomationPauseAll() {
    const translation = translated(currentLanguage())?.settingsAutomationPauseAll;
    if (typeof translation === "string") return translation;
    return `Pause all`;
  }
  function settingsAutomationProject() {
    const translation = translated(currentLanguage())?.settingsAutomationProject;
    if (typeof translation === "string") return translation;
    return `Project`;
  }
  function settingsAutomationPrompt() {
    const translation = translated(currentLanguage())?.settingsAutomationPrompt;
    if (typeof translation === "string") return translation;
    return `Tell your first mate`;
  }
  function settingsAutomationPromptAsSent() {
    const translation = translated(currentLanguage())?.settingsAutomationPromptAsSent;
    if (typeof translation === "string") return translation;
    return `Prompt as sent`;
  }
  function settingsAutomationRemovedProject() {
    const translation = translated(currentLanguage())?.settingsAutomationRemovedProject;
    if (typeof translation === "string") return translation;
    return `A removed project`;
  }
  function settingsAutomationResume() {
    const translation = translated(currentLanguage())?.settingsAutomationResume;
    if (typeof translation === "string") return translation;
    return `Resume`;
  }
  function settingsAutomationReviewSends() {
    const translation = translated(currentLanguage())?.settingsAutomationReviewSends;
    if (typeof translation === "string") return translation;
    return `This prompt and its schedule details go to your AI subscription and stay in your first mate's conversation. Nothing else gets new access.`;
  }
  function settingsAutomationReviewSendsEvents() {
    const translation = translated(currentLanguage())?.settingsAutomationReviewSendsEvents;
    if (typeof translation === "string") return translation;
    return `This prompt and a short summary of each event go to your AI subscription and stay in your first mate's conversation. Nothing else gets new access.`;
  }
  function settingsAutomationRunCatchingUp(input) {
    const translation = translated(currentLanguage())?.settingsAutomationRunCatchingUp;
    if (typeof translation === "function") return translation(input);
    const planned = input.planned;
    const sent = input.sent;
    return `Planned ${planned}, sent ${sent}, catching up after the app was closed`;
  }
  function settingsAutomationRunCatchingUpMissed(input) {
    const translation = translated(currentLanguage())?.settingsAutomationRunCatchingUpMissed;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const planned = input.planned;
    const sent = input.sent;
    switch (pluralCategory(input.count)) {
      case "one":
        return `Planned ${planned}, sent ${sent}, catching up ${count} missed run`;
      default:
        return `Planned ${planned}, sent ${sent}, catching up ${count} missed runs`;
    }
  }
  function settingsAutomationRunEvents(input) {
    const translation = translated(currentLanguage())?.settingsAutomationRunEvents;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const sent = input.sent;
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} event, sent ${sent}`;
      default:
        return `${count} events, sent ${sent}`;
    }
  }
  function settingsAutomationRunPlanned(input) {
    const translation = translated(currentLanguage())?.settingsAutomationRunPlanned;
    if (typeof translation === "function") return translation(input);
    const planned = input.planned;
    const sent = input.sent;
    return `Planned ${planned}, sent ${sent}`;
  }
  function settingsAutomationRuns() {
    const translation = translated(currentLanguage())?.settingsAutomationRuns;
    if (typeof translation === "string") return translation;
    return `Runs`;
  }
  function settingsAutomationRunsEachTime() {
    const translation = translated(currentLanguage())?.settingsAutomationRunsEachTime;
    if (typeof translation === "string") return translation;
    return `Each time new events arrive.`;
  }
  function settingsAutomationRunsEachTimeLooks(input) {
    const translation = translated(currentLanguage())?.settingsAutomationRunsEachTimeLooks;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Each time new events arrive. Infinitary looks every minute.`;
      default:
        return `Each time new events arrive. Infinitary looks every ${count} minutes.`;
    }
  }
  function settingsAutomationSat() {
    const translation = translated(currentLanguage())?.settingsAutomationSat;
    if (typeof translation === "string") return translation;
    return `Sat`;
  }
  function settingsAutomationStoppedWhen() {
    const translation = translated(currentLanguage())?.settingsAutomationStoppedWhen;
    if (typeof translation === "string") return translation;
    return `Waiting for its integration to be picked again`;
  }
  function settingsAutomationSun() {
    const translation = translated(currentLanguage())?.settingsAutomationSun;
    if (typeof translation === "string") return translation;
    return `Sun`;
  }
  function settingsAutomationThu() {
    const translation = translated(currentLanguage())?.settingsAutomationThu;
    if (typeof translation === "string") return translation;
    return `Thu`;
  }
  function settingsAutomationTiedNote(input) {
    const translation = translated(currentLanguage())?.settingsAutomationTiedNote;
    if (typeof translation === "function") return translation(input);
    const runbook = input.runbook;
    return `Comes with the ${runbook} runbook. It goes when the runbook is turned off.`;
  }
  function settingsAutomationTimeZone() {
    const translation = translated(currentLanguage())?.settingsAutomationTimeZone;
    if (typeof translation === "string") return translation;
    return `Time zone`;
  }
  function settingsAutomationTue() {
    const translation = translated(currentLanguage())?.settingsAutomationTue;
    if (typeof translation === "string") return translation;
    return `Tue`;
  }
  function settingsAutomationTurnOn() {
    const translation = translated(currentLanguage())?.settingsAutomationTurnOn;
    if (typeof translation === "string") return translation;
    return `Turn on`;
  }
  function settingsAutomationTurnOnQuestion() {
    const translation = translated(currentLanguage())?.settingsAutomationTurnOnQuestion;
    if (typeof translation === "string") return translation;
    return `Turn on this automation?`;
  }
  function settingsAutomationUnreadable() {
    const translation = translated(currentLanguage())?.settingsAutomationUnreadable;
    if (typeof translation === "string") return translation;
    return `Your automations cannot be read right now.`;
  }
  function settingsAutomationUseOnWhen() {
    const translation = translated(currentLanguage())?.settingsAutomationUseOnWhen;
    if (typeof translation === "string") return translation;
    return `Waiting for its integration's Use on to list its project`;
  }
  function settingsAutomationVersion(input) {
    const translation = translated(currentLanguage())?.settingsAutomationVersion;
    if (typeof translation === "function") return translation(input);
    const version2 = input.version;
    return `version ${version2}`;
  }
  function settingsAutomationWed() {
    const translation = translated(currentLanguage())?.settingsAutomationWed;
    if (typeof translation === "string") return translation;
    return `Wed`;
  }
  function settingsAutomationWhatItSends() {
    const translation = translated(currentLanguage())?.settingsAutomationWhatItSends;
    if (typeof translation === "string") return translation;
    return `What it sends`;
  }
  function settingsAutomationWhen() {
    const translation = translated(currentLanguage())?.settingsAutomationWhen;
    if (typeof translation === "string") return translation;
    return `When`;
  }
  function settingsAutomationZoneNote() {
    const translation = translated(currentLanguage())?.settingsAutomationZoneNote;
    if (typeof translation === "string") return translation;
    return `Runs at this time in the zone you pick, wherever this computer is. Automation runs only while Infinitary is open and the computer is awake; a run missed meanwhile happens once when it returns.`;
  }
  function settingsAutomationZoneNoteThere(input) {
    const translation = translated(currentLanguage())?.settingsAutomationZoneNoteThere;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `Runs at this time in the zone you pick. Automation runs on ${where}, only while Infinitary is open there and it is awake; a run missed meanwhile happens once when it returns.`;
  }
  function settingsDevicesSignInsAsOf(input) {
    const translation = translated(currentLanguage())?.settingsDevicesSignInsAsOf;
    if (typeof translation === "function") return translation(input);
    const time2 = input.time;
    return `as of ${time2}`;
  }
  function settingsDevicesSignInsNone() {
    const translation = translated(currentLanguage())?.settingsDevicesSignInsNone;
    if (typeof translation === "string") return translation;
    return `No sign-ins yet.`;
  }
  function settingsDevicesSignInsOwn(input) {
    const translation = translated(currentLanguage())?.settingsDevicesSignInsOwn;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `Its own sign-ins. A task that runs ${where} uses only these.`;
  }
  function settingsDevicesSignInsUnanswered(input) {
    const translation = translated(currentLanguage())?.settingsDevicesSignInsUnanswered;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    const who = input.who;
    return `${who} did not say what it is signed in to. It may need ${home}'s version of Infinitary.`;
  }
  function settingsGeneralCustomApi() {
    const translation = translated(currentLanguage())?.settingsGeneralCustomApi;
    if (typeof translation === "string") return translation;
    return `Custom API`;
  }
  function settingsPhoneAccountsThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneAccountsThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `Sign-ins stay on ${home}. Add, pause or remove an account there.`;
  }
  function settingsPhoneAutomationActive(input) {
    const translation = translated(currentLanguage())?.settingsPhoneAutomationActive;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} active`;
      default:
        return `${count} active`;
    }
  }
  function settingsPhoneAutomationLead() {
    const translation = translated(currentLanguage())?.settingsPhoneAutomationLead;
    if (typeof translation === "string") return translation;
    return `Prompts your first mate gets on a schedule.`;
  }
  function settingsPhoneAutomationPaused(input) {
    const translation = translated(currentLanguage())?.settingsPhoneAutomationPaused;
    if (typeof translation === "function") return translation(input);
    const active = input.active;
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${active} · ${count} paused`;
      default:
        return `${active} · ${count} paused`;
    }
  }
  function settingsPhoneAutomationUnreadable(input) {
    const translation = translated(currentLanguage())?.settingsPhoneAutomationUnreadable;
    if (typeof translation === "function") return translation(input);
    const summary = input.summary;
    return `${summary} · cannot be read`;
  }
  function settingsPhoneAutomationsThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneAutomationsThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `To make, change or delete an automation, open Settings → Automation on ${home}.`;
  }
  function settingsPhoneByFirstMate() {
    const translation = translated(currentLanguage())?.settingsPhoneByFirstMate;
    if (typeof translation === "string") return translation;
    return `Set up by your first mate`;
  }
  function settingsPhoneLastRan() {
    const translation = translated(currentLanguage())?.settingsPhoneLastRan;
    if (typeof translation === "string") return translation;
    return `Last ran`;
  }
  function settingsPhoneNextRun() {
    const translation = translated(currentLanguage())?.settingsPhoneNextRun;
    if (typeof translation === "string") return translation;
    return `Next run`;
  }
  function settingsPhoneNoAccounts() {
    const translation = translated(currentLanguage())?.settingsPhoneNoAccounts;
    if (typeof translation === "string") return translation;
    return `No accounts yet.`;
  }
  function settingsPhoneNoAutomations(input) {
    const translation = translated(currentLanguage())?.settingsPhoneNoAutomations;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `No automations yet. Make one on ${home}, or tell your first mate what to run and when.`;
  }
  function settingsPhoneNoProjects(input) {
    const translation = translated(currentLanguage())?.settingsPhoneNoProjects;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `No projects yet. Add one in Settings → Projects on ${home}.`;
  }
  function settingsPhonePauseAllAsk(input) {
    const translation = translated(currentLanguage())?.settingsPhonePauseAllAsk;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `Pause the ${count} automation that runs?`;
      default:
        return `Pause all ${count} automations that run?`;
    }
  }
  function settingsPhoneProjectsThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneProjectsThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `To add or remove a project, or change its folder, open Settings → Projects on ${home}.`;
  }
  function settingsPhoneRunbooksLead() {
    const translation = translated(currentLanguage())?.settingsPhoneRunbooksLead;
    if (typeof translation === "string") return translation;
    return `Guidance your first mate and crew follow. Turn one off to work without it.`;
  }
  function settingsPhoneRunbooksOff(input) {
    const translation = translated(currentLanguage())?.settingsPhoneRunbooksOff;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const on = input.on;
    switch (pluralCategory(input.count)) {
      case "one":
        return `${on} · ${count} off`;
      default:
        return `${on} · ${count} off`;
    }
  }
  function settingsPhoneRunbooksOn(input) {
    const translation = translated(currentLanguage())?.settingsPhoneRunbooksOn;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} on`;
      default:
        return `${count} on`;
    }
  }
  function settingsPhoneSave() {
    const translation = translated(currentLanguage())?.settingsPhoneSave;
    if (typeof translation === "string") return translation;
    return `Save`;
  }
  function settingsPhoneSignIn(input) {
    const translation = translated(currentLanguage())?.settingsPhoneSignIn;
    if (typeof translation === "function") return translation(input);
    const action = input.action;
    const where = input.where;
    return `${action} ${where}.`;
  }
  function settingsPhoneSignInAction() {
    const translation = translated(currentLanguage())?.settingsPhoneSignInAction;
    if (typeof translation === "string") return translation;
    return `Sign in`;
  }
  function settingsPhoneStoppedThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneStoppedThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    const reason = input.reason;
    return `${reason} Pick its integration again in Settings → Automation on ${home}.`;
  }
  function settingsPhoneTodayPartial() {
    const translation = translated(currentLanguage())?.settingsPhoneTodayPartial;
    if (typeof translation === "string") return translation;
    return `Today is partial`;
  }
  function settingsPhoneUsageThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneUsageThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `Recent tasks and each model's detail are in Settings → Usage on ${home}.`;
  }
  function settingsPhoneUseOnThere(input) {
    const translation = translated(currentLanguage())?.settingsPhoneUseOnThere;
    if (typeof translation === "function") return translation(input);
    const home = input.home;
    return `Its integration's Use on keeps this rule's project out, so it reads no events. Change Use on in Settings → Integrations on ${home}.`;
  }
  function settingsPolicyRefused(input) {
    const translation = translated(currentLanguage())?.settingsPolicyRefused;
    if (typeof translation === "function") return translation(input);
    const setting = input.setting;
    return `Set by your organization on this computer: ${setting}. It cannot be changed here.`;
  }
  function settingsPolicyRunbook(input) {
    const translation = translated(currentLanguage())?.settingsPolicyRunbook;
    if (typeof translation === "function") return translation(input);
    const name = input.name;
    return `the ${name} runbook`;
  }
  function settingsProjectsAccountsLine(input) {
    const translation = translated(currentLanguage())?.settingsProjectsAccountsLine;
    if (typeof translation === "function") return translation(input);
    const accounts = input.accounts;
    return `Accounts: ${accounts}`;
  }
  function settingsProjectsAccountsName(input) {
    const translation = translated(currentLanguage())?.settingsProjectsAccountsName;
    if (typeof translation === "function") return translation(input);
    const account = input.account;
    const provider = input.provider;
    return `${provider} ${account}`;
  }
  function settingsProjectsAccountsNone() {
    const translation = translated(currentLanguage())?.settingsProjectsAccountsNone;
    if (typeof translation === "string") return translation;
    return `None. Its work waits until an account's Use on includes this project.`;
  }
  function settingsProjectsAccountsThere(input) {
    const translation = translated(currentLanguage())?.settingsProjectsAccountsThere;
    if (typeof translation === "function") return translation(input);
    const account = input.account;
    const where = input.where;
    return `${account} ${where}`;
  }
  function settingsProjectsAutonomyOff() {
    const translation = translated(currentLanguage())?.settingsProjectsAutonomyOff;
    if (typeof translation === "string") return translation;
    return `Finished work waits for your word.`;
  }
  function settingsProjectsAutonomyOn() {
    const translation = translated(currentLanguage())?.settingsProjectsAutonomyOn;
    if (typeof translation === "string") return translation;
    return `Work that passes the checks may merge without asking you.`;
  }
  function settingsProjectsAutonomyPersonal() {
    const translation = translated(currentLanguage())?.settingsProjectsAutonomyPersonal;
    if (typeof translation === "string") return translation;
    return `Builds in place. Work that passes the checks is written as soon as it is done.`;
  }
  function settingsProjectsBatchNoHost() {
    const translation = translated(currentLanguage())?.settingsProjectsBatchNoHost;
    if (typeof translation === "string") return translation;
    return `Batched pull requests are not offered here: Infinitary cannot open and merge a batch pull request where this project lives.`;
  }
  function settingsProjectsCare() {
    const translation = translated(currentLanguage())?.settingsProjectsCare;
    if (typeof translation === "string") return translation;
    return `Rigor`;
  }
  function settingsProjectsCareNone() {
    const translation = translated(currentLanguage())?.settingsProjectsCareNone;
    if (typeof translation === "string") return translation;
    return `none`;
  }
  function settingsProjectsCarePersonal() {
    const translation = translated(currentLanguage())?.settingsProjectsCarePersonal;
    if (typeof translation === "string") return translation;
    return `Nothing here passes through a gate.`;
  }
  function settingsProjectsCostAmount() {
    const translation = translated(currentLanguage())?.settingsProjectsCostAmount;
    if (typeof translation === "string") return translation;
    return `Project cost limit in estimated dollars`;
  }
  function settingsProjectsCostDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsCostDescription;
    if (typeof translation === "string") return translation;
    return `Estimated dollars for each task and all its parts. Follow the app’s limit in Intelligence, set an amount, or choose no limit.`;
  }
  function settingsProjectsCostFollow() {
    const translation = translated(currentLanguage())?.settingsProjectsCostFollow;
    if (typeof translation === "string") return translation;
    return `Follow app`;
  }
  function settingsProjectsCostNone() {
    const translation = translated(currentLanguage())?.settingsProjectsCostNone;
    if (typeof translation === "string") return translation;
    return `No limit`;
  }
  function settingsProjectsCostOwn() {
    const translation = translated(currentLanguage())?.settingsProjectsCostOwn;
    if (typeof translation === "string") return translation;
    return `Own amount`;
  }
  function settingsProjectsCostTitle() {
    const translation = translated(currentLanguage())?.settingsProjectsCostTitle;
    if (typeof translation === "string") return translation;
    return `Cost limit`;
  }
  function settingsProjectsCount(input) {
    const translation = translated(currentLanguage())?.settingsProjectsCount;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} project`;
      default:
        return `${count} projects`;
    }
  }
  function settingsProjectsDecisionCards() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCards;
    if (typeof translation === "string") return translation;
    return `Decision cards`;
  }
  function settingsProjectsDecisionCardsAsk() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsAsk;
    if (typeof translation === "string") return translation;
    return `Ask me`;
  }
  function settingsProjectsDecisionCardsAskDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsAskDescription;
    if (typeof translation === "string") return translation;
    return `Every decision a crewmate asks waits for your pick.`;
  }
  function settingsProjectsDecisionCardsChoose() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsChoose;
    if (typeof translation === "string") return translation;
    return `Decide automatically`;
  }
  function settingsProjectsDecisionCardsChooseDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsChooseDescription;
    if (typeof translation === "string") return translation;
    return `The app takes the crewmate's default and recommended answers at once, and a note shows each choice.`;
  }
  function settingsProjectsDecisionCardsConsents() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsConsents;
    if (typeof translation === "string") return translation;
    return `Merging, secrets, spending, sign-ins and other consents always ask you.`;
  }
  function settingsProjectsDecisionCardsRecommend() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsRecommend;
    if (typeof translation === "string") return translation;
    return `Recommend defaults`;
  }
  function settingsProjectsDecisionCardsRecommendDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsDecisionCardsRecommendDescription;
    if (typeof translation === "string") return translation;
    return `Each decision still waits for you, with the crewmate's default and recommended answers already picked, so one press accepts them.`;
  }
  function settingsProjectsDelivery() {
    const translation = translated(currentLanguage())?.settingsProjectsDelivery;
    if (typeof translation === "string") return translation;
    return `Offered as a pull request where the project lives, merged together with your other approved changes as one batch pull request, or merged locally with no pull request.`;
  }
  function settingsProjectsDeliveryNoBatch() {
    const translation = translated(currentLanguage())?.settingsProjectsDeliveryNoBatch;
    if (typeof translation === "string") return translation;
    return `Offered as a pull request where the project lives, or merged locally with no pull request.`;
  }
  function settingsProjectsDeliveryTitle() {
    const translation = translated(currentLanguage())?.settingsProjectsDeliveryTitle;
    if (typeof translation === "string") return translation;
    return `Where changes go`;
  }
  function settingsProjectsDisclosure() {
    const translation = translated(currentLanguage())?.settingsProjectsDisclosure;
    if (typeof translation === "string") return translation;
    return `Disclose AI assistance`;
  }
  function settingsProjectsDisclosureLine() {
    const translation = translated(currentLanguage())?.settingsProjectsDisclosureLine;
    if (typeof translation === "string") return translation;
    return `Disclosure line`;
  }
  function settingsProjectsDisclosureOff() {
    const translation = translated(currentLanguage())?.settingsProjectsDisclosureOff;
    if (typeof translation === "string") return translation;
    return `When a crewmate reviews a pull request someone else opened on this project, its comment does not say AI helped write it.`;
  }
  function settingsProjectsDisclosureOn() {
    const translation = translated(currentLanguage())?.settingsProjectsDisclosureOn;
    if (typeof translation === "string") return translation;
    return `When a crewmate reviews a pull request someone else opened on this project, its comment opens with this line.`;
  }
  function settingsProjectsNone() {
    const translation = translated(currentLanguage())?.settingsProjectsNone;
    if (typeof translation === "string") return translation;
    return `No projects yet`;
  }
  function settingsProjectsRepositoryCount(input) {
    const translation = translated(currentLanguage())?.settingsProjectsRepositoryCount;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} repository`;
      default:
        return `${count} repositories`;
    }
  }
  function settingsProjectsRequireChecks() {
    const translation = translated(currentLanguage())?.settingsProjectsRequireChecks;
    if (typeof translation === "string") return translation;
    return `Require pull request checks`;
  }
  function settingsProjectsRequireChecksFound(input) {
    const translation = translated(currentLanguage())?.settingsProjectsRequireChecksFound;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    const task = input.task;
    return `Off since ${date2}, when the crewmate of ${task} found no checks.`;
  }
  function settingsProjectsRequireChecksOff() {
    const translation = translated(currentLanguage())?.settingsProjectsRequireChecksOff;
    if (typeof translation === "string") return translation;
    return `This project runs no checks, so its changes merge without waiting for any. The first check that runs turns this back on.`;
  }
  function settingsProjectsRequireChecksOn() {
    const translation = translated(currentLanguage())?.settingsProjectsRequireChecksOn;
    if (typeof translation === "string") return translation;
    return `A change merges only once its checks pass.`;
  }
  function settingsProjectsRequireChecksSince(input) {
    const translation = translated(currentLanguage())?.settingsProjectsRequireChecksSince;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    return `Off since ${date2}.`;
  }
  function settingsProjectsReviewGate() {
    const translation = translated(currentLanguage())?.settingsProjectsReviewGate;
    if (typeof translation === "string") return translation;
    return `Merges need a review`;
  }
  function settingsProjectsReviewGateOff() {
    const translation = translated(currentLanguage())?.settingsProjectsReviewGateOff;
    if (typeof translation === "string") return translation;
    return `The crew opens its pull requests ready for review, so teammates see them at once.`;
  }
  function settingsProjectsReviewGateOn() {
    const translation = translated(currentLanguage())?.settingsProjectsReviewGateOn;
    if (typeof translation === "string") return translation;
    return `The crew opens its pull requests as drafts. Your merge click sends one for review, and it merges once approved.`;
  }
  function settingsProjectsReviewGatePull(input) {
    const translation = translated(currentLanguage())?.settingsProjectsReviewGatePull;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    const task = input.task;
    return `On since ${date2}, when the pull request of ${task} needed a review.`;
  }
  function settingsProjectsReviewGateRules(input) {
    const translation = translated(currentLanguage())?.settingsProjectsReviewGateRules;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    return `On since ${date2}, from the default branch's rules.`;
  }
  function settingsProjectsRigorDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsRigorDescription;
    if (typeof translation === "string") return translation;
    return `How thoroughly work here is checked.`;
  }
  function settingsProjectsRowCare(input) {
    const translation = translated(currentLanguage())?.settingsProjectsRowCare;
    if (typeof translation === "function") return translation(input);
    const care = input.care;
    return `${care} rigor`;
  }
  function settingsProjectsRowChooses() {
    const translation = translated(currentLanguage())?.settingsProjectsRowChooses;
    if (typeof translation === "string") return translation;
    return `decides automatically`;
  }
  function settingsProjectsRowLinked() {
    const translation = translated(currentLanguage())?.settingsProjectsRowLinked;
    if (typeof translation === "string") return translation;
    return `linked`;
  }
  function settingsProjectsRowNoChecks() {
    const translation = translated(currentLanguage())?.settingsProjectsRowNoChecks;
    if (typeof translation === "string") return translation;
    return `no checks`;
  }
  function settingsProjectsRowPersonal() {
    const translation = translated(currentLanguage())?.settingsProjectsRowPersonal;
    if (typeof translation === "string") return translation;
    return `builds in place`;
  }
  function settingsProjectsRowRecommends() {
    const translation = translated(currentLanguage())?.settingsProjectsRowRecommends;
    if (typeof translation === "string") return translation;
    return `recommends defaults`;
  }
  function settingsProjectsRowRuns(input) {
    const translation = translated(currentLanguage())?.settingsProjectsRowRuns;
    if (typeof translation === "function") return translation(input);
    const where = input.where;
    return `runs ${where}`;
  }
  function settingsProjectsWorkspace() {
    const translation = translated(currentLanguage())?.settingsProjectsWorkspace;
    if (typeof translation === "string") return translation;
    return `Workspace`;
  }
  function settingsProjectsWorkspaceDescription() {
    const translation = translated(currentLanguage())?.settingsProjectsWorkspaceDescription;
    if (typeof translation === "string") return translation;
    return `Builds in place: no working copy and no pull request.`;
  }
  function settingsRunbookArchitectureDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookArchitectureDescription;
    if (typeof translation === "string") return translation;
    return `Map a project's parts, links and state machines, and see what a change moves on that map. Experimental.`;
  }
  function settingsRunbookArchitectureName() {
    const translation = translated(currentLanguage())?.settingsRunbookArchitectureName;
    if (typeof translation === "string") return translation;
    return `Advanced architecture`;
  }
  function settingsRunbookBatchesDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookBatchesDescription;
    if (typeof translation === "string") return translation;
    return `Merge your approved changes together as one batch pull request, so their checks run once. Turn it on to choose it for a project.`;
  }
  function settingsRunbookBatchesName() {
    const translation = translated(currentLanguage())?.settingsRunbookBatchesName;
    if (typeof translation === "string") return translation;
    return `Batched pull requests`;
  }
  function settingsRunbookBringSecretsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookBringSecretsDescription;
    if (typeof translation === "string") return translation;
    return `How a crewmate moves secrets from another tool, such as Automic Vault, a .env file or the macOS Keychain, into Secrets without any agent seeing a value. Read only during a move.`;
  }
  function settingsRunbookBringSecretsName() {
    const translation = translated(currentLanguage())?.settingsRunbookBringSecretsName;
    if (typeof translation === "string") return translation;
    return `Moving secrets in`;
  }
  function settingsRunbookCareDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookCareDescription;
    if (typeof translation === "string") return translation;
    return `What each rigor level asks of a change: Quick, Default and Careful.`;
  }
  function settingsRunbookCareName() {
    const translation = translated(currentLanguage())?.settingsRunbookCareName;
    if (typeof translation === "string") return translation;
    return `Rigor levels`;
  }
  function settingsRunbookCasualProjectsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookCasualProjectsDescription;
    if (typeof translation === "string") return translation;
    return `How the first mate sets up small projects for fun or personal use.`;
  }
  function settingsRunbookCasualProjectsName() {
    const translation = translated(currentLanguage())?.settingsRunbookCasualProjectsName;
    if (typeof translation === "string") return translation;
    return `Casual projects`;
  }
  function settingsRunbookCleanUiDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookCleanUiDescription;
    if (typeof translation === "string") return translation;
    return `What keeps a screen clean, for crewmates and reviewers whose work changes what a person sees. Projects without screens are served nothing.`;
  }
  function settingsRunbookCleanUiName() {
    const translation = translated(currentLanguage())?.settingsRunbookCleanUiName;
    if (typeof translation === "string") return translation;
    return `Clean UI`;
  }
  function settingsRunbookComputerCleanupDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookComputerCleanupDescription;
    if (typeof translation === "string") return translation;
    return `A read-only look after permission, a card to choose which leftovers to stop or delete, and the watch on each Mac's file change service.`;
  }
  function settingsRunbookComputerCleanupName() {
    const translation = translated(currentLanguage())?.settingsRunbookComputerCleanupName;
    if (typeof translation === "string") return translation;
    return `Computer cleanup`;
  }
  function settingsRunbookDeliveryDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookDeliveryDescription;
    if (typeof translation === "string") return translation;
    return `How crewmates judge checks, repairs and readiness to merge.`;
  }
  function settingsRunbookDeliveryName() {
    const translation = translated(currentLanguage())?.settingsRunbookDeliveryName;
    if (typeof translation === "string") return translation;
    return `Delivery judgment`;
  }
  function settingsRunbookFeedbackDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookFeedbackDescription;
    if (typeof translation === "string") return translation;
    return `Turns /feedback into an issue for Infinitary's maker that you review before it is published.`;
  }
  function settingsRunbookFeedbackName() {
    const translation = translated(currentLanguage())?.settingsRunbookFeedbackName;
    if (typeof translation === "string") return translation;
    return `Feedback`;
  }
  function settingsRunbookFormalVerificationDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookFormalVerificationDescription;
    if (typeof translation === "string") return translation;
    return `Check by machine, across many cases, each rule a change makes that must hold in every case. Experimental.`;
  }
  function settingsRunbookFormalVerificationName() {
    const translation = translated(currentLanguage())?.settingsRunbookFormalVerificationName;
    if (typeof translation === "string") return translation;
    return `Formal verification`;
  }
  function settingsRunbookFromFirstmateDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookFromFirstmateDescription;
    if (typeof translation === "string") return translation;
    return `How a person's projects, queued work and standing preferences move from a kunchenguid/firstmate folder into Infinitary, with that folder left as it was. Read only during a move.`;
  }
  function settingsRunbookFromFirstmateName() {
    const translation = translated(currentLanguage())?.settingsRunbookFromFirstmateName;
    if (typeof translation === "string") return translation;
    return `Moving from kunchenguid/firstmate`;
  }
  function settingsRunbookHeartbeatDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookHeartbeatDescription;
    if (typeof translation === "string") return translation;
    return `When work starts waiting with nothing to bring it up, or after 55 quiet minutes, your first mate looks it over, moves it on or asks you once.`;
  }
  function settingsRunbookHeartbeatName() {
    const translation = translated(currentLanguage())?.settingsRunbookHeartbeatName;
    if (typeof translation === "string") return translation;
    return `Heartbeat`;
  }
  function settingsRunbookLessonsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookLessonsDescription;
    if (typeof translation === "string") return translation;
    return `Guidance and card parts for learning and practising.`;
  }
  function settingsRunbookLessonsName() {
    const translation = translated(currentLanguage())?.settingsRunbookLessonsName;
    if (typeof translation === "string") return translation;
    return `Lessons`;
  }
  function settingsRunbookNamingDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookNamingDescription;
    if (typeof translation === "string") return translation;
    return `Conventional names for commits, pull requests and work branches.`;
  }
  function settingsRunbookNamingName() {
    const translation = translated(currentLanguage())?.settingsRunbookNamingName;
    if (typeof translation === "string") return translation;
    return `Commit and PR naming`;
  }
  function settingsRunbookOutsideWorkItemsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookOutsideWorkItemsDescription;
    if (typeof translation === "string") return translation;
    return `When work answers an issue, ticket or request kept outside the app, a task of its own tells that item how the work ended, after your click.`;
  }
  function settingsRunbookOutsideWorkItemsName() {
    const translation = translated(currentLanguage())?.settingsRunbookOutsideWorkItemsName;
    if (typeof translation === "string") return translation;
    return `Outside work items`;
  }
  function settingsRunbookProgramsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookProgramsDescription;
    if (typeof translation === "string") return translation;
    return `How work a script can decide becomes a program: the first mate hands it to a crewmate, which writes and starts it.`;
  }
  function settingsRunbookProgramsName() {
    const translation = translated(currentLanguage())?.settingsRunbookProgramsName;
    if (typeof translation === "string") return translation;
    return `Programs`;
  }
  function settingsRunbookPullCommentsDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookPullCommentsDescription;
    if (typeof translation === "string") return translation;
    return `A crewmate answers comments on its pull request until it merges: clear fixes by itself, unclear ones as a choice for you.`;
  }
  function settingsRunbookPullCommentsName() {
    const translation = translated(currentLanguage())?.settingsRunbookPullCommentsName;
    if (typeof translation === "string") return translation;
    return `Pull request comments`;
  }
  function settingsRunbookSelfImprovementDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookSelfImprovementDescription;
    if (typeof translation === "string") return translation;
    return `Brings a weekly crew review that proposes changes to your setup, and a planning card where your first mate helps you choose reviews for each project.`;
  }
  function settingsRunbookSelfImprovementName() {
    const translation = translated(currentLanguage())?.settingsRunbookSelfImprovementName;
    if (typeof translation === "string") return translation;
    return `Self-improvement`;
  }
  function settingsRunbookSequencesDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookSequencesDescription;
    if (typeof translation === "string") return translation;
    return `How the first mate approaches planning, building, fixing and research.`;
  }
  function settingsRunbookSequencesName() {
    const translation = translated(currentLanguage())?.settingsRunbookSequencesName;
    if (typeof translation === "string") return translation;
    return `Common workflows`;
  }
  function settingsRunbookTestingDescription() {
    const translation = translated(currentLanguage())?.settingsRunbookTestingDescription;
    if (typeof translation === "string") return translation;
    return `Testing guidance for planning and code changes on a project.`;
  }
  function settingsRunbookTestingName() {
    const translation = translated(currentLanguage())?.settingsRunbookTestingName;
    if (typeof translation === "string") return translation;
    return `Testing rules`;
  }
  function settingsRunbooksBlockedPolicy() {
    const translation = translated(currentLanguage())?.settingsRunbooksBlockedPolicy;
    if (typeof translation === "string") return translation;
    return `Not used: your organization does not allow the place this runbook was added from. A built-in runbook it replaced is used in its place.`;
  }
  function settingsRunbooksBuiltIn() {
    const translation = translated(currentLanguage())?.settingsRunbooksBuiltIn;
    if (typeof translation === "string") return translation;
    return `Built in`;
  }
  function settingsRunbooksFolderRemote(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksFolderRemote;
    if (typeof translation === "function") return translation(input);
    const computer = input.computer;
    return `Your runbooks folder is on ${computer}. Open and view runbooks there.`;
  }
  function settingsRunbooksFromProjectNamed(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksFromProjectNamed;
    if (typeof translation === "function") return translation(input);
    const project = input.project;
    return `From your projects: ${project}`;
  }
  function settingsRunbooksPersonalPolicy() {
    const translation = translated(currentLanguage())?.settingsRunbooksPersonalPolicy;
    if (typeof translation === "string") return translation;
    return `Not used: your organization turned off your own runbooks, your copies of built-in runbooks included. A built-in runbook your copy replaced is used in its place.`;
  }
  function settingsRunbooksProjectAsking() {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectAsking;
    if (typeof translation === "string") return translation;
    return `Its add card is waiting for your answer.`;
  }
  function settingsRunbooksProjectAsksMore(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectAsksMore;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    return `Its panels at ${commit} ask to read or do more than you agreed to. The version you added serves until you allow them.`;
  }
  function settingsRunbooksProjectFileAdded(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectFileAdded;
    if (typeof translation === "function") return translation(input);
    const path = input.path;
    return `${path} added`;
  }
  function settingsRunbooksProjectFileChanged(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectFileChanged;
    if (typeof translation === "function") return translation(input);
    const path = input.path;
    return `${path} changed`;
  }
  function settingsRunbooksProjectFileRemoved(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectFileRemoved;
    if (typeof translation === "function") return translation(input);
    const path = input.path;
    return `${path} removed`;
  }
  function settingsRunbooksProjectFrom(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectFrom;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    const repository = input.repository;
    return `From ${repository} at ${commit}`;
  }
  function settingsRunbooksProjectPanels(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectPanels;
    if (typeof translation === "function") return translation(input);
    const panels = input.panels;
    return `It shows the panels ${panels} in this project while it is on.`;
  }
  function settingsRunbooksProjectPolicy() {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectPolicy;
    if (typeof translation === "string") return translation;
    return `Not used: your organization turned off runbooks from your projects' own files.`;
  }
  function settingsRunbooksProjectRemoved(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectRemoved;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    return `Its folder was removed at ${commit} in a change you did not merge. Apply turns it off.`;
  }
  function settingsRunbooksProjectReplaces(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectReplaces;
    if (typeof translation === "function") return translation(input);
    const name = input.name;
    return `While it is on, ${name} is off for this project's tasks.`;
  }
  function settingsRunbooksProjectWaiting(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksProjectWaiting;
    if (typeof translation === "function") return translation(input);
    const commit = input.commit;
    return `Its folder changed at ${commit} in a change you did not merge. The version you added serves until you apply this change.`;
  }
  function settingsRunbooksReplacedByPolicy(input) {
    const translation = translated(currentLanguage())?.settingsRunbooksReplacedByPolicy;
    if (typeof translation === "function") return translation(input);
    const name = input.name;
    return `Off: your organization keeps the ${name} runbook on in its place. It cannot be changed here.`;
  }
  function settingsRunbooksYours() {
    const translation = translated(currentLanguage())?.settingsRunbooksYours;
    if (typeof translation === "string") return translation;
    return `Yours`;
  }
  function settingsRunbooksYoursEmpty() {
    const translation = translated(currentLanguage())?.settingsRunbooksYoursEmpty;
    if (typeof translation === "string") return translation;
    return `Runbooks you add or make with the first mate appear here.`;
  }
  function settingsRunsOnAutomatically() {
    const translation = translated(currentLanguage())?.settingsRunsOnAutomatically;
    if (typeof translation === "string") return translation;
    return `automatically`;
  }
  function settingsSpendModelNoPrice(input) {
    const translation = translated(currentLanguage())?.settingsSpendModelNoPrice;
    if (typeof translation === "function") return translation(input);
    const model = input.model;
    return `${model} has no price`;
  }
  function settingsSpendModelsNoPrice(input) {
    const translation = translated(currentLanguage())?.settingsSpendModelsNoPrice;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} model has no price`;
      default:
        return `${count} models have no price`;
    }
  }
  function settingsSpendMonth(input) {
    const translation = translated(currentLanguage())?.settingsSpendMonth;
    if (typeof translation === "function") return translation(input);
    const amount = input.amount;
    return `About ${amount} this month, estimated`;
  }
  function settingsSpendNoCounts(input) {
    const translation = translated(currentLanguage())?.settingsSpendNoCounts;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} reply reported no tokens`;
      default:
        return `${count} replies reported no tokens`;
    }
  }
  function settingsSpendNoEstimate() {
    const translation = translated(currentLanguage())?.settingsSpendNoEstimate;
    if (typeof translation === "string") return translation;
    return `No estimate this month`;
  }
  function settingsSpendNoPrice(input) {
    const translation = translated(currentLanguage())?.settingsSpendNoPrice;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} reply had no price`;
      default:
        return `${count} replies had no price`;
    }
  }
  function settingsSpendNothing() {
    const translation = translated(currentLanguage())?.settingsSpendNothing;
    if (typeof translation === "string") return translation;
    return `Nothing recorded this month`;
  }
  function settingsSubscriptionsAntigravityTerminalLogin() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAntigravityTerminalLogin;
    if (typeof translation === "string") return translation;
    return `the Antigravity sign-in your terminal uses`;
  }
  function settingsSubscriptionsApiKeySet(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsApiKeySet;
    if (typeof translation === "function") return translation(input);
    const apiKey = input.apiKey;
    return `${apiKey} set`;
  }
  function settingsSubscriptionsAsOfDays(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAsOfDays;
    if (typeof translation === "function") return translation(input);
    const days = input.days;
    return `as of ${days}d ago`;
  }
  function settingsSubscriptionsAsOfHours(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAsOfHours;
    if (typeof translation === "function") return translation(input);
    const hours = input.hours;
    return `as of ${hours}h ago`;
  }
  function settingsSubscriptionsAsOfJustNow() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAsOfJustNow;
    if (typeof translation === "string") return translation;
    return `as of just now`;
  }
  function settingsSubscriptionsAsOfMinutes(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAsOfMinutes;
    if (typeof translation === "function") return translation(input);
    const minutes = input.minutes;
    return `as of ${minutes}m ago`;
  }
  function settingsSubscriptionsAsOfTime(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsAsOfTime;
    if (typeof translation === "function") return translation(input);
    const time2 = input.time;
    return `as of ${time2}`;
  }
  function settingsSubscriptionsClaudeFirstRun(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsClaudeFirstRun;
    if (typeof translation === "function") return translation(input);
    const here = input.here;
    return `Sign in with Claude on ${here}.`;
  }
  function settingsSubscriptionsClaudeOwnLogin() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsClaudeOwnLogin;
    if (typeof translation === "string") return translation;
    return `signed in for Infinitary only`;
  }
  function settingsSubscriptionsClaudeTerminalLogin() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsClaudeTerminalLogin;
    if (typeof translation === "string") return translation;
    return `the Claude sign-in your terminal uses`;
  }
  function settingsSubscriptionsComputerMarked(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsComputerMarked;
    if (typeof translation === "function") return translation(input);
    const computer = input.computer;
    const why = input.why;
    return `${computer}: ${why}`;
  }
  function settingsSubscriptionsComputers() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsComputers;
    if (typeof translation === "string") return translation;
    return `Computers`;
  }
  function settingsSubscriptionsCreditsClaudeAvailable() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeAvailable;
    if (typeof translation === "string") return translation;
    return `Extra usage on`;
  }
  function settingsSubscriptionsCreditsClaudeAvailableUsed(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeAvailableUsed;
    if (typeof translation === "function") return translation(input);
    const percent = input.percent;
    return `Extra usage on · ${percent}% of your monthly limit used`;
  }
  function settingsSubscriptionsCreditsClaudeInUse() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeInUse;
    if (typeof translation === "string") return translation;
    return `Answering on extra usage now`;
  }
  function settingsSubscriptionsCreditsClaudeInUseUsed(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeInUseUsed;
    if (typeof translation === "function") return translation(input);
    const percent = input.percent;
    return `Answering on extra usage now · ${percent}% of your monthly limit used`;
  }
  function settingsSubscriptionsCreditsClaudeOff() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeOff;
    if (typeof translation === "string") return translation;
    return `Extra usage off`;
  }
  function settingsSubscriptionsCreditsClaudeSpent() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsClaudeSpent;
    if (typeof translation === "string") return translation;
    return `Extra usage used up`;
  }
  function settingsSubscriptionsCreditsCodexAvailable() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCodexAvailable;
    if (typeof translation === "string") return translation;
    return `Credits available`;
  }
  function settingsSubscriptionsCreditsCodexBalance(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCodexBalance;
    if (typeof translation === "function") return translation(input);
    const balance = input.balance;
    return `Credits: ${balance} left`;
  }
  function settingsSubscriptionsCreditsCodexOff() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCodexOff;
    if (typeof translation === "string") return translation;
    return `No credits`;
  }
  function settingsSubscriptionsCreditsCodexSpent() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCodexSpent;
    if (typeof translation === "string") return translation;
    return `Credit spending limit reached`;
  }
  function settingsSubscriptionsCreditsCodexUnlimited() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCodexUnlimited;
    if (typeof translation === "string") return translation;
    return `Credits: no limit`;
  }
  function settingsSubscriptionsCreditsCopilotAvailable() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCopilotAvailable;
    if (typeof translation === "string") return translation;
    return `Paid premium requests on`;
  }
  function settingsSubscriptionsCreditsCopilotOff() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsCopilotOff;
    if (typeof translation === "string") return translation;
    return `Paid premium requests off`;
  }
  function settingsSubscriptionsCreditsKeepsGoing() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsKeepsGoing;
    if (typeof translation === "string") return translation;
    return `keeps going on credits`;
  }
  function settingsSubscriptionsCreditsRefusedHoldLabel() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsRefusedHoldLabel;
    if (typeof translation === "string") return translation;
    return `needs credits`;
  }
  function settingsSubscriptionsCreditsRefusedHoldText() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsRefusedHoldText;
    if (typeof translation === "string") return translation;
    return `This sign-in's credit balance is too low.`;
  }
  function settingsSubscriptionsCreditsWhere(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCreditsWhere;
    if (typeof translation === "function") return translation(input);
    const site = input.site;
    return `change it on ${site}`;
  }
  function settingsSubscriptionsCrewPreferredMarkTitle() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsCrewPreferredMarkTitle;
    if (typeof translation === "string") return translation;
    return `Crew work prefers this account`;
  }
  function settingsSubscriptionsDotNoReading(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsDotNoReading;
    if (typeof translation === "function") return translation(input);
    const signedIn = input.signedIn;
    return `${signedIn} · no allowance reading`;
  }
  function settingsSubscriptionsDotNotSignedInYet() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsDotNotSignedInYet;
    if (typeof translation === "string") return translation;
    return `not signed in yet`;
  }
  function settingsSubscriptionsDotReading(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsDotReading;
    if (typeof translation === "function") return translation(input);
    const signedIn = input.signedIn;
    return `${signedIn} · reading…`;
  }
  function settingsSubscriptionsDotSignInAgain() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsDotSignInAgain;
    if (typeof translation === "string") return translation;
    return `sign in again`;
  }
  function settingsSubscriptionsDotStale(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsDotStale;
    if (typeof translation === "function") return translation(input);
    const signedIn = input.signedIn;
    return `${signedIn} · last reading is stale`;
  }
  function settingsSubscriptionsEmptyIn(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptyIn;
    if (typeof translation === "function") return translation(input);
    const duration2 = input.duration;
    return `empty in ${duration2}`;
  }
  function settingsSubscriptionsEmptyNotYet() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptyNotYet;
    if (typeof translation === "string") return translation;
    return `No allowance reading yet.`;
  }
  function settingsSubscriptionsEmptyNow() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptyNow;
    if (typeof translation === "string") return translation;
    return `empty now`;
  }
  function settingsSubscriptionsEmptySignInAgain() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptySignInAgain;
    if (typeof translation === "string") return translation;
    return `Sign in again to see your allowance.`;
  }
  function settingsSubscriptionsEmptySlowDown() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptySlowDown;
    if (typeof translation === "string") return translation;
    return `Your allowance can't be read right now - the provider asked us to slow down.`;
  }
  function settingsSubscriptionsEmptyUnread() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsEmptyUnread;
    if (typeof translation === "string") return translation;
    return `Your allowance couldn't be read just now.`;
  }
  function settingsSubscriptionsFirstmateAccountTag() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsFirstmateAccountTag;
    if (typeof translation === "string") return translation;
    return `firstmate`;
  }
  function settingsSubscriptionsFirstmateAccountTagTitle() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsFirstmateAccountTagTitle;
    if (typeof translation === "string") return translation;
    return `Your first mate runs on this account`;
  }
  function settingsSubscriptionsKindSubscription() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsKindSubscription;
    if (typeof translation === "string") return translation;
    return `subscription`;
  }
  function settingsSubscriptionsNoReader() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsNoReader;
    if (typeof translation === "string") return translation;
    return `Infinitary doesn't read the allowance for this provider.`;
  }
  function settingsSubscriptionsNoReaderKey(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsNoReaderKey;
    if (typeof translation === "function") return translation(input);
    const apiKey = input.apiKey;
    return `${apiKey} set · Infinitary doesn't read the allowance for this provider.`;
  }
  function settingsSubscriptionsNotActive() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsNotActive;
    if (typeof translation === "string") return translation;
    return `not active`;
  }
  function settingsSubscriptionsNotReady() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsNotReady;
    if (typeof translation === "string") return translation;
    return `not ready`;
  }
  function settingsSubscriptionsOnPace() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsOnPace;
    if (typeof translation === "string") return translation;
    return `on pace`;
  }
  function settingsSubscriptionsOnPaceAll() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsOnPaceAll;
    if (typeof translation === "string") return translation;
    return `on pace ✓`;
  }
  function settingsSubscriptionsOneAtATime() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsOneAtATime;
    if (typeof translation === "string") return translation;
    return `one at a time`;
  }
  function settingsSubscriptionsOneAtATimeNoneActive() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsOneAtATimeNoneActive;
    if (typeof translation === "string") return translation;
    return `one at a time · none active`;
  }
  function settingsSubscriptionsPaused() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsPaused;
    if (typeof translation === "string") return translation;
    return `paused`;
  }
  function settingsSubscriptionsReaderLine() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsReaderLine;
    if (typeof translation === "string") return translation;
    return `An allowance reader can measure it: choose Allowance reader in this row's menu.`;
  }
  function settingsSubscriptionsReading() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsReading;
    if (typeof translation === "string") return translation;
    return `reading…`;
  }
  function settingsSubscriptionsRefusedHoldLabel() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsRefusedHoldLabel;
    if (typeof translation === "string") return translation;
    return `refusing`;
  }
  function settingsSubscriptionsRefusedHoldText() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsRefusedHoldText;
    if (typeof translation === "string") return translation;
    return `This sign-in is being refused.`;
  }
  function settingsSubscriptionsSavedResets(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSavedResets;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    const site = input.site;
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} saved reset · use it on ${site}`;
      default:
        return `${count} saved resets · use one on ${site}`;
    }
  }
  function settingsSubscriptionsSentThrough(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSentThrough;
    if (typeof translation === "function") return translation(input);
    const host = input.host;
    return `sent through ${host}`;
  }
  function settingsSubscriptionsSignInAgainState() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSignInAgainState;
    if (typeof translation === "string") return translation;
    return `Sign in again.`;
  }
  function settingsSubscriptionsSignedIn() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSignedIn;
    if (typeof translation === "string") return translation;
    return `signed in`;
  }
  function settingsSubscriptionsSignedOutHoldLabel() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSignedOutHoldLabel;
    if (typeof translation === "string") return translation;
    return `on hold`;
  }
  function settingsSubscriptionsSignedOutHoldText() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsSignedOutHoldText;
    if (typeof translation === "string") return translation;
    return `Work is paused until you sign in again.`;
  }
  function settingsSubscriptionsStale() {
    const translation = translated(currentLanguage())?.settingsSubscriptionsStale;
    if (typeof translation === "string") return translation;
    return `stale`;
  }
  function settingsSubscriptionsStopActive(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsStopActive;
    if (typeof translation === "function") return translation(input);
    const account = input.account;
    const provider = input.provider;
    return `${account}, the active ${provider} account`;
  }
  function settingsSubscriptionsStopNotActive(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsStopNotActive;
    if (typeof translation === "function") return translation(input);
    const account = input.account;
    return `${account}, not active`;
  }
  function settingsSubscriptionsUseOnCount(input) {
    const translation = translated(currentLanguage())?.settingsSubscriptionsUseOnCount;
    if (typeof translation === "function") return translation(input);
    const count = formatNumber(input.count);
    switch (pluralCategory(input.count)) {
      case "one":
        return `${count} project`;
      default:
        return `${count} projects`;
    }
  }
  function settingsUsageDailyHeading() {
    const translation = translated(currentLanguage())?.settingsUsageDailyHeading;
    if (typeof translation === "string") return translation;
    return `Daily usage`;
  }
  function settingsUsageEmptyLead() {
    const translation = translated(currentLanguage())?.settingsUsageEmptyLead;
    if (typeof translation === "string") return translation;
    return `Usage appears after the first mate or a crewmate finishes a model response.`;
  }
  function settingsUsageEmptyTitle() {
    const translation = translated(currentLanguage())?.settingsUsageEmptyTitle;
    if (typeof translation === "string") return translation;
    return `No recorded activity`;
  }
  function settingsUsageKindChore() {
    const translation = translated(currentLanguage())?.settingsUsageKindChore;
    if (typeof translation === "string") return translation;
    return `Maintenance`;
  }
  function settingsUsageKindFix() {
    const translation = translated(currentLanguage())?.settingsUsageKindFix;
    if (typeof translation === "string") return translation;
    return `Fixes`;
  }
  function settingsUsageKindImplement() {
    const translation = translated(currentLanguage())?.settingsUsageKindImplement;
    if (typeof translation === "string") return translation;
    return `Implementation`;
  }
  function settingsUsageKindOperation() {
    const translation = translated(currentLanguage())?.settingsUsageKindOperation;
    if (typeof translation === "string") return translation;
    return `Operations`;
  }
  function settingsUsageKindOther() {
    const translation = translated(currentLanguage())?.settingsUsageKindOther;
    if (typeof translation === "string") return translation;
    return `Other task work`;
  }
  function settingsUsageKindPlan() {
    const translation = translated(currentLanguage())?.settingsUsageKindPlan;
    if (typeof translation === "string") return translation;
    return `Plans`;
  }
  function settingsUsageKindReproduce() {
    const translation = translated(currentLanguage())?.settingsUsageKindReproduce;
    if (typeof translation === "string") return translation;
    return `Issue reproduction`;
  }
  function settingsUsageKindResearch() {
    const translation = translated(currentLanguage())?.settingsUsageKindResearch;
    if (typeof translation === "string") return translation;
    return `Research`;
  }
  function settingsUsageKindRetrieval() {
    const translation = translated(currentLanguage())?.settingsUsageKindRetrieval;
    if (typeof translation === "string") return translation;
    return `Lookups and explanations`;
  }
  function settingsUsageKindReview() {
    const translation = translated(currentLanguage())?.settingsUsageKindReview;
    if (typeof translation === "string") return translation;
    return `Reviews`;
  }
  function settingsUsageMilestoneFinished(input) {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneFinished;
    if (typeof translation === "function") return translation(input);
    const count = input.count;
    return `${count} tasks finished`;
  }
  function settingsUsageMilestoneFinishedOne() {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneFinishedOne;
    if (typeof translation === "string") return translation;
    return `1 task finished`;
  }
  function settingsUsageMilestoneFirst() {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneFirst;
    if (typeof translation === "string") return translation;
    return `First milestone at 1`;
  }
  function settingsUsageMilestoneNext(input) {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneNext;
    if (typeof translation === "function") return translation(input);
    const count = input.count;
    return `Next milestone at ${count}`;
  }
  function settingsUsageMilestoneNone() {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneNone;
    if (typeof translation === "string") return translation;
    return `No tasks finished yet`;
  }
  function settingsUsageMilestoneNote() {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneNote;
    if (typeof translation === "string") return translation;
    return `All retained history. Progress comes from finished work, not more tokens.`;
  }
  function settingsUsageMilestoneReached(input) {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneReached;
    if (typeof translation === "function") return translation(input);
    const count = input.count;
    return `Reached ${count}`;
  }
  function settingsUsageMilestoneTitle(input) {
    const translation = translated(currentLanguage())?.settingsUsageMilestoneTitle;
    if (typeof translation === "function") return translation(input);
    const finished = input.finished;
    const where = input.where;
    return `${finished} · ${where}`;
  }
  function settingsUsageModelLineRecorded(input) {
    const translation = translated(currentLanguage())?.settingsUsageModelLineRecorded;
    if (typeof translation === "function") return translation(input);
    const provider = input.provider;
    return `${provider} · Recorded model`;
  }
  function settingsUsageModelNotRecorded() {
    const translation = translated(currentLanguage())?.settingsUsageModelNotRecorded;
    if (typeof translation === "string") return translation;
    return `Model not recorded`;
  }
  function settingsUsageModelsTokens() {
    const translation = translated(currentLanguage())?.settingsUsageModelsTokens;
    if (typeof translation === "string") return translation;
    return `Tokens per model`;
  }
  function settingsUsageModelsUsd() {
    const translation = translated(currentLanguage())?.settingsUsageModelsUsd;
    if (typeof translation === "string") return translation;
    return `Estimated dollars per model`;
  }
  function settingsUsageNoActivity() {
    const translation = translated(currentLanguage())?.settingsUsageNoActivity;
    if (typeof translation === "string") return translation;
    return `No activity`;
  }
  function settingsUsageNotAvailable() {
    const translation = translated(currentLanguage())?.settingsUsageNotAvailable;
    if (typeof translation === "string") return translation;
    return `Not available`;
  }
  function settingsUsageNothingRecorded() {
    const translation = translated(currentLanguage())?.settingsUsageNothingRecorded;
    if (typeof translation === "string") return translation;
    return `Nothing recorded yet`;
  }
  function settingsUsagePeriod30d() {
    const translation = translated(currentLanguage())?.settingsUsagePeriod30d;
    if (typeof translation === "string") return translation;
    return `Last 30 days`;
  }
  function settingsUsagePeriod7d() {
    const translation = translated(currentLanguage())?.settingsUsagePeriod7d;
    if (typeof translation === "string") return translation;
    return `Last 7 days`;
  }
  function settingsUsagePeriodAll() {
    const translation = translated(currentLanguage())?.settingsUsagePeriodAll;
    if (typeof translation === "string") return translation;
    return `All recorded time`;
  }
  function settingsUsagePeriodRange(input) {
    const translation = translated(currentLanguage())?.settingsUsagePeriodRange;
    if (typeof translation === "function") return translation(input);
    const first = input.first;
    const last = input.last;
    return `${first}–${last} · Local dates`;
  }
  function settingsUsagePeriodSince(input) {
    const translation = translated(currentLanguage())?.settingsUsagePeriodSince;
    if (typeof translation === "function") return translation(input);
    const date2 = input.date;
    return `Since ${date2} · Local dates`;
  }
  function settingsUsagePriced(input) {
    const translation = translated(currentLanguage())?.settingsUsagePriced;
    if (typeof translation === "function") return translation(input);
    const priced = input.priced;
    const records = input.records;
    return `${priced} of ${records} records priced`;
  }
  function settingsUsageProjectUnavailable() {
    const translation = translated(currentLanguage())?.settingsUsageProjectUnavailable;
    if (typeof translation === "string") return translation;
    return `Project unavailable`;
  }
  function settingsUsageProviderNotRecorded() {
    const translation = translated(currentLanguage())?.settingsUsageProviderNotRecorded;
    if (typeof translation === "string") return translation;
    return `Provider not recorded`;
  }
  function settingsUsageReadoutEstimate() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutEstimate;
    if (typeof translation === "string") return translation;
    return `Estimated value · USD`;
  }
  function settingsUsageReadoutFinished() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutFinished;
    if (typeof translation === "string") return translation;
    return `Tasks finished`;
  }
  function settingsUsageReadoutFinishedNote() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutFinishedNote;
    if (typeof translation === "string") return translation;
    return `In this period and work`;
  }
  function settingsUsageReadoutKnownEstimate() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutKnownEstimate;
    if (typeof translation === "string") return translation;
    return `Known estimate · USD`;
  }
  function settingsUsageReadoutModelsNote() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutModelsNote;
    if (typeof translation === "string") return translation;
    return `Across the selected work`;
  }
  function settingsUsageReadoutModelsUsed() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutModelsUsed;
    if (typeof translation === "string") return translation;
    return `Models used`;
  }
  function settingsUsageReadoutRecordedModels() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutRecordedModels;
    if (typeof translation === "string") return translation;
    return `Recorded models`;
  }
  function settingsUsageReadoutTokens() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutTokens;
    if (typeof translation === "string") return translation;
    return `Recorded tokens`;
  }
  function settingsUsageReadoutTokensComplete() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutTokensComplete;
    if (typeof translation === "string") return translation;
    return `Input, output and cache`;
  }
  function settingsUsageReadoutTokensPartial() {
    const translation = translated(currentLanguage())?.settingsUsageReadoutTokensPartial;
    if (typeof translation === "string") return translation;
    return `Reported categories only`;
  }
  function settingsUsageScopeFirstmate() {
    const translation = translated(currentLanguage())?.settingsUsageScopeFirstmate;
    if (typeof translation === "string") return translation;
    return `First mate`;
  }
  function settingsUsageScopeOther() {
    const translation = translated(currentLanguage())?.settingsUsageScopeOther;
    if (typeof translation === "string") return translation;
    return `Other work`;
  }
  function settingsUsageSummary(input) {
    const translation = translated(currentLanguage())?.settingsUsageSummary;
    if (typeof translation === "function") return translation(input);
    const period = input.period;
    const tokens = input.tokens;
    return `${tokens} tokens · ${period}`;
  }
  function settingsUsageTokensRecorded(input) {
    const translation = translated(currentLanguage())?.settingsUsageTokensRecorded;
    if (typeof translation === "function") return translation(input);
    const tokens = input.tokens;
    return `${tokens} tokens recorded, no price`;
  }
  function settingsUsageUnitTokens() {
    const translation = translated(currentLanguage())?.settingsUsageUnitTokens;
    if (typeof translation === "string") return translation;
    return `Tokens`;
  }
  function settingsUsageUnitUsd() {
    const translation = translated(currentLanguage())?.settingsUsageUnitUsd;
    if (typeof translation === "string") return translation;
    return `Estimated $`;
  }
  function settingsUsageWhereHeading() {
    const translation = translated(currentLanguage())?.settingsUsageWhereHeading;
    if (typeof translation === "string") return translation;
    return `Where it went`;
  }
  function settingsUsageWhereLegend() {
    const translation = translated(currentLanguage())?.settingsUsageWhereLegend;
    if (typeof translation === "string") return translation;
    return `Each subtotal includes the model calls made for its tasks.`;
  }
  const saidTimeSchema = strictObject({ time: number() });
  const leafFillSchema = union([string(), number(), saidTimeSchema]);
  const saidPartSchema = strictObject({
    m: string(),
    a: record(string(), leafFillSchema).optional()
  });
  const saidSchema = strictObject({
    m: string(),
    a: record(string(), union([leafFillSchema, saidPartSchema])).optional()
  });
  array(union([string(), saidSchema])).min(1);
  array(strictObject({ text: string(), said: saidSchema }));
  const rigorSchema = _enum(["quick", "standard", "reviewed"]);
  _enum(["pass", "findings", "blocked"]);
  _enum(["low", "medium", "high"]);
  const findingSeveritySchema = _enum(["error", "warning", "info"]);
  const findingActionSchema = _enum(["auto-fix", "ask-user", "no-op"]);
  object({
    id: string().trim().min(1).max(64),
    severity: findingSeveritySchema,
    file: string().trim().min(1).optional(),
    line: number().int().min(1).optional(),
    text: string().trim().min(1).max(4e3),
    action: findingActionSchema
  });
  const CARD_SECTION_PLACES = [
    "why",
    "what-changed",
    "before-after",
    "checked",
    "how-it-was-checked",
    "heading"
  ];
  const CARD_SECTION_RECORDS = ["live-validation", "checked", "verification"];
  function isCardSectionRecord(id) {
    return CARD_SECTION_RECORDS.includes(id);
  }
  const sectionId = string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64);
  const sectionTitle = string().trim().min(1).max(100);
  const order = number().int().min(0).max(1e3);
  const SECTION_DATA_MAX = 2e4;
  const sectionData = json().refine((data) => JSON.stringify(data).length <= SECTION_DATA_MAX, {
    // i18n-exempt: served to the crewmate as a tool answer
    message: "A section's data is at most 20,000 characters of JSON."
  });
  const cardSectionDeclarationSchema = strictObject({
    id: sectionId,
    title: sectionTitle,
    place: _enum(CARD_SECTION_PLACES),
    order: order.optional(),
    /** The host record the data comes from, in place of the crewmate (`CARD_SECTION_RECORDS`). */
    from: _enum(CARD_SECTION_RECORDS).optional(),
    /** A JSON Schema file the data must match: the crewmate's, or the host's for a section drawn from a record. */
    schema: string().min(1),
    /** The card template, filled with each value escaped as HTML text. */
    card: string().min(1),
    /** The pull request template, filled with each value escaped as Markdown text. */
    pullRequest: string().min(1),
    /** Shared files the templates draw with `{{>name}}`, by name. */
    partials: record(string().regex(/^[A-Za-z0-9_-]+$/), string().min(1)).optional(),
    /**
     * A state on the merge card's foot counting a list in the data
     * (docs/card-authoring.md, "The fact strip"): `label` and `value` name
     * words in the runbook's `messages/<language>.json`, `value` filled with
     * `{count}`, and `count` names the list. `rest` is a template whose plain
     * text the state shows on rest.
     */
    foot: strictObject({
      label: string().min(1),
      value: string().min(1),
      count: string().min(1),
      rest: string().min(1).optional()
    }).optional()
  }).superRefine((section, context) => {
    if (section.from !== void 0 && section.from !== section.id)
      context.addIssue({
        code: "custom",
        path: ["id"],
        // i18n-exempt: a runbook author's manifest problem, shown with the runbook
        message: `A section drawn from the ${section.from} record has the id ${section.from}.`
      });
    else if (section.from === void 0 && isCardSectionRecord(section.id))
      context.addIssue({
        code: "custom",
        path: ["from"],
        // i18n-exempt: a runbook author's manifest problem, shown with the runbook
        message: `The id ${section.id} belongs to the host's ${section.id} record: declare "from": "${section.id}" to redraw it, or choose another id.`
      });
  });
  const cardSectionAskSchema = union([sectionId, array(sectionId).min(1).max(8)]);
  const declaredSectionSchema = strictObject({ id: sectionId, data: sectionData });
  const pullRequestLines = array(string().trim().min(1).max(1e3)).min(1).max(20);
  const DECLARED_FIELDS = ["id", "data"];
  const FREE_FIELDS = ["title", "place", "body", "text"];
  strictObject({
    id: sectionId.optional(),
    data: record(string(), unknown()).optional(),
    title: sectionTitle.optional(),
    place: _enum(CARD_SECTION_PLACES).optional(),
    order: order.optional(),
    body: string().min(1).max(4096).optional(),
    text: pullRequestLines.optional()
  }).superRefine((section, context) => {
    const given = (fields) => fields.filter((field) => section[field] !== void 0);
    const declared = given(DECLARED_FIELDS);
    const free = given([...FREE_FIELDS, "order"]);
    if (declared.length && free.length)
      context.addIssue({
        code: "custom",
        // i18n-exempt: served to the crewmate as a tool answer
        message: `A section is {id, data} or your own {title, place, order?, body, text}, never both; this one gives ${[...declared, ...free].join(", ")}.`
      });
    else if (declared.length && declared.length !== DECLARED_FIELDS.length)
      context.addIssue({
        code: "custom",
        // i18n-exempt: served to the crewmate as a tool answer
        message: "A declared section gives both id and data."
      });
    else if (!declared.length && given(FREE_FIELDS).length !== FREE_FIELDS.length)
      context.addIssue({
        code: "custom",
        // i18n-exempt: served to the crewmate as a tool answer
        message: "Your own section gives title, place, body and text."
      });
    else if (section.data !== void 0 && JSON.stringify(section.data).length > SECTION_DATA_MAX)
      context.addIssue({
        code: "custom",
        path: ["data"],
        // i18n-exempt: served to the crewmate as a tool answer
        message: "A section's data is at most 20,000 characters of JSON."
      });
  });
  const cardMarkup = string().max(6e4);
  const stagedFreeSectionSchema = strictObject({
    title: sectionTitle,
    place: _enum(CARD_SECTION_PLACES),
    order: order.optional(),
    card: cardMarkup.min(1),
    text: pullRequestLines
  });
  union([declaredSectionSchema, stagedFreeSectionSchema]);
  const languageWords = record(string().max(16), string().max(200)).refine((words) => typeof words.en === "string", { message: "English words are required." });
  strictObject({
    /** The declared section's id; absent for the crewmate's own. */
    id: sectionId.optional(),
    title: sectionTitle,
    place: _enum(CARD_SECTION_PLACES),
    order: order.optional(),
    data: json().optional(),
    card: cardMarkup,
    markdown: cardMarkup,
    foot: strictObject({
      label: languageWords,
      value: languageWords,
      rest: string().max(2e3).optional()
    }).optional()
  });
  const fileNamePatternSchema = string().min(1).max(200).refine(
    (pattern) => !pattern.includes("\\") && pattern.split("/").every((part) => part !== "" && part !== "." && part !== ".."),
    // i18n-exempt: a runbook author's reason, which the listing check prints
    "Name files by patterns such as *.css or res/**/*.xml, with no leading or doubled slash."
  );
  const HEARTBEAT_WAKE = "heartbeat";
  const PULL_REQUEST_COMMENTS_WAKE = "pull-request-comments";
  const RUNBOOK_WAKES = [PULL_REQUEST_COMMENTS_WAKE, HEARTBEAT_WAKE];
  const offerId = string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const messageKey = string().regex(/^[A-Za-z][A-Za-z0-9]*$/);
  const readerOfferChoiceSchema = strictObject({
    id: offerId,
    label: messageKey,
    help: messageKey,
    effect: string(),
    /** The captain's From now on may keep this choice as an automation's standing answer. */
    stands: literal(true).optional(),
    /** The choice a row comes picked with; exactly one per offer. */
    picked: literal(true).optional()
  });
  const readerOfferDeclarationSchema = strictObject({
    id: offerId,
    /** How the row names how its task starts, such as Reproduce first. */
    label: messageKey,
    /** The row's choices' legend, such as When to start it. */
    legend: messageKey,
    /** The From now on tick's words, filling `{rule}`; absent, no choice can stand. */
    always: messageKey.optional(),
    kind: string(),
    internalStep: literal(true).optional(),
    /** A JSON Schema file the task's typed result answers. */
    result: string().optional(),
    /** The filed task's brief, a template of the runbook's that fills `goal` and `why`. */
    brief: string(),
    choices: array(readerOfferChoiceSchema).min(2).max(5)
  });
  const BATCHED_PULL_REQUESTS_OFFER = "batched-pull-requests";
  const CLEANUP_LOOK_OFFER = "cleanup-look";
  const FSEVENTSD_WATCH_OFFER = "fseventsd-watch";
  const RUNBOOK_OFFERS = [
    BATCHED_PULL_REQUESTS_OFFER,
    CLEANUP_LOOK_OFFER,
    FSEVENTSD_WATCH_OFFER
  ];
  const runbookMatchSchema = strictObject({
    kind: array(string()).optional(),
    place: array(_enum(["project", "personal"])).optional(),
    delivery: array(string()).optional(),
    care: array(string()).optional(),
    backend: array(string()).optional(),
    project: array(string()).optional(),
    /** Whether the task is a side-effect task (`shape.side_effect`, docs/task-graph.md). */
    sideEffect: array(boolean()).optional(),
    /** Whether the task is an unsafe data reader (`shape.unsafe_data_reader`, docs/agents-reach.md). */
    reader: array(boolean()).optional(),
    /**
     * Patterns of file names: the section reaches only a review, and only while
     * the change it reads touches a match (docs/runbooks.md, "Reach by file names").
     */
    changes: array(fileNamePatternSchema).max(100).optional()
  });
  const runbookSectionSchema = strictObject({
    file: string(),
    when: runbookMatchSchema.optional(),
    /**
     * The card sections every story of a crewmate served this section gives
     * (docs/runbooks.md, "Card sections"): once a conversation was served it,
     * the host refuses a story without one, so the ask is kept as a fact and
     * never parsed from the section's words.
     */
    asks: array(cardSectionAskSchema).max(8).optional()
  });
  const runbookIdSchema = string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  function projectRunbookIdSchema() {
    return string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*@[A-Za-z0-9_-]{1,64}$/);
  }
  strictObject({
    id: runbookIdSchema,
    name: string().min(1),
    description: string(),
    author: string().min(1).optional(),
    version: string().min(1).optional(),
    panels: array(string()).optional(),
    firstmate: string().optional(),
    /**
     * The moment the first mate reads its first-mate guide, as the one line
     * the guide index serves in its place (docs/runbooks.md, "Serving and
     * switches"); absent, the description stands in.
     */
    firstmateWhen: string().min(1).optional(),
    crew: union([runbookSectionSchema, array(runbookSectionSchema)]).optional(),
    skills: string().optional(),
    parts: string().optional(),
    projects: array(string()).optional(),
    /**
     * Patterns of file names: the crew sections and skills reach only a task
     * whose project tracks a match, or is new (`projectHoldsFile`,
     * docs/runbooks.md, "Reach by file names").
     */
    files: array(fileNamePatternSchema).max(100).optional(),
    replaces: string().optional(),
    /** Kept when reading or copying older manifests, never interpreted by the host. */
    naming: object({
      pattern: string(),
      message: string(),
      compose: string().optional(),
      footer: string().optional()
    }).optional(),
    /** Off until its switch is turned on, for a runbook that ships as an experiment. */
    startsOff: literal(true).optional(),
    /**
     * The host's wakes this runbook asks for while it is on, such as new
     * comments on a pull request (`RUNBOOK_WAKES`, docs/runbooks.md "Built-ins").
     */
    wakes: array(_enum(RUNBOOK_WAKES)).optional(),
    /** The choices this runbook offers while it is on (`RUNBOOK_OFFERS`). */
    offers: array(_enum(RUNBOOK_OFFERS)).optional(),
    /** The merge card sections this runbook declares in its own files (docs/runbooks.md, "Card sections"). */
    cardSections: array(cardSectionDeclarationSchema).max(8).optional(),
    /**
     * The kinds of task an unsafe data reader may propose from an open issue,
     * with the choices its row gives the captain (docs/runbooks.md, "Reader offers").
     */
    readerOffers: array(readerOfferDeclarationSchema).max(8).optional()
  });
  const PROJECT_RUNBOOK_CHANGED_FILES = 50;
  const PROJECT_RUNBOOK_CHANGE_TEXT = 16 * 1024;
  function projectRunbookViewSchema() {
    return strictObject({
      /** The project it serves, by its id and name. */
      id: string(),
      name: string(),
      repository: strictObject({ id: string(), name: string() }),
      /** Its folder's name under `.infinitary/runbooks/`. */
      folder: string(),
      /** The commit it serves, once added, or the one its folder was last read at. */
      commit: string().optional(),
      /** Its add card is up, waiting for the captain's Add it. */
      asking: literal(true).optional(),
      /**
       * An administrator's `disableRepositorySkills` keeps it from serving
       * (docs/managed-policy.md): its row says why, with no switch.
       */
      policyOff: literal(true).optional(),
      /** The built-in runbook it turns off for this project's tasks while it is on. */
      replaces: string().optional(),
      /** The panel folders its manifest lists, each shown while it is on (docs/project-files.md, "Panels"). */
      panels: array(string()).optional(),
      /**
       * A change to its folder the captain did not merge, or one that asks a
       * panel for more, waiting while the version added keeps serving.
       */
      waiting: projectFolderWaitingSchema().optional()
    });
  }
  function projectFolderWaitingSchema() {
    return strictObject({
      commit: string(),
      removed: literal(true).optional(),
      more: literal(true).optional(),
      files: array(
        strictObject({
          path: string(),
          change: _enum(["add", "edit", "remove"]),
          before: string().max(PROJECT_RUNBOOK_CHANGE_TEXT).optional(),
          after: string().max(PROJECT_RUNBOOK_CHANGE_TEXT).optional()
        })
      ).max(PROJECT_RUNBOOK_CHANGED_FILES)
    });
  }
  strictObject({
    id: string(),
    name: string(),
    description: string(),
    enabled: boolean(),
    path: string().optional(),
    source: _enum(["builtin", "installed", "personal"]).optional(),
    error: string().optional(),
    /**
     * The organization's policy keeps the person's own runbooks from being
     * served (`disablePersonalResources`, docs/managed-policy.md): a personal
     * one shows why, quietly, with no switch.
     */
    policyOff: literal(true).optional(),
    /**
     * The organization's policy no longer allows the place this added runbook
     * came from (`allowedInstallSources`, docs/managed-policy.md): it is not
     * served, and its row says so with Remove in place of its switch.
     */
    policyBlocked: literal(true).optional(),
    /**
     * The organization's policy locks this runbook on or off (`runbooks`,
     * docs/managed-policy.md): it shows its state and who set it, with no switch.
     */
    policyLocked: literal(true).optional(),
    /**
     * The name of the runbook the policy keeps on in this built-in's place
     * (`runbooks`, docs/managed-policy.md): the built-in is kept off, and its
     * row says which runbook replaces it, with no switch.
     */
    policyReplacedBy: string().optional(),
    /**
     * The panels it shows on the rail while it is on (docs/runbooks.md,
     * "Panels"), each by its panel id and title; absent when it lists none.
     */
    panels: array(strictObject({ id: string(), title: string() })).optional(),
    /**
     * A runbook from a repository's own `.infinitary/runbooks/` folder
     * (docs/project-files.md, "Runbooks"), which carries no `source`, so a
     * side from before lists it with yours: the project it serves, the
     * repository and commit it comes from, and what waits on the captain.
     */
    project: projectRunbookViewSchema().optional()
  });
  record(string(), boolean());
  strictObject({
    name: string().regex(/^[a-zA-Z0-9_-]+$/),
    files: record(string(), string())
  });
  strictObject({
    id: union([runbookIdSchema, projectRunbookIdSchema()]),
    /**
     * `project` is sent only to a computer that lists `project-runbooks`; an
     * older one gets no turn on a task served one (docs/project-files.md, "Runbooks").
     */
    source: _enum(["builtin", "installed", "personal", "project"])
  });
  const staySchema = number().int().positive();
  const placedTaskIdSchema = string().regex(/^[A-Za-z0-9_-]{1,64}$/);
  string().min(1).max(128);
  const commitSchema = string().regex(/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/);
  object({
    task: placedTaskIdSchema,
    headSha: commitSchema,
    /** The last base assigned to this copy; refuse to replace any other commits. */
    previousHead: commitSchema.optional()
  });
  string().min(1).max(4096);
  object({ ok: literal(true) });
  function isWorkingBranchName(name) {
    if (name.length < 1 || name.length > 250) return false;
    if (name.startsWith("-") || name.startsWith("/") || name.endsWith("/") || name.endsWith("."))
      return false;
    if (name.includes("..") || name.includes("@{") || name.includes("//") || name.includes("\\"))
      return false;
    return /^[\p{L}\p{N}._/-]+$/u.test(name);
  }
  const workingBranchSchema = string().trim().min(1).max(250).refine(isWorkingBranchName, {
    // i18n-exempt: a tool answer, not shown in the window
    message: "Not a branch name."
  });
  const PROJECT_FOLDER = ".infinitary";
  const PROJECT_SETTINGS_PATH = `${PROJECT_FOLDER}/settings.json`;
  const clock = string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
  const WEEKDAYS$1 = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday"
  ];
  const projectRuleWhenSchema = discriminatedUnion("kind", [
    strictObject({ kind: literal("every"), minutes: number().int().min(1) }),
    strictObject({
      kind: literal("daily"),
      times: array(clock).min(1),
      timeZone: string().min(1).max(64).optional()
    }),
    strictObject({
      kind: literal("weekly"),
      days: array(_enum(WEEKDAYS$1)).min(1).max(7),
      times: array(clock).min(1),
      timeZone: string().min(1).max(64).optional()
    }),
    strictObject({
      kind: literal("once"),
      at: datetime({ offset: true })
    })
  ]);
  strictObject({
    $schema: string().optional(),
    name: string().trim().min(1).max(80),
    when: projectRuleWhenSchema
  });
  strictObject({
    $schema: string().optional(),
    scope: string().trim().min(1).max(4e3).optional(),
    rigor: rigorSchema.optional(),
    requireChecks: boolean().optional(),
    workingBranch: workingBranchSchema.optional(),
    ownPlaceCommands: array(string().trim().min(1)).optional()
  });
  const PROJECT_FILE_SETTING_KEYS = [
    "scope",
    "rigor",
    "requireChecks",
    "workingBranch"
  ];
  const projectFileSettingsSchema = strictObject({
    scope: string().optional(),
    rigor: rigorSchema.optional(),
    requireChecks: boolean().optional(),
    workingBranch: string().optional()
  });
  strictObject({
    commit: commitSchema,
    at: number(),
    settings: projectFileSettingsSchema
  });
  discriminatedUnion("change", [
    strictObject({
      key: _enum(PROJECT_FILE_SETTING_KEYS),
      change: literal("set"),
      to: union([string(), boolean()])
    }),
    strictObject({ key: _enum(PROJECT_FILE_SETTING_KEYS), change: literal("remove") })
  ]);
  const repoFileSettingsSchema = object({
    /** The commit the applied settings came from; absent while none applied yet. */
    commit: string().optional(),
    settings: projectFileSettingsSchema,
    saved: object({
      scope: string().nullable(),
      rigor: rigorSchema.nullable(),
      requireChecks: boolean(),
      /** Absent from an older home, which kept no working branch. */
      workingBranch: string().nullable().optional()
    }),
    pending: object({ commit: string(), settings: projectFileSettingsSchema }).optional()
  });
  const projectFileFaultSchema = discriminatedUnion("kind", [
    strictObject({ kind: literal("too-large"), path: string(), limit: number().int() }),
    strictObject({ kind: literal("not-text"), path: string() }),
    strictObject({ kind: literal("not-json"), path: string() }),
    strictObject({ kind: literal("grant"), path: string(), key: string() }),
    strictObject({ kind: literal("unknown-key"), path: string(), key: string() }),
    strictObject({ kind: literal("invalid"), path: string(), field: string() }),
    strictObject({ kind: literal("too-often"), path: string(), minutes: number().int() }),
    strictObject({ kind: literal("times-apart"), path: string(), minutes: number().int() }),
    strictObject({ kind: literal("time-zone"), path: string(), zone: string() }),
    strictObject({ kind: literal("passed"), path: string() }),
    strictObject({ kind: literal("empty-prompt"), path: string() }),
    strictObject({ kind: literal("unpaired"), path: string(), missing: string() }),
    strictObject({ kind: literal("bad-key"), path: string() }),
    strictObject({ kind: literal("unknown-file"), path: string() })
  ]);
  strictObject({
    path: string().min(1).max(512),
    change: _enum(["add", "edit", "remove"])
  });
  const hourSchema = number().int().min(0).max(23);
  const minuteSchema = number().int().min(0).max(59);
  const timeZoneSchema = string().min(1).max(64);
  const alsoAtSchema = array(strictObject({ hour: hourSchema, minute: minuteSchema })).min(1).optional();
  const automationEventFilterSchema = record(string(), string());
  const automationSpecSchema = discriminatedUnion("kind", [
    strictObject({ kind: literal("every"), minutes: number().int().min(1) }),
    strictObject({
      kind: literal("daily"),
      hour: hourSchema,
      minute: minuteSchema,
      alsoAt: alsoAtSchema,
      /** Absent on a rule made before time zones: it follows this computer's clock. */
      timeZone: timeZoneSchema.optional()
    }),
    strictObject({
      kind: literal("weekly"),
      /** The weekdays it runs on, 0 for Sunday through 6 for Saturday. */
      days: array(number().int().min(0).max(6)).min(1).max(7),
      hour: hourSchema,
      minute: minuteSchema,
      alsoAt: alsoAtSchema,
      timeZone: timeZoneSchema
    }),
    strictObject({ kind: literal("once"), at: number().int() }),
    /**
     * When something happens (docs/automation.md, "Events"): each time one of
     * the events an integration declares arrives. The app looks at that
     * integration's declared cadence on its one tick.
     */
    strictObject({
      kind: literal("event"),
      /** The integration's id (src/shared/integrations.ts). */
      integration: string().min(1).max(48),
      /** One of the events its kind declares, by name. */
      event: string().min(1).max(48),
      /** Only fields the integration event declares; omitted means its defaults. */
      filter: automationEventFilterSchema.optional(),
      /**
       * What the rule waits for, in words (docs/automation.md, "The event
       * screen"): with the event screen on, an event the decision model reads
       * as plainly not this skips the first mate. Absent, nothing is screened.
       */
      waitsFor: string().min(1).optional()
    })
  ]);
  function automationTimes(spec) {
    return [{ hour: spec.hour, minute: spec.minute }, ...spec.alsoAt ?? []];
  }
  const automationStateSchema = _enum(["draft", "enabled", "paused", "completed"]);
  strictObject({
    version: number().int(),
    text: string(),
    at: number(),
    revision: number().int(),
    by: _enum(["crewmate", "captain"]),
    task: strictObject({ id: string(), key: string(), title: string() }).optional()
  });
  const standingId = string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const automationStandingStartsSchema = record(standingId, standingId).refine(
    (answers) => Object.keys(answers).length <= 16,
    // i18n-exempt: a refusal served to the first mate's model
    "A rule keeps at most 16 standing answers."
  );
  const automationRuleSchema = strictObject({
    id: string(),
    /** Absent when nobody named it. */
    name: string().optional(),
    state: automationStateSchema,
    spec: automationSpecSchema,
    prompt: string(),
    /** The project its prompt is about, when it has one. */
    projectId: string().optional(),
    /** Its standing answers to offers to start work; absent when it has none. */
    standingStarts: automationStandingStartsSchema.optional(),
    revision: number().int(),
    /** The next run; null unless the rule is enabled. */
    nextFire: number().nullable(),
    /** When it last ran, or null if it never has. */
    lastFired: number().nullable(),
    /** Whether a captain request or edit stands behind the rule (its saved authority). */
    captainRequested: boolean(),
    /**
     * What an event rule listens for, in its integration's own words ("An
     * item arrives in Stand-in"); absent on a schedule, or while its
     * integration is not connected.
     */
    when: string().optional(),
    /**
     * Why an event rule waits though its integration's id is connected: that
     * id stands for another connection now, or the rule was saved before the
     * app could tell (docs/automation.md, "Events"). Saving it with
     * `reconnect` picks what is connected now.
     */
    stopped: string().optional(),
    /**
     * Why `stopped` is set: `connection` for a removed or replaced connection
     * or a rule saved before rules kept one, which a save with `reconnect`
     * picks again; `use-on` for a connection whose Use on keeps the rule's
     * project out, which no save of the rule changes. Absent from a home older
     * than the `integration-use-on` change, whose only stop is `connection`.
     */
    stoppedBy: _enum(["connection", "use-on"]).optional(),
    /**
     * A turned-on event rule whose every look failed for an hour
     * (docs/automation.md, "When every look fails"): when the first failed look
     * was, and what the newest answered, in the integration's own words. It
     * keeps looking, and this goes once a look answers.
     */
    failing: strictObject({ since: number(), reason: string() }).optional(),
    /**
     * Set on the Heartbeat runbook's rule alone, for a side older than the
     * `automation-rule-runbook` change, which reads `runbook` in its place.
     */
    brought: literal("heartbeat").optional(),
    /**
     * The runbook the rule comes with (docs/automation.md, "Rules a runbook
     * brings"), by the id it serves under and its name: it goes when that
     * runbook stops serving. `brought`: the runbook's folder brings it, so
     * nobody edits or deletes it; Pause and Resume still work. Otherwise the
     * first mate tied a rule it made to the runbook. `builtin`: the runbook is
     * the built-in itself, not a copy, so a side shows its name in the app's
     * words as Settings, Runbooks does; `name` stays its manifest's English.
     */
    runbook: strictObject({
      id: string(),
      name: string(),
      brought: boolean(),
      builtin: literal(true).optional()
    }).optional(),
    /**
     * The project file that declares the rule (docs/project-files.md): its
     * repository by id and name, the rule's two files, and the default-branch
     * commit whose text it runs. Its name, schedule, prompt and project change
     * only in that file; absent on a rule saved in the app.
     */
    source: strictObject({
      repoId: string(),
      repository: string(),
      json: string(),
      md: string(),
      commit: string()
    }).optional(),
    /**
     * A change to that file the captain did not merge, which runs only after
     * their Apply (`inf:automation:apply` with its commit): the file's new
     * name, schedule and prompt, or `removed` when the change removed the files.
     */
    pending: union([
      strictObject({
        commit: string(),
        name: string(),
        spec: automationSpecSchema,
        prompt: string()
      }),
      strictObject({ commit: string(), removed: literal(true) })
    ]).optional()
  });
  const automationFileFaultsSchema = strictObject({
    repoId: string(),
    commit: string(),
    faults: array(projectFileFaultSchema)
  });
  discriminatedUnion("state", [
    strictObject({
      state: literal("ready"),
      rules: array(automationRuleSchema),
      /** Faults in project files, by repository (`project-file-rules`); absent when none. */
      files: array(automationFileFaultsSchema).optional()
    }),
    strictObject({
      state: literal("unavailable"),
      reason: string(),
      /** The rules as they were last read, since this app started; empty before any read. */
      rules: array(automationRuleSchema),
      files: array(automationFileFaultsSchema).optional()
    })
  ]);
  const automationDeliverySchema = _enum([
    "waiting",
    "retrying",
    "handled",
    "cancelled",
    "sent"
  ]);
  const automationCancelReasonSchema = _enum(["edited", "paused", "cleared"]);
  strictObject({
    id: number().int(),
    revision: number().int(),
    plannedAt: number(),
    firedAt: number(),
    catchUp: boolean(),
    /** Further occurrences folded into this run, by downtime or while it waited. */
    missed: number().int(),
    /** How many events an event rule's run carries; absent on a scheduled run. */
    events: number().int().optional(),
    /**
     * How many of those events the event screen kept from the first mate, as
     * plainly not what the rule waits for; the run is then `cancelled` with
     * no reason (docs/automation.md, "The event screen").
     */
    screened: number().int().optional(),
    prompt: string(),
    delivery: automationDeliverySchema,
    /** When it was handled or cancelled; null while it waits, or for a run recorded before. */
    settledAt: number().nullable(),
    cancelReason: automationCancelReasonSchema.optional(),
    /** The tasks the turn that handled it touched, as they are now. */
    tasks: array(strictObject({ id: string(), key: string(), title: string() })),
    /** The cards that turn showed; `open` while the card is still up. */
    cards: array(strictObject({ id: string(), title: string(), open: boolean() })),
    /**
     * What the run found: the closing words of the first mate's turn that
     * handled it. Absent while it waits, when it was cancelled, when that turn
     * ended without words, and on a run handled before runs kept them.
     */
    found: string().optional(),
    /** The commit a project file rule's run took its text from; absent on an app rule's run. */
    sourceCommit: string().optional()
  });
  strictObject({
    id: string().min(1).optional(),
    name: string().max(80),
    spec: automationSpecSchema,
    prompt: string().min(1),
    /** The project its prompt is about; absent for none. */
    projectId: string().min(1).optional(),
    /**
     * Its standing answers to offers to start work, replacing the ones it had;
     * absent keeps them, so a view that never shows them never clears them.
     */
    standingStarts: automationStandingStartsSchema.optional(),
    /**
     * The review's Turn on: the rule runs once saved. Without it a new rule
     * is saved as a draft, and an existing one keeps its state.
     */
    enable: boolean().optional(),
    /**
     * The person picked the event rule's integration again: it listens to
     * what that id stands for now, even when the id stands for another
     * connection than the one it was saved for.
     */
    reconnect: boolean().optional()
  });
  strictObject({ rule: string().min(1) });
  strictObject({ dates: array(number()) });
  strictObject({
    projectId: string().min(1).optional()
  });
  strictObject({
    lines: array(string()),
    total: number().int().nonnegative()
  });
  const SCHEDULE_DETAILS = [
    {
      id: "time",
      get label() {
        return settingsAutomationInsertScheduledTime();
      },
      token: "{{scheduled time}}"
    },
    {
      id: "zone",
      get label() {
        return settingsAutomationInsertTimeZone();
      },
      token: "{{time zone}}"
    },
    {
      id: "missed",
      get label() {
        return settingsAutomationInsertMissedRuns();
      },
      token: "{{missed runs}}"
    },
    {
      id: "events",
      get label() {
        return settingsAutomationInsertEvents();
      },
      token: "{{events}}"
    }
  ];
  function scheduledTimeWords(at, timeZone) {
    return new Date(at).toLocaleString(SERVED_LOCALE, {
      timeZone,
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short"
    });
  }
  function fillScheduleDetails(prompt, run) {
    const values = {
      time: scheduledTimeWords(run.plannedAt, run.timeZone),
      zone: run.timeZone,
      missed: String(run.missed),
      events: run.events ?? "none"
    };
    const events = SCHEDULE_DETAILS.find((detail) => detail.id === "events")?.token ?? "";
    const placed = run.events !== void 0 && !prompt.includes(events) ? `${prompt}

${events}` : prompt;
    return SCHEDULE_DETAILS.reduce(
      (text, detail) => text.split(detail.token).join(values[detail.id]),
      placed
    );
  }
  const AUTOMATION_STATE_WORDS = {
    get draft() {
      return automationStateDraft();
    },
    get enabled() {
      return automationStateEnabled();
    },
    get paused() {
      return automationStatePaused();
    },
    get completed() {
      return automationStateCompleted();
    }
  };
  const AUTOMATION_STATE_TONES = {
    draft: "ring",
    enabled: "ok",
    paused: "idle",
    completed: "ring"
  };
  function automationStateWords(rule) {
    return rule.failing ? automationStateFailing() : AUTOMATION_STATE_WORDS[rule.state];
  }
  function automationStateTone(rule) {
    return rule.failing ? "danger" : AUTOMATION_STATE_TONES[rule.state];
  }
  function automationLooksFailingWords(failing) {
    const since = formatDateTime(new Date(failing.since), {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
    return [
      automationLooksFailing({ since }),
      automationLooksFailingAnswer({ reason: failing.reason })
    ];
  }
  const WEEKDAYS = [
    { short: settingsAutomationSun, every: automationDaysSundays },
    { short: settingsAutomationMon, every: automationDaysMondays },
    { short: settingsAutomationTue, every: automationDaysTuesdays },
    { short: settingsAutomationWed, every: automationDaysWednesdays },
    { short: settingsAutomationThu, every: automationDaysThursdays },
    { short: settingsAutomationFri, every: automationDaysFridays },
    { short: settingsAutomationSat, every: automationDaysSaturdays }
  ];
  function hereZone$1() {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  function automationClockWords(hour, minute) {
    return formatTime(new Date(2e3, 0, 1, hour, minute), {
      hour: "numeric",
      minute: "2-digit"
    });
  }
  function automationClocksWords(spec) {
    const clocks = automationTimes(spec).sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)).map((time2) => automationClockWords(time2.hour, time2.minute));
    return formatList(clocks);
  }
  function automationDaysWords(days) {
    const set = [...new Set(days)].sort((a, b) => a - b);
    if (set.length === 7) return automationDaysEveryDay();
    if (set.join() === "1,2,3,4,5") return automationDaysWeekdays();
    if (set.join() === "0,6") return automationDaysWeekends();
    if (set.length === 1) return WEEKDAYS[set[0] ?? 0]?.every() ?? "";
    return formatList(set.map((day) => WEEKDAYS[day]?.short() ?? ""));
  }
  function automationZoneWords(zone) {
    const parts = zone.split("/");
    if (parts.length < 2) return zone.replaceAll("_", " ");
    const city = (parts.at(-1) ?? zone).replaceAll("_", " ");
    return `${city} (${parts.slice(0, -1).join("/").replaceAll("_", " ")})`;
  }
  function automationDateWords(ms, timeZone) {
    const elsewhere = timeZone !== void 0 && timeZone !== hereZone$1();
    return formatDateTime(ms, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      ...elsewhere ? { timeZone, timeZoneName: "short" } : {}
    });
  }
  function automationZoneOf(spec) {
    return spec.kind === "daily" || spec.kind === "weekly" ? spec.timeZone : void 0;
  }
  function automationEventWords(label, integration) {
    return `When ${label.charAt(0).toLowerCase()}${label.slice(1)} in ${integration}`;
  }
  function automationWhenWords(spec, when) {
    switch (spec.kind) {
      case "event":
        return when ?? automationWhenEventUnknown();
      case "every":
        if (spec.minutes === 60) return automationWhenEveryHour();
        return spec.minutes % 60 === 0 ? automationWhenEveryHours({ count: spec.minutes / 60 }) : automationWhenEveryMinutes({ count: spec.minutes });
      case "daily":
        return automationWhenDaily({ times: automationClocksWords(spec) });
      case "weekly":
        return automationWhenWeekly({
          days: automationDaysWords(spec.days),
          times: automationClocksWords(spec)
        });
      case "once":
        return automationWhenOnce({ date: automationDateWords(spec.at) });
    }
  }
  function automationRuleTitle(rule) {
    return rule.name || cutText(rule.prompt, 48);
  }
  function automationNextWords(rule) {
    if (rule.state === "enabled" && rule.nextFire !== null) {
      return automationDateWords(rule.nextFire, automationZoneOf(rule.spec));
    }
    return automationStateWords(rule);
  }
  function automationSummary(rules, unreadable = false) {
    const active = rules.filter((rule) => rule.state === "enabled").length;
    const paused = rules.filter((rule) => rule.state === "paused").length;
    const activeWords = settingsPhoneAutomationActive({ count: active });
    const counts = paused > 0 ? settingsPhoneAutomationPaused({ active: activeWords, count: paused }) : activeWords;
    return unreadable ? settingsPhoneAutomationUnreadable({ summary: counts }) : counts;
  }
  const COST_LIMIT_DEFAULT_USD = 50;
  const costLimitSchema = union([
    strictObject({ usd: number().positive().finite() }),
    strictObject({ none: literal(true) })
  ]);
  object({
    limit: costLimitSchema,
    recent: object({
      asked: number().int().nonnegative(),
      tasks: number().int().nonnegative(),
      days: number().int().positive()
    })
  });
  object({
    usd: number().nonnegative(),
    unpriced: number().int().nonnegative(),
    limit: costLimitSchema,
    source: _enum(["task", "project", "app"])
  });
  const SPEND_PERIODS = ["day", "week", "month"];
  const accountBudgetSchema = object({
    usd: number().finite().positive(),
    period: _enum(SPEND_PERIODS)
  });
  const quotaBudgetSchema = accountBudgetSchema.extend({
    spent: number().nonnegative(),
    partial: boolean()
  });
  const panelSignInNameSchema = object({
    signIn: string().min(1),
    name: string().min(1)
  });
  object({ panel: literal(true) });
  const crewSpeedSchema = _enum(["standard", "fast", "ultrafast"]);
  object({
    requested: crewSpeedSchema,
    sent: crewSpeedSchema,
    /** Only a provider reply can confirm service. */
    confirmed: string().optional(),
    reason: string().optional()
  });
  const HERE = {
    this: "this computer"
  };
  const HERE_IN = {
    en: [HERE.this],
    de: ["diesem Computer", "dieser Computer", "diesen Computer", ["dieses Computers", "von {name}"]],
    es: ["esta computadora", "este ordenador", "este equipo"],
    fr: ["cet ordinateur"],
    ja: ["このコンピューター", "このコンピュータ"],
    ko: ["이 컴퓨터"],
    "pt-BR": [
      "este computador",
      "esse computador",
      ["neste computador", "em {name}"],
      ["nesse computador", "em {name}"],
      ["deste computador", "de {name}"],
      ["desse computador", "de {name}"]
    ],
    ru: [
      "этот компьютер",
      "этом компьютере",
      "этого компьютера",
      "этому компьютеру",
      "этим компьютером"
    ],
    vi: ["máy tính này"],
    "zh-Hans": ["这台电脑", "此电脑"],
    "zh-Hant": ["這台電腦", "此電腦"],
    ar: ["هذا الحاسوب", "هذا الكمبيوتر"],
    pl: [
      ["ten komputer", "komputer {name}"],
      ["tego komputera", "komputera {name}"],
      ["temu komputerowi", "komputerowi {name}"],
      ["tym komputerze", "komputerze {name}"],
      ["tym komputerem", "komputerem {name}"]
    ],
    cs: [
      ["tento počítač", "počítač {name}"],
      ["tohoto počítače", "počítače {name}"],
      ["tomuto počítači", "počítači {name}"],
      ["tomto počítači", "počítači {name}"],
      ["tímto počítačem", "počítačem {name}"]
    ]
  };
  const capitalized = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const HERE_FORMS = new Map(
    Object.values(HERE_IN).flat().flatMap((form) => {
      const [said, around] = typeof form === "string" ? [form, "{name}"] : form;
      return [
        [said, around],
        [capitalized(said), capitalized(around)]
      ];
    }).sort(([a], [b]) => b.length - a.length)
  );
  const HERE_PATTERN = new RegExp(
    [...HERE_FORMS.keys()].map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
    "g"
  );
  function hereAt(text, name) {
    const moves = [];
    const named = text.replace(HERE_PATTERN, (phrase, offset) => {
      const around = (HERE_FORMS.get(phrase) ?? "{name}").replace(/\{name\}/i, () => name);
      moves.push({ end: offset + phrase.length, by: around.length - phrase.length });
      return around;
    });
    return {
      text: named,
      at: (offset) => moves.reduce((at, move) => move.end <= offset ? at + move.by : at, offset)
    };
  }
  function hereAs(text, name) {
    return name === null ? text : hereAt(text, name).text;
  }
  const COMPUTER = {
    one: "computer"
  };
  const ANTIGRAVITY_PROVIDER_ID = "google-antigravity";
  const ANTIGRAVITY_TERMS_URL = "https://antigravity.google/terms";
  const ANTIGRAVITY_FAQ_URL = "https://antigravity.google/docs/faq";
  const ANTIGRAVITY_TERMS_REPLY_URL = "https://github.com/google-antigravity/antigravity-cli/issues/2065";
  const ANTIGRAVITY_SIGN_IN_WORDS = {
    get title() {
      return accountsAntigravityWarningTitle();
    },
    sentencesAt(here = HERE.this) {
      return [
        accountsAntigravityWarningRuns({ here }),
        accountsAntigravityWarningClaude(),
        accountsAntigravityWarningSignIn(),
        accountsAntigravityWarningAllowed(),
        accountsAntigravityWarningCrewOnly(),
        accountsAntigravityWarningSuspend(),
        accountsAntigravityWarningFaq()
      ];
    },
    get sentences() {
      return this.sentencesAt();
    },
    get terms() {
      return accountsAntigravityLinkTerms();
    },
    get faq() {
      return accountsAntigravityLinkFaq();
    },
    get reply() {
      return accountsAntigravityLinkReply();
    },
    get go() {
      return accountsAntigravitySignInGo();
    },
    get notNow() {
      return accountsAntigravityNotNow();
    }
  };
  const ANTIGRAVITY_SIGN_IN_WARNING = {
    get title() {
      return ANTIGRAVITY_SIGN_IN_WORDS.title;
    },
    get sentences() {
      return ANTIGRAVITY_SIGN_IN_WORDS.sentences;
    },
    get links() {
      return [
        { label: ANTIGRAVITY_SIGN_IN_WORDS.terms, url: ANTIGRAVITY_TERMS_URL },
        { label: ANTIGRAVITY_SIGN_IN_WORDS.faq, url: ANTIGRAVITY_FAQ_URL },
        { label: ANTIGRAVITY_SIGN_IN_WORDS.reply, url: ANTIGRAVITY_TERMS_REPLY_URL }
      ];
    },
    get go() {
      return ANTIGRAVITY_SIGN_IN_WORDS.go;
    },
    get notNow() {
      return ANTIGRAVITY_SIGN_IN_WORDS.notNow;
    }
  };
  const unavailableSchema = object({
    note: string(),
    detail: string(),
    link: object({ label: string(), url: string() }).optional(),
    appFound: boolean().optional(),
    /**
     * The provider is off for now (`isComingSoonProvider`), not missing a
     * program: the window says the computer's own words, never an install
     * sentence of its own. A computer built before it
     * (`unavailable-coming-soon.md`) sends none.
     */
    comingSoon: literal(true).optional()
  });
  const providerViewSchema = object({
    id: string(),
    name: string(),
    /**
     * Catalog placement. `key` is an API-key sign-in. `escape_hatch` remains
     * so an older view still parses; nothing in the catalog uses it, and the
     * chip labels both as "API key".
     */
    tier: _enum(["subscription", "key", "escape_hatch"]),
    /** Auth methods Pi offers for this provider. */
    authTypes: array(_enum(["oauth", "api_key"])),
    /**
     * Why there is no way in right now, when the provider's backend has a
     * sentence for it and `authTypes` is empty: `note` is the short line on the
     * chip, `detail` the sentence behind it. A Claude account runs the Claude
     * Code the person installed (F14), so a Mac without it says so here.
     * `link` is where the person installs what is missing, drawn beside the
     * chip; `appFound` says the provider's own desktop app is there without
     * the program Infinitary runs (Antigravity's app or IDE without `agy`), so
     * the home can say so in its own words for another computer. A computer
     * built before either (`unavailable-install-link.md`) sends neither.
     */
    unavailable: unavailableSchema.optional(),
    connected: boolean(),
    activeAuthType: _enum(["oauth", "api_key"]).optional(),
    billedPerToken: boolean(),
    /**
     * The provider keeps one account on this computer, on the sign-in its own
     * program keeps (Antigravity while `antigravityMultiAccount` is off): once
     * a row is there the chip adds no other, and rows offer no Make active and
     * no sign-in with another account. A computer built before it
     * (`provider-one-account.md`) sends none.
     */
    oneAccount: literal(true).optional()
  });
  const authPromptSchema = object({
    promptId: string(),
    providerId: string(),
    /** Which account row this prompt belongs to, when a login is account-scoped. */
    accountId: string().optional(),
    kind: _enum(["text", "secret", "select", "manual_code"]),
    message: string(),
    placeholder: string().optional(),
    /**
     * What a text prompt's field starts with, such as a value read from the
     * person's own settings. Absent, the field starts empty.
     */
    value: string().optional(),
    options: array(object({ id: string(), label: string(), description: string().optional() })).optional()
  });
  const authNoticeSchema = object({
    providerId: string(),
    /** Which account row this notice belongs to, when a login is account-scoped. */
    accountId: string().optional(),
    kind: _enum(["info", "auth_url", "device_code", "progress"]),
    message: string(),
    url: string().optional(),
    userCode: string().optional(),
    /**
     * When a device code stops working, in epoch milliseconds, from the
     * provider's own answer (`expires_in`): the code step says the code
     * expired once a sign-in ends past it.
     */
    expiresAt: number().optional(),
    /** Set when the system opener could not launch a browser for this address. */
    openFailed: boolean().optional(),
    /** Set when this sign-in flow offered Pi's headless device_code method. */
    deviceCodeOption: boolean().optional()
  });
  _enum(["pi", "claude", "antigravity"]);
  const CLAUDE_PROVIDER_ID = "anthropic-claude";
  const BEDROCK_PROVIDER_ID = "amazon-bedrock";
  const OPENCODE_GO_PROVIDER_ID = "opencode-go";
  const BEDROCK_PROFILE_UNAVAILABLE = "bedrock_profile_unavailable";
  const PROVIDER_CATALOG = [
    {
      id: "openai-codex",
      name: "Codex",
      tier: "subscription",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      // The app's own tool on the Codex backend's search (`createWebSearchTool`,
      // src/core/pi/codexSearch.ts; INF-10079's plan, part 2).
      crewSearch: { tool: "web_search" },
      // i18n-exempt: a tool's own name
      speedOffer: {
        speeds: ["fast", "ultrafast"],
        tiers: { standard: "default", fast: "priority", ultrafast: "ultrafast" },
        availability: "list",
        refusal: "stream-code",
        keepsCostEstimate: false,
        // i18n-exempt: served to the first mate; the window reads settingsSpeedCostCodex.
        costLine: "Codex Ultrafast uses 8× plan allowance or 6× purchased credits; Fast uses 2.5× allowance or 2× credits.",
        costBrief: "Ultrafast 8× allowance/6× credits",
        // i18n-exempt: served to the first mate
        costMessage: "codex"
      }
    },
    {
      id: "xai",
      name: "Grok",
      tier: "subscription",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      crewSearch: null,
      // xAI priority processing on the same model (INF-13274's plan; measured
      // on a Grok subscription in INF-13278): every listed model served it,
      // the model list names no tiers, and each reply names the tier served.
      speedOffer: {
        speeds: ["fast"],
        tiers: { standard: "default", fast: "priority" },
        availability: "replies",
        refusal: "http-body",
        keepsCostEstimate: true,
        // i18n-exempt: served to the first mate; the window reads settingsSpeedCostGrok.
        costLine: "Grok Fast costs 2× the token rate; on a Grok subscription it can draw about 6× the weekly credits of Standard on Grok 4.5 to 4.7, and 2× on other models.",
        costBrief: "2× token rate, about 6× subscription credits on Grok 4.5-4.7",
        // i18n-exempt: served to the first mate
        costMessage: "grok",
        since: "grok-crew-speed"
      }
    },
    {
      id: CLAUDE_PROVIDER_ID,
      name: "Claude",
      tier: "subscription",
      backend: "claude",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      crewSearch: { tool: "WebSearch", loadsBy: "ToolSearch" }
      // i18n-exempt: the client's tool names
    },
    {
      // Pi offers a device code or a pasted Kimi Code key; the chip starts
      // the code (INF-838).
      id: "kimi-coding",
      name: "Kimi Code",
      tier: "subscription",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      codeSignIn: { site: "Kimi" },
      crewSearch: null
    },
    {
      // Pi's Copilot sign-in presents itself to GitHub as VS Code's Copilot
      // Chat: the client id and editor headers are fixed inside Pi's provider,
      // outside its login options. The captain chose to proceed through Pi
      // knowing this (INF-560, 2026-10-19), and later chose a chip with no
      // note and a code step that says GitHub asks to approve a Copilot app
      // (INF-838, 2026-10-22).
      id: "github-copilot",
      name: "Copilot",
      tier: "subscription",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      codeSignIn: { site: "GitHub", enterprise: true },
      crewSearch: null
    },
    {
      // Pi's own provider: a pasted OpenCode key, the only way in (INF-6873).
      id: OPENCODE_GO_PROVIDER_ID,
      name: "OpenCode Go",
      // i18n-exempt: a product's own name
      tier: "subscription",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      keySignIn: { site: "OpenCode Console" },
      // i18n-exempt: a product's own page name
      crewSearch: null
    },
    {
      // Google's own installed Antigravity program, in its mode for other
      // apps, on the person's own sign-in (INF-3776): crewmates only, each
      // handed a whole task on the program as Google ships it, the use Google's
      // terms and its reply on agy issue #2065 allow. The first mate never
      // runs on it: as the orchestrator it would be the external agent loop
      // the terms forbid (docs/antigravity-client.md, "Google's terms").
      id: ANTIGRAVITY_PROVIDER_ID,
      name: "Antigravity",
      // i18n-exempt: a product's own name
      tier: "subscription",
      backend: "antigravity",
      roles: ["crewmate"],
      accountMode: "one_active",
      signInWarning: ANTIGRAVITY_SIGN_IN_WARNING,
      // The program's own search tool (INF-10079).
      crewSearch: { tool: "search_web" }
      // i18n-exempt: a tool's own name
    },
    {
      id: "openrouter",
      name: "OpenRouter",
      tier: "key",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      crewSearch: null
    },
    {
      id: BEDROCK_PROVIDER_ID,
      name: "Amazon Bedrock",
      tier: "key",
      backend: "pi",
      roles: ["firstmate", "crewmate"],
      accountMode: "spread",
      crewSearch: null
    }
  ];
  const API_KEY_LABEL = "API key";
  function catalogEntry(id) {
    return PROVIDER_CATALOG.find((entry) => entry.id === id);
  }
  function accountModeForProvider(id) {
    return catalogEntry(id)?.accountMode ?? "spread";
  }
  function isOneActiveProvider(id) {
    return accountModeForProvider(id) === "one_active";
  }
  const reasoningSchema = object({
    level: _enum(["off", "minimal", "low", "medium", "high", "xhigh", "max", "default"]),
    lower: _enum(["quick", "capped"]).optional(),
    /**
     * The session runs OpenAI's Persistent level: opened at Max, its crew
     * requests sent as Persistent (docs/model-lists.md, "Persistent"). Only
     * with `level` max, so a reader that knows no Persistent names Max.
     */
    persistent: literal(true).optional()
  });
  object({
    sent: _enum(["persistent", "max"]),
    /** The time budget's end (epoch ms). */
    until: number().int().nonnegative().optional(),
    /** Why the request went at Max. */
    reason: string().max(500).optional()
  });
  object({ until: number().int().nonnegative() }).nullable();
  const slotSchema = _enum(["premium", "high", "medium", "low"]);
  const slotMembershipSchema = union([slotSchema, array(slotSchema)]).transform((value) => Array.isArray(value) ? value : [value]);
  const reasoningChoiceSchema = _enum(["low", "medium", "high", "xhigh", "max"]);
  _enum([...reasoningChoiceSchema.options, "persistent"]);
  const reasoningCapabilitiesSchema = object({
    levels: array(reasoningChoiceSchema),
    fixed: _enum(["off", "default"]).optional(),
    /**
     * The account's own model list names OpenAI's Persistent level for this
     * model (`supported_reasoning_levels`), read within the last day on some
     * account; absent offers none.
     */
    persistent: literal(true).optional()
  });
  const reasoningOverridesSchema = record(
    string(),
    partialRecord(slotSchema, reasoningChoiceSchema)
  );
  object({
    version: literal(1),
    /** offering → slots. An absent key or an empty array is OFF: never auto-picked, still pinnable. */
    assignments: record(string(), slotMembershipSchema),
    /** every offering this install has ever been offered. Seeding only touches keys absent here. */
    seen: array(string()),
    /** Choices survive membership changes; absent means inherit. */
    reasoning: reasoningOverridesSchema.optional(),
    /** Per offering, shared by every account; absent means Standard. */
    speed: record(string(), crewSpeedSchema).optional(),
    /**
     * offering → the levels whose reasoning choice is Persistent. Each such
     * level's `reasoning` choice is Max, so a version that knows no Persistent
     * reads Max and drops this mark when it next saves.
     */
    persistent: record(string(), array(slotSchema)).optional(),
    /**
     * offering → when it arrived as announced news (epoch ms), for the board's
     * "new" mark. Saved, so a later catalog read or a restart keeps the mark
     * until the person changes the model's levels or it has had a week.
     */
    arrived: record(string(), number()).optional()
  });
  record(string(), array(string()));
  const CODEX_CLIENT_VERSION_PATTERN = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
  const servedStartersSchema = object({
    schema: literal(1),
    starters: record(string(), record(string(), array(slotSchema))),
    codexClientVersion: string().regex(CODEX_CLIENT_VERSION_PATTERN).optional().catch(void 0)
  });
  object({
    starters: servedStartersSchema.shape.starters.nullable(),
    checkedAt: number(),
    codexClientVersion: string().regex(CODEX_CLIENT_VERSION_PATTERN).optional()
  });
  const slotModelViewSchema = object({
    /** Pi provider id serving this model (never the quota id). */
    provider: string(),
    providerLabel: string(),
    id: string(),
    label: string(),
    /** empty = off (in no slot); may carry more than one. */
    slots: array(slotSchema),
    reasoningCapabilities: reasoningCapabilitiesSchema.optional(),
    speed: crewSpeedSchema.optional(),
    /** Union of fresh account capabilities, not a promise about a routed account. */
    speeds: array(crewSpeedSchema).optional(),
    /**
     * The speed this model's newest reply to a faster crew request served, on
     * any account, within the last 24 hours, for a provider whose replies are
     * its speed availability (Grok). Absent: no such reply is fresh.
     */
    servedSpeed: crewSpeedSchema.optional(),
    reasoning: partialRecord(
      slotSchema,
      object({
        chosen: reasoningChoiceSchema.optional(),
        /** The choice is Persistent; `chosen` is then Max, which a view that knows no Persistent shows. */
        persistent: literal(true).optional(),
        effective: reasoningSchema.optional()
      })
    ).optional(),
    /**
     * Arrived as announced news after this install had already seen the
     * provider's catalog, within the last week and with its levels untouched since.
     */
    isNew: boolean().optional(),
    /** The computer the model runs on, when it is not this Mac's. */
    place: string().min(1).max(64).optional()
  });
  object({
    /** The listed rows (docs/model-lists.md): what the board shows. */
    models: array(slotModelViewSchema),
    /**
     * Everything else the signed-in accounts serve, for the "use a model by
     * name" controls. Never rows on the board; choosing one keeps it, which
     * lists it from then on.
     */
    byName: array(slotModelViewSchema).default([]),
    /**
     * True when nothing currently available is assigned, so routing is running
     * off the starter map (or the whole signed-in pool). The surface says so.
     */
    usingDefaults: boolean()
  });
  const quotaWindowViewSchema = object({
    id: string(),
    label: string(),
    percentRemaining: number().optional(),
    /**
     * Pace vocabulary: "ahead" is usage ahead of the reset
     * clock (burning faster than linear - conserve), "behind" is usage behind
     * the clock (allowance on track to go unused).
     */
    pace: _enum(["ahead", "on_pace", "behind", "unknown"]).optional(),
    resetText: string().optional(),
    /**
     * The trusted cycle evidence: the window's own reset
     * instant and cycle length, when the vendor supplied them. Everything
     * derived - pace, runway, spend priority - is recomputed from these at
     * read time rather than persisted, so a stored snapshot never carries a
     * stale projection.
     */
    resetsAtMs: number().optional(),
    startsAtMs: number().optional(),
    windowSeconds: number().optional()
  });
  const QUOTA_CREDIT_STATES = ["available", "spent", "off", "unknown"];
  const quotaCreditsViewSchema = object({
    state: _enum(QUOTA_CREDIT_STATES),
    /** The share of a monthly spend limit used, 0–100, where the provider gives one (Claude). */
    usedPercent: number().optional(),
    /** The balance left, in the provider's own words (ChatGPT's "15.00"). */
    balance: string().optional(),
    /** The provider says the credits have no limit. */
    unlimited: boolean().optional(),
    /** The provider says this account is answering on credits right now. */
    inUse: boolean().optional()
  });
  const quotaSavedResetsViewSchema = object({
    available: number().int().nonnegative(),
    applicable: number().int().nonnegative().optional()
  });
  const SAVED_RESETS_PAGE = {
    codex: "https://chatgpt.com/settings/usage"
  };
  const quotaProviderViewSchema = object({
    /** Quota provider id: codex, grok, claude, copilot. */
    provider: string(),
    label: string(),
    /**
     * The vault account these windows belong to (broker phase 2). Absent only
     * in legacy fixtures/snapshots, which render as a single unnamed account.
     */
    accountId: string().optional(),
    /**
     * The account's label as Settings shows it: the name the person gave it
     * ("Personal", "Work #2"), or for a Claude account the email its client
     * reports, which the vault renames it to on every read.
     */
    accountLabel: string().optional(),
    /**
     * What a panel, a card and the published views call the account, laid on
     * by the home (`stampPanelAccountLabels`): `accountLabel`, which for a
     * Claude account is its sign-in email. Absent on a reading an older home
     * took.
     */
    panelAccountLabel: string().optional(),
    plan: string().optional(),
    /** Provider-reported identity (an email or org), when the fetch knows it. */
    account: string().optional(),
    /**
     * What the sensor actually established, kept distinct so the surface can
     * say it (quota reliability, 2026-09-04):
     * - `ok` a real reading,
     * - `auth_required` the terminal re-auth state (CD-3): reached only from
     *   proof - a lapsed refresh token (`refresh_token_lapsed`) or a vendor
     *   rejection that SURVIVED a real renewal (`rejected_after_renewal`).
     *   The ONLY status that may say "sign in again", raise the re-auth card,
     *   or clear a recovered card. Transient failures never take this shape,
     * - `rate_limited` the vendor asked us to back off (`retryAfter` when given),
     * - `unavailable` we could not find out this time (network, timeout, a
     *   non-2xx, an unreadable store, a renewal that could not run). Transient
     *   by assumption; last-known-good survives it,
     * - `not_measured` Infinitary does not read a usage window for this sign-in.
     *   NOT a claim that the credential cannot expose one,
     * - `skipped` the account was not sensed on this pass.
     * `error` remains only so older persisted snapshots still parse.
     */
    status: _enum([
      "ok",
      "auth_required",
      "rate_limited",
      "unavailable",
      "not_measured",
      "error",
      "skipped"
    ]),
    stale: boolean(),
    /**
     * When these windows were actually measured. Present whenever a row is
     * carried forward, so a stale card can state its age instead of borrowing
     * the new snapshot's fetch time.
     */
    measuredAt: number().optional(),
    /**
     * A sanitized machine reason for a non-ok status: a code from our own
     * vocabulary, never provider text, never a header, never a URL.
     */
    reason: string().optional(),
    /** RFC 9110 Retry-After, as the vendor sent it, when it sent one. */
    retryAfter: string().optional(),
    windows: array(quotaWindowViewSchema),
    /** Paying past the allowance, as the provider reports it (`quotaCreditsViewSchema`). */
    credits: quotaCreditsViewSchema.optional(),
    savedResets: quotaSavedResetsViewSchema.optional(),
    /**
     * The account's Keep going on credits switch is on, as the vault holds it
     * (`answersOnCredits`). Absent is off.
     */
    keepGoingOnCredits: boolean().optional(),
    /**
     * Disclosed uncertainty, in the user's words, for a row with no window.
     * The surface renders it instead of a silent blank, and it is never a
     * substitute for a real window. It says what Infinitary did or did not do -
     * never that a credential is incapable of exposing usage, which no test
     * here has established.
     */
    detail: string().optional(),
    /**
     * The row is a spending budget's reading, not a reader's or a vendor's
     * (docs/quota.md, "A spending budget"): the budget and what was counted
     * against it this period. Absent on every other row and from an older home.
     */
    budget: quotaBudgetSchema.optional()
  });
  const KEYCHAIN_VALUE_FAILURES = [
    "keychain_locked",
    "keychain_access_denied",
    "keychain_prompt_timeout",
    "keychain_unavailable",
    "keychain_unreadable",
    "keychain_needs_grant",
    "keychain_no_interactive_session",
    "keychain_read_incomplete"
  ];
  function isKeychainValueFailure(reason) {
    return reason !== void 0 && KEYCHAIN_VALUE_FAILURES.includes(reason);
  }
  const accountSpendSchema = object({
    accountId: string(),
    cost: number().nullable(),
    records: number().int().nonnegative(),
    unpriced: number().int().nonnegative(),
    uncounted: number().int().nonnegative()
  });
  const quotaSnapshotViewSchema = object({
    generatedAt: string(),
    fetchedAt: number(),
    providers: array(quotaProviderViewSchema),
    /**
     * Each account's spend this month, read by the home that books every
     * turn's usage, a computer's placed turns included; a computer's own
     * snapshot leaves it out. Absent from an older home.
     */
    spend: array(accountSpendSchema).optional(),
    /**
     * The name each Claude sign-in email the home knows goes by in the
     * published views' lines, laid on by the home with `panelAccountLabel`
     * (`panelSignInNames`, src/core/quota/panelAccountLabels.ts): the email
     * itself, so no line is rewritten to "Account N". Absent from an older home
     * and from a computer's own snapshot.
     */
    panelSignInNames: array(panelSignInNameSchema).optional(),
    /**
     * The name the published views give each account of a computer that runs
     * work, by the id that computer's usage is booked on: such an account has
     * no row in `providers`. Laid on by the home (`panelComputerAccounts`).
     * Absent from an older home and from a computer's own snapshot.
     */
    panelComputerAccounts: array(object({ accountId: string(), label: string() })).optional()
  });
  const catalogModelViewSchema = object({
    /** Quota provider id. */
    provider: string(),
    id: string(),
    label: string(),
    effectivePercentRemaining: number().optional(),
    paceStatus: _enum(["ahead", "on_pace", "behind", "unknown"]).optional(),
    /**
     * The per-scope selection signal: positive means paid
     * allowance is on track to reach reset unused (spend here first), zero is
     * exact utilization, negative is overdrawn against the reset clock.
     * Absent means unmeasurable - never rendered or ranked as zero.
     */
    spendPriority: number().optional(),
    /**
     * Whether every window bounding this scope is projected, at its observed
     * burn, to last until its reset (INF-898): true lasts, false runs out
     * first (or is spent). Absent means the runway is unknown.
     */
    lastsThroughReset: boolean().optional(),
    /**
     * Every allowance serving this model is spent, and an account serving it
     * answers on credits (`answersOnCredits`): the model still routes, in the
     * last band, after every included allowance. Absent is not on credits.
     */
    onCredits: boolean().optional()
  });
  object({
    generatedAt: string(),
    models: array(catalogModelViewSchema)
  });
  const modelPinSchema = object({ provider: string(), id: string() });
  object({ provider: string(), id: string() });
  object({
    // Kept on the wire for older paired views; the home always reports true.
    dynamicRouting: boolean(),
    pins: array(modelPinSchema),
    dormantPins: array(modelPinSchema).optional()
  });
  const QUOTA_TO_PI_PROVIDER = {
    codex: "openai-codex",
    grok: "xai",
    claude: "anthropic-claude",
    kimi: "kimi-coding",
    copilot: "github-copilot",
    // Its own name in both worlds: "opencode" is Pi's id for OpenCode Zen.
    "opencode-go": "opencode-go",
    antigravity: "google-antigravity"
  };
  function allowanceProviderOf(provider) {
    return Object.keys(QUOTA_TO_PI_PROVIDER).find((id) => QUOTA_TO_PI_PROVIDER[id] === provider);
  }
  function isSensedProvider(providerId) {
    return allowanceProviderOf(providerId) !== void 0;
  }
  const ALLOWANCE_READER_COMMAND_MAX = 4096;
  const ALLOWANCE_READER_FAILURES = [
    "reader_failed",
    "reader_timeout",
    "reader_unreadable"
  ];
  const allowanceReaderCommandSchema = string().trim().min(1).max(ALLOWANCE_READER_COMMAND_MAX).refine((command) => !command.includes("\0"));
  union([
    object({
      ok: literal(true),
      windows: array(quotaWindowViewSchema),
      plan: string().optional()
    }),
    object({ ok: literal(false), reason: _enum(ALLOWANCE_READER_FAILURES) })
  ]);
  const ALLOWANCE_READER_OFFER_STATES = ["offered", "started", "declined"];
  const allowanceReaderOfferStateSchema = _enum(ALLOWANCE_READER_OFFER_STATES);
  const allowanceReaderOfferSchema = object({
    state: allowanceReaderOfferStateSchema,
    at: number()
  });
  record(string(), allowanceReaderOfferSchema);
  const customNetworkModeSchema = _enum(["public", "private", "local"]);
  const customApiAnswerSchema = object({
    address: string().max(64),
    kind: _enum(["local", "private", "public", "reserved"])
  });
  const CUSTOM_API_REASON_MAX = 240;
  const customApiFailureCategorySchema = _enum([
    "address",
    "destination",
    "credential",
    "header",
    "redirect",
    "key-rejected",
    "access-refused",
    "not-found",
    "rate-limit",
    "server",
    "certificate",
    "network",
    "timeout",
    "stalled",
    "cancelled",
    "closed",
    "oversized",
    "malformed",
    "certificate-policy",
    "incompatible",
    "limits",
    "context-limit"
  ]);
  const customProtocolSchema = _enum([
    "openai-completions",
    "openai-responses",
    "anthropic-messages"
  ]);
  const customCacheRetentionSchema = _enum(["none", "short", "long"]);
  object({
    id: string(),
    label: string(),
    protocol: customProtocolSchema,
    cacheRetentions: array(customCacheRetentionSchema),
    /**
     * The catalog entry's context window and output limit, only when it states
     * both and the output leaves room for input. An offer the person may take for
     * a line no server sized, never a size applied on its own.
     */
    sizes: object({ context: number().int().positive(), output: number().int().positive() }).optional()
  });
  const customPriceSchema = number().finite().nonnegative().max(1e6);
  const customModelCostSchema = object({
    input: customPriceSchema.optional(),
    output: customPriceSchema.optional(),
    cacheRead: customPriceSchema.optional(),
    cacheWrite: customPriceSchema.optional()
  });
  const customCompactionSchema = object({
    keepRecentTokens: number().int().positive().max(1e8).optional(),
    reserveTokens: number().int().positive().max(1e8).optional()
  });
  const CUSTOM_THINKING_LEVELS = [
    "off",
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max"
  ];
  const customReasoningWaySchema = _enum([
    "effort",
    "chat-template",
    "top-level",
    "deepseek",
    "responses",
    "messages"
  ]);
  const CUSTOM_LISTED_LEVELS = ["minimal", "low", "medium", "high", "xhigh", "max"];
  const customListedLevelSchema = _enum(CUSTOM_LISTED_LEVELS);
  const customCheckTimeoutSchema = object({
    level: customListedLevelSchema,
    reached: number().int().min(1).max(CUSTOM_LISTED_LEVELS.length),
    levels: number().int().min(1).max(CUSTOM_LISTED_LEVELS.length)
  });
  const customStatedReasoningSchema = object({
    discovered: customReasoningWaySchema.optional(),
    thinkingLevelMap: partialRecord(_enum(CUSTOM_THINKING_LEVELS), string().max(64).nullable()).optional(),
    compat: record(string().max(64), union([boolean(), string().max(64)])).optional(),
    /**
     * Levels the server's list named that its check refused, on a way Find
     * found from that list: each maps to null, and the line names them.
     */
    refused: array(customListedLevelSchema).max(CUSTOM_LISTED_LEVELS.length).optional(),
    /**
     * Find saw no way change the reply, so the listed levels were kept because
     * the server accepted each one on the protocol's level field, not because a
     * reply showed it reason more or less. The line says so.
     */
    unseen: literal(true).optional()
  });
  const CUSTOM_RESERVED_REQUEST_KEYS = [
    "model",
    "stream",
    "stream_options",
    "messages",
    "input",
    "instructions",
    "prompt",
    "tools",
    "tool_choice",
    "max_tokens",
    "max_completion_tokens",
    "max_output_tokens",
    "store",
    "previous_response_id",
    "conversation",
    "background",
    "service_tier",
    "metadata",
    "prompt_cache_key",
    "prompt_cache_retention"
  ];
  const customRequestParamsSchema = record(string().min(1).max(64), json()).refine(
    (params) => !Object.keys(params).some(
      (key) => CUSTOM_RESERVED_REQUEST_KEYS.includes(key)
    )
  );
  const customRequestFieldsSchema = object({
    maxTokensField: _enum(["max_tokens", "max_completion_tokens"]).optional(),
    samplingParams: customRequestParamsSchema.optional(),
    samplingParamsByThinkingLevel: partialRecord(_enum(CUSTOM_THINKING_LEVELS), customRequestParamsSchema).optional()
  });
  const customModelInputSchema = object({
    id: string().min(1).max(256),
    context: number().int().nonnegative(),
    output: number().int().nonnegative(),
    /** Absent on older connections and for Model's own: no reasoning setting is sent. */
    reasoningProfile: string().max(512).optional(),
    reasoningChoice: _enum(["find", "own"]).optional(),
    cacheRetention: customCacheRetentionSchema.optional(),
    /**
     * What the person calls the model and what it costs, both winning over the
     * catalog match. Neither is part of a model's check, so editing them never
     * checks it again.
     */
    name: string().trim().min(1).max(128).optional(),
    cost: customModelCostSchema.optional(),
    /**
     * Who serves the model, as the usage report names its provider
     * (`reportedProviderName`); like the name, never part of its check.
     */
    providerName: string().trim().min(1).max(64).optional(),
    /**
     * What a connection file says the model reads. Absent (a typed line), the
     * check tries a picture; without `image`, it sends none and the model stays text-only.
     */
    input: array(_enum(["text", "image"])).max(2).optional(),
    /** A connection file's own reasoning for a model with no profile. */
    statedReasoning: customStatedReasoningSchema.optional(),
    /** A connection file's `compat.maxTokensField` and sampling parameters, as Pi sends them. */
    requestFields: customRequestFieldsSchema.optional(),
    /** Wins over the connection's, one value at a time. */
    compaction: customCompactionSchema.optional()
  });
  const customHeaderInputSchema = object({
    name: string().max(128),
    value: string().max(8192),
    secret: boolean()
  });
  const CUSTOM_API_MAX_HEADERS = 20;
  const customApiInputSchema = object({
    label: string().trim().min(1).max(64),
    baseUrl: string().max(4096),
    mode: customNetworkModeSchema,
    protocol: customProtocolSchema,
    /** The only secret-bearing request; never returned by any view. */
    key: string().max(8192),
    noKey: boolean(),
    /** Settings-approved shell command; only its stdout token stays in memory. */
    tokenCommand: object({ command: string().min(1), refreshSeconds: number().int().positive() }).optional(),
    /**
     * An allowance reader (docs/custom-api.md, "An allowance reader"): a command
     * that asks the hub how much allowance is left, approved by the same Save
     * as the token command it needs. Changing it checks no model.
     */
    allowanceReader: allowanceReaderCommandSchema.optional(),
    /** Absent in connections saved before FI3-974. */
    headers: array(customHeaderInputSchema).max(CUSTOM_API_MAX_HEADERS).default([]),
    approvedDestination: string().max(4096),
    // Legacy field name retained for saved-data compatibility; approves HTTP in any mode.
    unencryptedLocalApproved: boolean(),
    certificates: object({ pem: string().max(65536), fingerprints: array(string()).max(8) }).optional(),
    allowStorageDefault: boolean(),
    storageApproved: boolean(),
    /** May be empty while a draft reads the server's model list; saving needs one. */
    models: array(customModelInputSchema).max(100),
    /** Same-address candidate only. A changed address creates a new connection. */
    replaceAccountId: string().optional(),
    /** Re-edit a private draft without returning its literal key to the UI. */
    sourceDraftId: string().optional(),
    /** Reuse the same connection's public CAs after fingerprint approval. */
    useExistingCertificates: boolean().optional(),
    /**
     * The canonical address the person made an exception for, after the form
     * told them what DNS answered: its name may then point to reserved or mixed
     * networks. Absent, the network check refuses those answers, as always.
     */
    addressException: string().max(4096).optional(),
    compaction: customCompactionSchema.optional(),
    /**
     * The provider's key in the connection file this connection was approved
     * from: its identity there, so the file's later edits reach it.
     */
    file: string().min(1).max(256).optional(),
    /**
     * The first mate's computer's connection this one was approved from on a
     * computer that runs work (its account id there), so that connection's
     * later edits reach it. A connection follows the file or the home, never both.
     */
    home: string().min(1).max(256).optional()
  });
  const customApiConnectInputSchema = customApiInputSchema.omit({ mode: true }).extend({
    /**
     * On a computer that runs work, Use or Approve again from one of the first
     * mate's computer's connections: each model line whose check counts there,
     * as that computer holds it, with what its check found. Never a key, a
     * secret or a fingerprint. Once the first of them passes its own check
     * here, each other one that this computer's model list names and whose
     * line here is the same counts as checked on the home (docs/custom-api.md,
     * "On other computers"). An older computer drops it and checks each model.
     */
    homeChecks: array(
      customModelInputSchema.extend({ readsPictures: boolean(), reasonsOnItsOwn: boolean() })
    ).max(100).optional()
  });
  const customListedModelSchema = object({
    id: string().min(1).max(256),
    context: number().int().positive().optional(),
    output: number().int().positive().optional(),
    /** The server says this model takes no chat turn; the form shows it unpickable. */
    notChat: literal(true).optional(),
    /**
     * The reasoning levels the server's list names for it, in Pi's order: a
     * suggestion Find tries and Save's check proves, never an offered level.
     */
    reasoningLevels: array(customListedLevelSchema).min(1).max(CUSTOM_LISTED_LEVELS.length).optional()
  });
  const customCertificateViewSchema = object({
    subject: string(),
    issuer: string(),
    fingerprint: string(),
    validFrom: string(),
    validTo: string()
  });
  const customCertificateRefusalSchema = _enum([
    "unreadable",
    "private-key",
    "pkcs7",
    "server-only",
    "expired",
    "too-many",
    "duplicate",
    "too-large"
  ]);
  const customCertificateSkipSchema = object({
    subject: string(),
    reason: _enum(["server", "expired", "duplicate"])
  });
  object({
    destination: string(),
    certificates: array(customCertificateViewSchema),
    suggestion: string().optional(),
    skipped: array(customCertificateSkipSchema).optional(),
    /** The reviewed CA certificates alone, as PEM: what Save sends in place of the file. */
    pem: string().optional(),
    /** The file was refused whole (category `certificate-policy`), for this reason. */
    certificateRefusal: customCertificateRefusalSchema.optional()
  });
  const customApiViewSchema = object({
    draftId: string().optional(),
    accountId: string().optional(),
    label: string(),
    baseUrl: string(),
    mode: customNetworkModeSchema,
    protocol: customProtocolSchema,
    keyPresent: boolean(),
    tokenCommand: object({ command: string(), refreshSeconds: number().int().positive() }).optional(),
    tokenCommandFailed: boolean().optional(),
    allowanceReader: string().optional(),
    noKey: boolean(),
    /** A secret header's value is never returned. */
    headers: array(object({ name: string(), secret: boolean(), value: string().optional() })).default([]),
    enabled: boolean(),
    allowStorageDefault: boolean(),
    /** The person made an exception for this address's DNS answers. */
    addressException: boolean().optional(),
    compaction: customCompactionSchema.optional(),
    /**
     * A connection approved from the connection file: its key there, and
     * whether the file still says what was approved here. `changed` (its
     * address, protocol or headers) and `missing` hold it until approved again.
     */
    file: object({ name: string(), state: _enum(["current", "changed", "missing"]) }).optional(),
    /**
     * A connection approved from the first mate's computer's own, on a computer
     * that runs work: its account id there, and whether what that computer
     * last sent still says what was approved here, as `file` says.
     */
    home: object({ name: string(), state: _enum(["current", "changed", "missing"]) }).optional(),
    certificates: array(customCertificateViewSchema),
    models: array(
      customModelInputSchema.extend({
        checked: boolean(),
        readsPictures: boolean().optional(),
        /** Its check saw it reason with no reasoning level sent. */
        reasonsOnItsOwn: boolean().optional(),
        /** Its check that counts here is the first mate's computer's, taken on Use or Approve again. */
        checkedOnHome: boolean().optional(),
        /**
         * Neither the person nor the catalog prices its input or output, so its
         * turns go unpriced (docs/usage.md, "A pay-per-use account's month").
         */
        unpriced: boolean().optional(),
        state: _enum([
          "untested",
          "checking",
          "checked",
          "unreachable",
          "key-rejected",
          "incompatible"
        ]),
        failure: string().optional(),
        /** Why the last check failed, for the form to place at the row or field at fault. */
        category: customApiFailureCategorySchema.optional(),
        /** The HTTP status the server answered the check with, when it answered with one. */
        status: number().int().optional(),
        /** A refusal's own reason: a short excerpt the transport cut and checked for echoed secrets. */
        reason: string().max(CUSTOM_API_REASON_MAX + 1).optional(),
        /** How long the server's Retry-After asked to wait after a rate-limit refusal. */
        retryAfterMs: number().int().nonnegative().optional(),
        /**
         * The server refused the settings the line's profile sends: its first
         * request was refused with a 4xx, and answered without reasoning or cache.
         */
        settingsRefused: literal(true).optional(),
        /** The check ran out of time at this reasoning level, after the ones before it passed. */
        timedOutAt: customCheckTimeoutSchema.optional()
      })
    )
  });
  const customHomeCheckSchema = object({
    counts: boolean(),
    readsPictures: boolean(),
    reasonsOnItsOwn: boolean()
  });
  const customApiFailureSchema = object({
    category: customApiFailureCategorySchema,
    /** A base address to offer instead, when the one entered ends in an operation. */
    suggestion: string().optional(),
    /** `address`: the address, key or form was refused; `list`: the server's model list failed. */
    stage: _enum(["address", "list"])
  });
  object({
    view: customApiViewSchema.optional(),
    listed: array(customListedModelSchema).optional(),
    failure: customApiFailureSchema.optional()
  });
  object({
    destination: string().optional(),
    network: customNetworkModeSchema.optional(),
    suggestion: string().optional(),
    failure: customApiFailureCategorySchema.optional(),
    /** `destination`: what DNS answered for the name, each with the network it points to. */
    answers: array(customApiAnswerSchema).optional(),
    /** `destination`: the person may make an exception for this address. */
    exceptionOffered: boolean().optional()
  });
  function isCustomApiProvider(provider) {
    return /^fm-custom-[a-f0-9]{16}$/.test(provider);
  }
  const DECISION_CARDS = ["ask", "recommend", "choose"];
  const decisionCardsSchema = _enum(DECISION_CARDS);
  strictObject({
    setting: literal("choose"),
    source: _enum(["task", "project"]),
    repoId: string()
  });
  function decisionCardsOf(value) {
    return DECISION_CARDS.find((known) => known === value) ?? "ask";
  }
  const DECISION_CARDS_WORDS = {
    get title() {
      return settingsProjectsDecisionCards();
    },
    label(value) {
      if (value === "choose") return settingsProjectsDecisionCardsChoose();
      if (value === "recommend") return settingsProjectsDecisionCardsRecommend();
      return settingsProjectsDecisionCardsAsk();
    },
    /** What the row says under its name, by its value. */
    description(value) {
      if (value === "choose") return settingsProjectsDecisionCardsChooseDescription();
      if (value === "recommend") return settingsProjectsDecisionCardsRecommendDescription();
      return settingsProjectsDecisionCardsAskDescription();
    },
    /** The fixed line under every value: what always waits. */
    get consents() {
      return settingsProjectsDecisionCardsConsents();
    }
  };
  const batchChangeSchema = object({
    taskId: string(),
    branch: string(),
    /** The approved version of the branch. */
    head: string(),
    /** The kept approval that put this version in line, not a later approval at the same head. */
    approval: string().optional(),
    /** The change's presentation title. */
    title: string(),
    /** Absent for a change whose commit carries its presentation title. */
    squashSubject: string().optional(),
    /** The commit body, distinct from the pull request description. */
    body: string(),
    /** When it was approved (epoch ms): the line's order. */
    at: number(),
    /**
     * When this version last joined the line (epoch ms), which can be long after `at`: a version
     * repaired under a kept approval joins only once its checks pass. Absent on entries saved
     * before it was kept, whose time is unknown.
     */
    admitted: number().optional(),
    /**
     * This version came back after the task's crewmate was told to rebuild an earlier one, so it
     * goes behind the changes already waiting (docs/forge.md, "A change rebuilt while it waits").
     * An older app ignores it and orders it by `at`.
     */
    rebuilt: literal(true).optional(),
    /** Its own pull request, where it has one; closed with a link once the batch merges. */
    number: number().int().positive().optional(),
    /**
     * The repository an outside pull request comes from (`owner/name`), whose
     * approved head the batch carries unchanged as a merge commit's second
     * parent, so the host reads that pull request merged once the batch merges
     * and its author keeps their own commits (docs/forge.md, "An outside pull
     * request in a batch"). `number` names it, and is never closed with a note.
     */
    fork: string().optional(),
    /**
     * The branch its own pull request targets, when that is not the default
     * branch: a change stacked on another. It joins a batch only once that
     * branch's work is already in, so a batch never carries unapproved work.
     */
    base: string().optional(),
    /**
     * The task whose approved version this change was built on, while that
     * task had not merged (docs/task-graph.md, "A part that starts at
     * approval"); `base` names its pushed branch. The change waits in line,
     * never left out, until that task's work is merged or ahead of it.
     */
    after: string().optional(),
    /** The exact candidate and its host-read boundary at admission; older entries cannot substitute a parent. */
    admission: object({
      approval: string(),
      base: string(),
      parent: object({
        child: string(),
        task: string(),
        branch: string(),
        permission: string(),
        head: string(),
        base: string()
      }).optional()
    }).optional(),
    /** Legacy read-only field mapped into `BatchRecord.repairSet.fixes` on load. */
    fix: literal(true).optional(),
    /**
     * The held batch version a fix was built on, once its approval or a combine
     * verified it: the fix is carried as its own difference from it from then
     * on, and is left out, never carried whole, when its branch no longer builds
     * on it.
     */
    heldBase: string().optional(),
    /**
     * The open batch's version this change was rebuilt on while that batch
     * ran (docs/forge.md, "A change rebuilt on an open batch"), and the
     * changes, by task and approved version, that version carries in commit
     * order. It goes behind the other changes among them, carried as its own
     * difference from `head`, never whole; once any of those is neither ahead
     * of it at that version nor merged at it, that difference still goes while
     * it combines, and the change is left out for its crewmate to rebuild when
     * it clashes. This change's own earlier version may be among them: it never
     * waits for that one, whose files in `head` go with it (`ownWork`,
     * `src/core/batches/ownEarlier.ts`).
     */
    onBatch: object({
      head: string(),
      members: array(object({ taskId: string(), head: string() }))
    }).optional()
  });
  const creditPersonSchema = object({ name: string(), email: string() });
  const batchCreditSchema = object({
    author: creditPersonSchema,
    coAuthors: array(creditPersonSchema)
  });
  const batchMemberSchema = batchChangeSchema.extend({
    /** Current approved parent whose verified replay let this member keep its earlier boundary. */
    appliedParent: string().optional(),
    commit: string(),
    credit: batchCreditSchema.optional(),
    /**
     * The files its merge with the batch clashed in, all marked generated on both sides, that
     * kept the batch's copy for the batch's generated commit to write again (docs/forge.md, "A
     * clash only in generated files"). Absent when there were none.
     */
    generatedKept: array(string()).optional()
  });
  const batchHoldSchema = object({
    at: number(),
    /** The batch's version the hold is about. */
    head: string(),
    reason: _enum(["checks", "merge-way", "rules"]),
    /** The failed checks' names, as the host reads them. */
    checks: array(string()),
    /** The host's own words for a merge it refused. */
    detail: string().optional(),
    /**
     * The host never said how the merge sent at `head` ended, and its pull request is still
     * open there (`BATCH_WORDS.unconfirmed`): neither merged nor refused, so the Batches panel
     * and Settings say the merge was not confirmed. Absent on every other hold, and on one
     * kept before it was recorded, which reads as refused.
     */
    unconfirmed: literal(true).optional(),
    /**
     * The checks of the held version that were cancelled, skipped or still
     * unfinished when last read: none of them ran to an end on its changes.
     * Absent where it is not known: the reading was incomplete, the batch is
     * held for something other than its checks, or the hold was kept before
     * it was recorded.
     */
    notRun: array(string()).optional()
  });
  const batchTrialSchema = object({
    /** The fix's task, whose story was confirmed. */
    task: string(),
    /** The fix's confirmed version on its own branch. */
    version: string(),
    head: string(),
    base: string(),
    /** The held members, then the fix, each with its commit at `head`. */
    members: array(batchMemberSchema),
    at: number(),
    /**
     * When the app last pushed `head` to the batch's branch, so a reading where no check
     * ran counts as no checks only a minute later (`batchRunsNoChecks`). Absent on a run
     * saved before it was kept: `at` stands in.
     */
    pushed: number().optional(),
    /** The checks that failed at `head` as last read; gone once they read otherwise. */
    failed: array(string()).optional(),
    /** Whether checks at `head` last read green (including a declared pass); gone when red, pending or replaced. */
    passed: literal(true).optional(),
    /**
     * The commit of generated files the project's checks added on the run, written again
     * on it and pushed: `head` then names it (docs/forge.md, "A generated commit").
     */
    generated: string().optional()
  });
  const batchRepairRefusalSchema = object({
    head: string(),
    reason: string(),
    at: number(),
    /** Whether the refusal came from an ended approval or from a combine failure. */
    cause: _enum(["approval", "combine"]).optional()
  });
  const batchRepairFixSchema = object({
    taskId: string(),
    /** The exact commit its task had committed as it declared it. */
    boundCommit: string().optional(),
    /** The held version it builds on, once verified by an approval or combine. */
    base: string().optional(),
    /** The approved version of the fix, when approved in line or promoted. */
    approved: string().optional(),
    /** The batch's early run with this fix before approval. */
    trial: batchTrialSchema.optional(),
    /** Why this fix could not be carried by a combine or early run; clears on a new version. */
    refusal: batchRepairRefusalSchema.optional()
  });
  const batchRepairMemberSchema = object({
    taskId: string(),
    head: string(),
    /** Why this member could not be carried (for example, its approval ended while held). */
    refusal: batchRepairRefusalSchema.optional()
  });
  const batchRepairSetSchema = object({
    held: array(string()),
    members: array(batchRepairMemberSchema),
    sentBack: array(string()),
    fixes: array(batchRepairFixSchema),
    awaits: string().optional(),
    passed: object({ head: string(), checks: array(string()) }).optional()
  });
  const openBatchSchema = object({
    /** Approved repository address when this batch branch was first pushed. */
    origin: string().nullable().optional(),
    /** The batch branch the app owns. */
    branch: string(),
    /** Its version: the last member's commit, or the generated commit on top of it (`generated`). */
    head: string(),
    /** The default branch's commit it was combined onto. */
    base: string(),
    /** Absent until the host confirmed the pull request. */
    number: number().int().positive().optional(),
    url: string().nullable().optional(),
    /** Empty once every member was withdrawn: the pull request is then closed. */
    members: array(batchMemberSchema),
    since: number(),
    /**
     * When the app last pushed `head` or the host confirmed the batch's pull request, whichever
     * is later, so a reading where no check ran counts as no checks only a minute later
     * (`batchRunsNoChecks`). Absent on a batch saved before it was kept: the first pass that
     * reads no check started there keeps its own time, so that batch too waits its minute.
     */
    pushed: number().optional(),
    hold: batchHoldSchema.optional(),
    /**
     * The version the host's own merge queue took (docs/forge.md, "The host's
     * merge queue"): its place there is read, and nothing is sent again.
     */
    queued: string().optional(),
    /**
     * A sent merge awaiting its outcome, delivered-source verification or receipt
     * preparation (docs/forge.md, "Batches of your own"): failed reads keep its
     * delivery facts available without another send.
     * `mergeTask` is the host's own reference to that merge, when it gave one.
     * `pending` is when a pass first read the host's merge as still running:
     * from then Settings → Projects shows the wait with Try again, and the
     * Activity feed said so once. No time decides that the merge ended.
     */
    unconfirmed: object({
      head: string(),
      mergeTask: string().optional(),
      pending: number().optional(),
      /** Sent facts survive confirmation and receipt-read failures without a second request. */
      result: object({
        sha: string().optional(),
        head: string().optional(),
        squash: literal(true).optional(),
        /** The sent order and words remain evidence even after approvals change. */
        members: array(batchMemberSchema).optional(),
        /** Raw endpoint/source pairs never inherit a source from another reading. */
        reports: array(object({ sha: string(), head: string() })).optional()
      }).optional()
    }).optional(),
    /** Its members, or the words of one, changed since it was pushed: the next pass combines it again. */
    stale: literal(true).optional(),
    /** Legacy read-only field mapped into `BatchRecord.repairSet.awaits` on load. */
    awaits: string().optional(),
    /** Legacy read-only field mapped into `BatchRecord.repairSet.passed` on load. */
    passed: object({ head: string(), checks: array(string()) }).optional(),
    /** How many times it was held, counted at each fresh hold; absent before its first. */
    holds: number().int().positive().optional(),
    /**
     * The task repairing its hold, by id (docs/forge.md, "A held batch"): the
     * one task the first mate started with the `repairs_batch` mark, or the
     * last task whose `check_change` batch declaration answered the hold. Kept
     * while that task is open and the batch is, through a combine on the same
     * pull request, so a later hold names it; the app judges nothing from it.
     */
    repair: string().optional(),
    /**
     * The version the project's own checks added on top of the members'
     * commits, changing only files the project marks generated, as the app
     * wrote it again under its own push (docs/forge.md, "A generated commit"):
     * then `head`. Taken once per combine; the next combine starts without it.
     */
    generated: string().optional(),
    /** Legacy read-only field mapped into `BatchRecord.repairSet.fixes[].trial` on read. */
    trial: batchTrialSchema.optional(),
    /**
     * Its members whose crewmates had not yet answered the captain's newer words when the batch
     * was ready to merge at this version, each since the first pass that found it so (docs/forge.md,
     * "Words to a change's crewmate"): nothing is sent while one stands, and one still standing
     * `WORDS_WAIT_MS` later leaves the batch. A combine starts without it.
     */
    waits: array(object({ taskId: string(), since: number() })).optional(),
    /**
     * Its checks passed at `head` with nothing holding it, since `since` (docs/forge.md, "A batch
     * whose checks passed"): the panel says merging, not checking. `tries` counts the merges the
     * host failed with a passing error since then, each tried again at the next pass, and `said`
     * is the host's words for the last. A reading that is pending or failed again, or a fresh
     * hold, ends it; a mark at another version is stale (`mergingAt`).
     */
    merging: object({
      head: string(),
      since: number(),
      tries: number().int().positive().optional(),
      said: string().optional()
    }).optional(),
    /**
     * Each version its branch carried while it stayed open - its own and its early runs'
     * (`repairSet.fixes[].trial`) - that the record no longer names with the changes it was first
     * saved with, and those changes: one the branch has left, and `head` itself once a change left
     * `members` (`keptBatchVersions`, `src/core/batches/branchVersions.ts`). A change approved on
     * one that did not carry it is read from it when its repair is declared after the batch is
     * combined again (docs/delivery-rigor.md, "Repairs"). A new batch, on a branch of its own,
     * starts without it, and the record keeps these versions as ended ones (`endedVersions`); an
     * older app drops it on its next save.
     */
    earlier: array(
      object({
        head: string(),
        members: array(object({ taskId: string(), head: string() }))
      })
    ).optional()
  });
  const batchReceiptSchema = object({
    taskId: string(),
    head: string(),
    sha: string().optional(),
    /** The batch's pull request. */
    number: number().int().positive(),
    url: string().nullable().optional(),
    at: number(),
    /**
     * The credited people the commit that landed no longer names, as its
     * author or in a `Co-authored-by` line, such as after a host's squash wrote
     * its own words; absent when every one is there or it could not be read.
     */
    creditMissing: array(creditPersonSchema).optional()
  });
  const batchSendBackSchema = object({
    taskId: string(),
    head: string(),
    /**
     * The change's title as its batch held it, so a batch that closes once its changes were sent
     * back still names them among the batches that ended. Absent from an older home.
     */
    title: string().optional(),
    reason: string(),
    at: number(),
    number: number().int().positive().optional(),
    url: string().nullable().optional(),
    failed: array(string()),
    /**
     * The batch's checks that were cancelled, skipped or unfinished there;
     * absent where its hold kept no such list, so they are not known.
     */
    notRun: array(string()).optional()
  });
  const batchLeftOutSchema = object({
    taskId: string(),
    head: string(),
    reason: string(),
    at: number(),
    /**
     * The task of the approved change ahead of it in the batch that it clashes
     * with, where it still combines with the default branch alone: nothing can
     * be done until that change merges or leaves the batch. Absent when it
     * clashes with the default branch itself.
     */
    ahead: string().optional(),
    /**
     * The open batch's version its crewmate was told to rebuild it on, and
     * that batch's branch: while that batch is open nothing else is asked,
     * since the rebuilt version goes in line behind it.
     */
    rebuild: object({ head: string(), branch: string() }).optional(),
    /** The exact queued candidate, including any carrier, for an ordinary clash. */
    candidate: batchChangeSchema.optional(),
    /** The old instruction cannot be used; the kept merge must report recovery instead of waiting. */
    recovery: literal(true).optional(),
    /**
     * An outside pull request left out because the project stopped allowing
     * merge commits: no batch carries it, so it has no batch check, and its
     * kept approval merges it alone (docs/forge.md, "An outside pull request in a batch").
     */
    alone: literal(true).optional(),
    /**
     * The left-out change's own pull request and, for an outside one, its
     * source repository (`BatchChange.number`, `BatchChange.fork`): an ended
     * approval takes the record away only when it names the same pull request.
     */
    number: number().int().positive().optional(),
    fork: string().optional()
  });
  const mergeWaysSchema = object({
    squash: boolean(),
    rebase: boolean(),
    merge: boolean()
  });
  const finishedBatchSchema = object({
    number: number().int().positive(),
    url: string().nullable().optional(),
    /** When it was first opened (epoch ms). */
    formed: number(),
    ended: number(),
    outcome: _enum(["merged", "closed"]),
    /**
     * Closed by the captain's Stop (docs/forge.md, "Batch controls"). Optional, so an
     * older app reads the batch as closed.
     */
    stopped: literal(true).optional(),
    members: array(object({ taskId: string(), title: string() })),
    /** How many times it was held while it was open. */
    holds: number().int().nonnegative()
  });
  const batchRebuildSchema = object({
    taskId: string(),
    /** The change's version that clashed. */
    head: string(),
    /**
     * The version it was told to rebuild on, and where to fetch it: the open
     * batch's version and branch, or as `practice` says.
     */
    on: string(),
    branch: string(),
    members: array(object({ taskId: string(), head: string() })),
    at: number(),
    /**
     * Told while the change waited in line, on a practice version of the next
     * batch (docs/forge.md, "A change rebuilt while it waits"): `on` is the
     * practice version carrying every waiting change that fits, published at
     * the ref `branch`, which is no branch of the project
     * (`BatchRecord.practiced`), and `members` the changes it carries, the
     * open batch's first. With no members, it was told to bring the change up
     * to date with the default branch at `on`.
     */
    practice: literal(true).optional(),
    /**
     * The tasks among a practice tell's `members` whose own edits clash with the change's: the
     * instruction ends only when one of these leaves or changes, since the rebuilt version goes as
     * its own difference whatever becomes of the rest. Absent when no
     * such clash was read, or on a tell saved before it was kept: every member holds it then. An older app ignores it and may tell the change once more.
     */
    settles: array(string()).optional(),
    /** Only a historical base for a repair already in flight; no outstanding instruction. */
    retired: literal(true).optional(),
    /** Only this kept approval, not a later click at the same version, declined its old rebuild. */
    restoredApproval: string().optional(),
    /**
     * Each version the crewmate was told before `on` for this task, with the
     * changes it carried, oldest first: a version the crewmate rebuilt on one
     * of them before the newer tell reached it still goes behind those changes.
     * Kept until the task closes.
     */
    earlier: array(
      object({
        on: string(),
        restoredApproval: string().optional(),
        members: array(object({ taskId: string(), head: string() }))
      })
    ).optional(),
    /**
     * That batch merged carrying each of `members` at its version: the rebuild
     * stands, so the clashing version stays out of later batches and its merge
     * waits for the rebuilt version, until the task closes.
     */
    merged: literal(true).optional()
  });
  const batchCheckedSchema = object({
    /** When the check finished (epoch ms). */
    at: number(),
    /** The open batch's or early run's version it was made on; null on the branch work goes into. */
    onto: string().nullable(),
    /** `onto` was held then. */
    held: boolean(),
    /** `onto` was a stale held batch's early run. */
    trial: literal(true).optional(),
    /** The branch work goes into, kept only while an entry clashes with it. */
    branch: string().optional(),
    entries: array(
      object({
        taskId: string(),
        head: string(),
        /**
         * A `PracticeLineState`. Open here, since a record that fails to parse reads as no batch
         * at all: a state a newer build saved is only an entry this one does not show.
         */
        state: string(),
        ahead: string().optional()
      })
    )
  });
  const batchPushingSchema = object({
    branch: string(),
    origin: string().nullable(),
    head: string(),
    base: string(),
    /** The version the branch had where the project lives, or null for a new branch. */
    expected: string().nullable(),
    /** When it was combined (epoch ms), which the project's batch gap counts from. */
    at: number(),
    /** The open batch combined again, rather than a new batch from the line. */
    again: literal(true).optional(),
    members: array(batchMemberSchema),
    /** Each change the combine left out, with why, as `Combined.leftOut` (src/core/batches/combine.ts). */
    leftOut: array(
      object({
        change: batchChangeSchema,
        reason: string(),
        ahead: string().optional(),
        clash: literal(true).optional(),
        stackFrom: string().optional(),
        stackMain: object({ branch: string(), head: string() }).optional(),
        stackLanded: literal(true).optional(),
        alone: literal(true).optional(),
        behind: literal(true).optional(),
        stacked: literal(true).optional()
      })
    ),
    waiting: array(batchChangeSchema).optional()
  });
  const batchRecordShape = object({
    line: array(batchChangeSchema),
    open: openBatchSchema.optional(),
    receipts: array(batchReceiptSchema),
    leftOut: array(batchLeftOutSchema),
    /** The merges the project allows, as last read where it lives. */
    ways: mergeWaysSchema.optional(),
    /**
     * The held batch's one repair set (`BatchRepairSet`): replaces `fixes`, `held`, `fixBases`,
     * `fixHeads`, `open.awaits`, `open.trial`, `open.passed` and `line[].fix`, and outlives the
     * batch while a declared fix is outstanding.
     */
    repairSet: batchRepairSetSchema.optional(),
    /**
     * What each held version the record still names carried, in commit order: one
     * in `repairSet.held` or verified for a fix (`heldBase`, `fixes[].base`). A fix
     * built on it takes its own earlier version's files from there, also once that
     * batch ended (docs/forge.md, "A held batch"). `Batches.save` alone writes it;
     * an older app drops it on its next save.
     */
    heldCarried: array(
      object({
        head: string(),
        members: array(object({ taskId: string(), head: string() }))
      })
    ).optional(),
    /** Legacy read-only field mapped into `repairSet` on read. */
    fixes: array(string()).optional(),
    /** Every send-back of an open task's change, oldest first (`BatchSendBack`). */
    sentBack: array(batchSendBackSchema).optional(),
    /** Legacy read-only field mapped into `repairSet` on read. */
    held: array(string()).optional(),
    /** Legacy read-only field mapped into `repairSet` on read. */
    fixBases: record(string(), string()).optional(),
    /** Legacy read-only field mapped into `repairSet` on read. */
    fixHeads: record(string(), string()).optional(),
    /**
     * When the project's last batch formed from the line (epoch ms): a
     * project's batch gap counts from it (`batchGap` on the project). A held
     * batch combined again by its repair forms no new batch, so it moves nothing.
     */
    formed: number().optional(),
    /**
     * New batches are paused by the captain since `at` (epoch ms; docs/forge.md, "Batch
     * controls"): no batch forms from the line, whatever the gap, until Resume or Start now.
     * A held batch's repair never reads it. An older app ignores it and forms as before.
     */
    paused: object({ at: number() }).optional(),
    /** The batches that ended within `FINISHED_BATCH_KEPT_MS`, oldest first. */
    finished: array(finishedBatchSchema).optional(),
    /**
     * Each version the branch of a batch that has ended carried, its own and its early runs'
     * (`openBatchVersions`, `src/core/batches/branchVersions.ts`), the first ended first: `at` is
     * when that batch merged, closed or moved to another branch, and each stays for
     * `ENDED_VERSIONS_KEPT_MS` after it. `tasks` are those whose change it carried at a version
     * that had not merged by then: it is never such a change's base, since that change's own files
     * are already in it. A change approved on one is read from it when its repair is declared
     * after that end (docs/delivery-rigor.md, "Repairs"). An older app drops the list on its next
     * save.
     */
    endedVersions: array(object({ head: string(), at: number(), tasks: array(string()) })).optional(),
    /**
     * The last open batch version each task's crewmate was told to rebuild
     * its change on (docs/forge.md, "A change rebuilt on an open batch"), at
     * the version that clashed, with the changes that batch version carries:
     * the crewmate hears once per clashing version and set of changes, and a
     * repair declared on that version goes in line as built on them. Kept
     * until the task closes.
     */
    rebuilds: array(batchRebuildSchema).optional(),
    /**
     * When a batch of this project last took a generated commit (epoch ms; docs/forge.md, "A
     * generated commit"): from then on its batches settle a clash only in files both sides mark
     * generated ("A clash only in generated files"). An older app ignores it.
     */
    regenerated: number().optional(),
    /**
     * The workflows the project's last finished batch reading ran, each by the host's id for
     * it and the event that started it (docs/forge.md, "A batch's own workflows"): a later
     * batch version stays pending until each has a run there, or `BATCH_WORKFLOWS_WAIT_MS`
     * after its push. An older app ignores it.
     */
    workflows: array(object({ workflow: number(), event: string(), name: string() })).optional(),
    /**
     * The refs, outside the project's branches, where the app published a
     * practice version for a crewmate to rebuild on, until it deletes each
     * once no told rebuild names it.
     */
    practiced: array(string()).optional(),
    /** The last finished check of the line, replaced by the next. An older app ignores it. */
    checked: batchCheckedSchema.optional(),
    pushing: batchPushingSchema.optional()
  });
  const batchRecordSchema = batchRecordShape;
  discriminatedUnion("action", [
    object({ action: literal("try-again"), head: string().min(1) }),
    object({
      action: literal("send-back"),
      head: string().min(1),
      changes: array(
        object({
          taskId: string().min(1),
          reason: string().trim().min(1)
        })
      ).min(1)
    })
  ]);
  discriminatedUnion("control", [
    object({ control: literal("start-now") }),
    object({ control: literal("pause") }),
    object({ control: literal("resume") }),
    object({ control: literal("stop"), head: string().min(1) })
  ]);
  const batchAskSchema = object({
    control: _enum(["start-now", "pause", "resume"]),
    /** When it was asked (epoch ms): a pause counts from it. */
    at: number(),
    /** The first mate asked, so it hears of a start that fails. */
    wake: literal(true).optional()
  });
  const batchAsksSchema = object({
    /** In the order they were asked. */
    waiting: array(batchAskSchema),
    /** The last Start now that started no batch, until a batch opens or a control is asked again. */
    failed: object({
      at: number(),
      /** Why, in English, or as the host or git said it. */
      reason: string(),
      /** The app's own words for why, which a view says in the captain's language. */
      said: saidSchema.optional()
    }).optional()
  });
  object({
    fix: boolean().optional(),
    sendBack: array(object({ task: string(), reason: string() })).optional(),
    /**
     * The held version, a full commit id, when a rerun passed its failed
     * checks: it merges at that version once its other checks pass, and a
     * fix declared beside it or meanwhile goes to the next batch.
     */
    passed: string().optional(),
    evidence: string()
  });
  const batchChecksReadingSchema = object({
    /** The batch's version the reading is of. */
    head: string(),
    /** When the pass read it (epoch ms). */
    at: number(),
    passed: number().int().nonnegative(),
    failed: number().int().nonnegative(),
    /** Checks that are queued or running. */
    running: number().int().nonnegative(),
    /**
     * Of `running`, the checks its CI has not started, waiting in its own
     * queue (`@shared/checkSnapshot`'s `queued`), and since when the first of
     * them waited. Absent with none, and from an older home.
     */
    queued: number().int().nonnegative().optional(),
    queuedSince: number().optional(),
    /** The failed checks' names, as the host reads them. */
    failedNames: array(string())
  });
  const batchTaskSchema = object({
    taskId: string(),
    key: string().nullable(),
    title: string()
  });
  object({
    repos: array(
      object({
        repoId: string(),
        name: string(),
        /** The project the repository belongs to, which the window's project focus names. */
        projectId: string().nullable(),
        /** Where the project lives, in the host's own name (GitHub), or null when unknown. */
        place: string().nullable(),
        /** The project's batch gap in minutes, or null for none. */
        gap: number().nullable(),
        /** When the next batch may form under the gap (epoch ms), or null for at once. */
        nextBatchAt: number().nullable(),
        /**
         * When the captain paused new batches (epoch ms), or null while they form. Optional,
         * as `head` and `stopped` below: a home from before batch controls sends none.
         */
        paused: number().nullable().optional(),
        /** Since when a Start now waits for its batch to open; absent with none, and from an older home. */
        starting: number().optional(),
        /** The last Start now, when it started no batch, and why. */
        startFailed: object({ at: number(), reason: string() }).optional(),
        /** Waiting-line practice ran against a verified snapshot of the currently held batch. */
        practiceOnHeld: boolean().optional(),
        /**
         * Waiting-line practice ran against the early run's commit of the stale held batch ahead,
         * which tells no rebuild until that commit is the batch's version.
         */
        practiceOnTrial: boolean().optional(),
        /**
         * When the check `line` reads from finished (epoch ms), while that is a saved result: no
         * check of this app run has finished on the batch as it is now.
         */
        practiceAt: number().optional(),
        line: array(
          batchTaskSchema.extend({
            at: number(),
            /** The task whose approved change it waits on, by key. */
            afterKey: string().nullable(),
            /** Declared the held batch's fix. */
            fix: boolean(),
            /** Latest waiting-line practice result for this version, when known. */
            practice: _enum(["fits", "rebuilding", "waiting-repair"]).optional(),
            /** Key of the change ahead it clashed with or waits on in practice, when known. */
            practiceAheadKey: string().nullable().optional(),
            /**
             * Key of the unmerged change it is built on, or that its rebuilt version carries, that
             * practice skipped it for, with no `practice` result of its own.
             */
            practiceWaitsKey: string().optional(),
            /** It clashes on the early run's commit (`practiceOnTrial`), with no `practice` result of its own. */
            practiceClashes: boolean().optional(),
            /**
             * Practice has no reading for it because the open batch ahead is stale with no early run
             * to count on: it waits for that batch's repair, or for it to combine again.
             */
            practiceWaitsBatch: boolean().optional(),
            /** The branch work goes into, which this outside pull request clashes with. */
            practiceClashesWith: string().optional(),
            /** Its pushed branch is no longer at the approved version. */
            practiceMoved: boolean().optional()
          })
        ),
        open: object({
          number: number().int().positive().nullable(),
          url: string().nullable(),
          /** Its version, which Stop names. */
          head: string().optional(),
          since: number(),
          members: array(batchTaskSchema),
          hold: object({
            reason: _enum(["checks", "merge-way", "rules"]),
            at: number(),
            checks: array(string()),
            detail: string().nullable(),
            /** The host did not confirm its merge (`BatchHold.unconfirmed`); absent otherwise, and from an older home. */
            unconfirmed: literal(true).optional()
          }).nullable(),
          /** In the host's own merge queue at its version. */
          queued: boolean(),
          /** Its members changed: the next pass combines it again. */
          stale: boolean(),
          /** The declared fixes for its hold, by key. */
          fixKeys: array(string()),
          /**
           * The members it waits for, ready to merge, whose crewmates have not yet answered the
           * captain's newer words (`OpenBatch.waits`); absent with none, and from an older home.
           */
          waits: array(batchTaskSchema.extend({ since: number() })).optional(),
          /**
           * Its checks passed at its version with nothing holding it (`mergingAt`): since when,
           * how many merges the host failed since, and the host's words for the last. Absent
           * while its checks run or it is held, and from an older home.
           */
          merging: object({
            since: number(),
            tries: number().int().nonnegative(),
            said: string().nullable()
          }).optional(),
          /** Its checks as last read at its version; null before the first reading. */
          checks: batchChecksReadingSchema.nullable(),
          /**
           * The task repairing its hold (`OpenBatch.repair`), or a held batch of
           * one's own change, whose crewmate repairs it; null with neither.
           * `own` marks that change's own crewmate, `fixing` a repair that
           * declared its change the hold's fix.
           */
          repair: batchTaskSchema.extend({
            own: boolean(),
            fixing: boolean(),
            /**
             * The open review, or repair assessment, of its task, read on the board for
             * whether it moves the batch; absent from an older home.
             */
            review: batchTaskSchema.nullable().optional()
          }).nullable(),
          /** It waits for its repair's fix after changes were sent back (`OpenBatch.awaits`). */
          awaitsFix: boolean(),
          /** Its repair declared that a rerun passed the failed checks at its version. */
          passed: boolean(),
          /**
           * The failed checks that declaration names (`OpenBatch.passed`);
           * absent with none, and from an older home, which names none.
           */
          passedChecks: array(string()).optional(),
          /** A declared fix joins it at the next pass (`awaitedJoins`); absent from an older home. */
          fixJoins: boolean().optional(),
          /** The declared fix its checks run with before approval (`OpenBatch.trial`), until they fail. */
          checkingFix: batchTaskSchema.nullable(),
          /**
           * The early run with a declared fix (`repairSet.fixes[].trial`) while it stands, failed
           * or passed included: the fix's task, when the run's commit was pushed (epoch ms) and
           * how its checks last read. `failed` while a failed check stands, even with others
           * still running; absent from an older home, which says only `checkingFix`.
           */
          fixRun: batchTaskSchema.extend({
            since: number(),
            outcome: _enum(["running", "failed", "passed"])
          }).nullable().optional()
        }).nullable(),
        leftOut: array(
          batchTaskSchema.extend({
            reason: string(),
            /** The change ahead it clashes with, by key. */
            aheadKey: string().nullable(),
            /** The open review, or repair assessment, of its task; null with none. */
            review: batchTaskSchema.nullable(),
            /**
             * The captain's approval of its task stands at a version newer than
             * the one left out, and its newest run waits on that version's
             * checks: it goes in line again once they pass.
             */
            rejoins: boolean(),
            /** An outside pull request that its kept approval merges alone (`BatchLeftOut.alone`). */
            alone: boolean()
          })
        ),
        finished: array(
          finishedBatchSchema.omit({ members: true, url: true, stopped: true }).extend({
            url: string().nullable(),
            /** Closed by the captain's Stop. */
            stopped: boolean().optional(),
            members: array(batchTaskSchema)
          })
        )
      })
    )
  });
  const CHANGE_REQUEST_KINDS = ["github", "gitlab", "bitbucket"];
  const CHANGE_REQUEST_HOSTS = {
    github: {
      kind: "github",
      publicHost: "github.com",
      serverIntegration: "github-enterprise",
      serverIdPrefix: "ghe",
      publicHostIsServerRow: false,
      changeWord: "pull request",
      handle: "pr",
      numberPrefix: "#",
      requestPath: "pull",
      requestPaths: ["pull", "pulls"],
      comparePath: "compare",
      foldsNames: true,
      quickActions: false,
      holdsOnlyKnownHosts: false,
      addressExample: "github.example.com",
      // The same `repo workflow read:org` the code asks for on github.com.
      keyPage: (host) => `https://${host}/settings/tokens/new?scopes=repo,workflow,read:org&description=Infinitary`,
      batches: true
    },
    gitlab: {
      kind: "gitlab",
      publicHost: "gitlab.com",
      serverIntegration: "gitlab",
      serverIdPrefix: "gitlab",
      publicHostIsServerRow: true,
      changeWord: "merge request",
      handle: "mr",
      numberPrefix: "!",
      requestPath: "-/merge_requests",
      requestPaths: ["-/merge_requests"],
      comparePath: "-/compare",
      foldsNames: false,
      draftTitlePrefix: "Draft: ",
      quickActions: true,
      holdsOnlyKnownHosts: true,
      addressExample: "gitlab.com",
      keyPage: (host) => `https://${host}/-/user_settings/personal_access_tokens?name=Infinitary&scopes=api`,
      batches: true
    },
    /**
     * Bitbucket Cloud (`docs/forge.md`, "Bitbucket pull requests"): an API
     * token the person makes on their Atlassian account with Bitbucket's
     * scopes, sent as a bearer token; its pull requests are `#N` under
     * `pull-requests/`. The scopes are the ones the app reads and writes
     * with once the crew's reach is built too, so one key serves them all.
     */
    bitbucket: {
      kind: "bitbucket",
      publicHost: "bitbucket.org",
      serverIntegration: "bitbucket",
      serverIdPrefix: "bitbucket",
      publicHostIsServerRow: true,
      changeWord: "pull request",
      handle: "pr",
      numberPrefix: "#",
      requestPath: "pull-requests",
      requestPaths: ["pull-requests"],
      comparePath: "branches/compare",
      // Bitbucket names the branch first, then the branch it builds on, split by a carriage return.
      compareRange: (base, branch) => `${branch}%0D${base}`,
      // Bitbucket's workspace and repository names are lower case in every address.
      foldsNames: true,
      quickActions: false,
      holdsOnlyKnownHosts: true,
      addressExample: "bitbucket.org",
      // Atlassian keeps every Cloud API token on the person's account, not on
      // bitbucket.org; a Data Center server keeps its HTTP access tokens itself.
      keyPage: (host) => host === "bitbucket.org" ? "https://id.atlassian.com/manage-profile/security/api-tokens" : `https://${host}/plugins/servlet/access-tokens/manage`,
      keyAccount: "your Atlassian account",
      keyScopes: [
        "read:user:bitbucket",
        "read:workspace:bitbucket",
        "read:repository:bitbucket",
        "write:repository:bitbucket",
        "read:pullrequest:bitbucket",
        "write:pullrequest:bitbucket",
        "read:pipeline:bitbucket",
        "write:pipeline:bitbucket"
      ],
      batches: true,
      // Bitbucket Data Center on the person's own server: its own pages and
      // its own REST API (`docs/forge.md`, "Bitbucket Data Center").
      server: {
        projectPage: bitbucketServerProjectPage,
        comparePage: (base, branch) => `compare/commits?sourceBranch=${encodeURIComponent(`refs/heads/${branch}`)}&targetBranch=${encodeURIComponent(`refs/heads/${base}`)}`,
        batches: true,
        api: "bitbucket-data-center"
      }
    }
  };
  function bitbucketServerProjectPage(owner, name) {
    const segments = owner.split("/").filter(Boolean);
    const key = (segments[0]?.toLowerCase() === "scm" ? segments.slice(1) : segments).join("/");
    const slug = encodeURIComponent(name.toLowerCase());
    if (key.startsWith("~"))
      return `users/${encodeURIComponent(key.slice(1).toLowerCase())}/repos/${slug}`;
    return `projects/${encodeURIComponent(key.toUpperCase())}/repos/${slug}`;
  }
  function changeRequestKind(kind) {
    return CHANGE_REQUEST_KINDS.find((entry) => entry === kind);
  }
  function changeRequestHost(kind) {
    const known = changeRequestKind(kind);
    return known ? CHANGE_REQUEST_HOSTS[known] : void 0;
  }
  function serverFactsAt(kind, host) {
    const facts = changeRequestHost(kind);
    return facts && host && host !== facts.publicHost ? facts.server : void 0;
  }
  function hasChangeRequests(kind) {
    return changeRequestKind(kind) !== void 0;
  }
  const contributionProjectSchema = strictObject({
    id: number().int().positive(),
    fullName: string().min(1),
    origin: string().url()
  });
  const contributionDestinationSchema = _enum(["upstream", "fork"]);
  const contributionRouteSchema = strictObject({
    upstream: contributionProjectSchema,
    fork: contributionProjectSchema.nullable(),
    /** An imported owned fork waits for the person's choice, never a host guess. */
    destination: contributionDestinationSchema.nullable(),
    /** Written before a create request; an uncertain request is never sent twice. */
    creationAttempted: boolean().optional()
  });
  strictObject({
    number: number().int().positive(),
    state: _enum(["open", "merged", "closed"]),
    updatedAt: string().optional()
  });
  const contributorDisclosureSchema = string().trim().max(300);
  const appFollowStepSchema = _enum(["getting", "waiting", "restarting", "cannot", "failed"]);
  const appFollowReasonSchema = _enum([
    "package-manager",
    "own-window",
    "installation",
    "unpublished",
    "policy",
    "home-first"
  ]);
  const appFollowReportSchema = strictObject({
    version: string().min(1).max(64),
    step: appFollowStepSchema,
    percent: number().min(0).max(100).optional(),
    reason: appFollowReasonSchema.optional(),
    /** The app's own words for what stopped it, said after the home's. */
    problem: string().min(1).max(400).optional(),
    /**
     * On `waiting`: the row's Update was pressed, so it waits only for the
     * words typed there to be sent, not for nobody to use the app.
     */
    pressed: literal(true).optional()
  });
  strictObject({ deviceId: string().min(1).max(64) });
  const AWAKE_SAYS = ["keep", "sleep", "usual"];
  const awakeSaySchema = _enum(AWAKE_SAYS);
  const awakePowerSchema = _enum(["plugged", "battery"]);
  const AWAKE_DIRECTION_MAX = 500;
  const awakeRuleSchema = strictObject({
    plugged: awakeSaySchema,
    battery: awakeSaySchema,
    /** The standing direction that decided, whole or cut to its first words. */
    direction: string().min(1).max(AWAKE_DIRECTION_MAX).optional()
  });
  const awakeLineSchema = strictObject({
    keeps: boolean(),
    power: awakePowerSchema,
    can: boolean(),
    direction: string().min(1).max(AWAKE_DIRECTION_MAX).optional()
  });
  strictObject({
    power: awakePowerSchema,
    can: boolean()
  });
  const AWAKE_ORDER = "inf:computer:awake";
  ({
    [AWAKE_ORDER]: {
      request: tuple([awakeRuleSchema])
    }
  });
  object({
    /** The commit the build was made from: a release's source index's, or a source run's. */
    commit: string().regex(/^[a-f0-9]{40,64}$/).optional(),
    /** True for a run from source: absent for an installed release. */
    source: literal(true).optional()
  });
  function shortCommit(commit) {
    return commit.slice(0, 7);
  }
  const REMOTE_KINDS = [
    "phones",
    "computer-windows",
    "work-computers",
    "this-computer-users"
  ];
  _enum(REMOTE_KINDS);
  const deviceAbilitySchema = _enum(["control", "work"]);
  const abilityFixedSchema = _enum([
    "phone",
    "another-user",
    "own-first-mate",
    "same-computer",
    "joined-before",
    "runs-first-mate",
    "runner-work",
    "policy"
  ]);
  const abilitySwitchSchema = strictObject({
    on: boolean(),
    fixed: abilityFixedSchema.optional()
  });
  const deviceAbilitiesSchema = strictObject({
    control: abilitySwitchSchema,
    work: abilitySwitchSchema
  });
  const abilityGrantSchema = strictObject({ control: boolean(), work: boolean() }).refine((grant) => grant.control || grant.work);
  const abilityRefusalSchema = _enum(["last", "fixed", "unknown", "unreadable"]);
  union([
    strictObject({ ok: literal(true) }),
    strictObject({ ok: literal(false), refused: abilityRefusalSchema })
  ]);
  const hostLabel = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
  const HOST_NAME = new RegExp(`^(?=.{1,253}$)${hostLabel}(?:\\.${hostLabel})*$`, "i");
  const IPV6 = /^[0-9a-f:.]{2,45}$/i;
  const dialAddressSchema = string().refine((text) => splitDialAddress(text) !== null, {
    // i18n-exempt: this is a schema diagnostic, not the localized recovery message.
    message: "Expected host:port"
  });
  function splitDialAddress(text) {
    const match = /^(?:\[([^\]]+)\]|([^:[\]]+)):(\d{1,5})$/.exec(text);
    if (!match) return null;
    const [, v6, name, portText] = match;
    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    if (v6 !== void 0) return IPV6.test(v6) && v6.includes(":") ? { host: v6, port } : null;
    return name !== void 0 && HOST_NAME.test(name) ? { host: name, port } : null;
  }
  const tailscaleStateSchema = _enum(["off", "starting", "needs-login", "running", "error"]);
  strictObject({
    nodeName: string().max(255).optional(),
    dnsName: string().max(255).optional(),
    loginName: string().max(255).optional(),
    displayName: string().max(255).optional(),
    tailscaleIP: string().max(64).optional()
  });
  const tailscaleStatusSchema = strictObject({
    enabled: boolean(),
    state: tailscaleStateSchema,
    available: boolean(),
    authUrl: string().max(2048).optional(),
    account: string().max(255).optional(),
    tailnet: string().max(255).optional(),
    deviceName: string().max(255).optional(),
    dnsName: string().max(255).optional(),
    ips: array(string().max(64)).max(8),
    keyExpiry: string().max(64).optional(),
    magicDnsEnabled: boolean().optional(),
    httpsEnabled: boolean().optional(),
    certDomains: array(string().max(255)).max(8).optional(),
    /**
     * Why it is not running: the helper's own failure while `state` is `error`, or,
     * while `state` is `needs-login` with no `authUrl`, Tailscale's last
     * sign-in error, such as its sign-in service refusing the connection.
     * Carried in this field a computer on an older version already reads.
     */
    error: string().max(500).optional()
  });
  strictObject({
    privateNetwork: boolean()
  });
  const phoneTailscaleSchema = strictObject({
    inApp: boolean(),
    privateNetwork: boolean()
  });
  strictObject({
    deviceId: string().min(1).max(64),
    status: tailscaleStatusSchema,
    needsUpdate: literal(true).optional(),
    /** It holds a private-network address of its own (`computer-private-network`). */
    privateNetwork: literal(true).optional()
  });
  ({
    "inf:tailscale:status": {
      request: tuple([])
    },
    "inf:tailscale:set": {
      request: tuple([strictObject({ enabled: boolean() })])
    },
    "inf:tailscale:logout": {
      request: tuple([])
    }
  });
  const updateChannelSchema = _enum(["stable", "alpha"]);
  const updateWorkSchema = object({
    state: _enum(["saving", "resuming"]),
    /**
     * Saving: each task whose running work the update waits for, by its
     * title. Resuming: each task whose work has not started again.
     */
    tasks: array(string()),
    /**
     * Saving: when the save's limit passes (`UPDATE_SAVE_LIMIT_MS`), in
     * milliseconds since the epoch, after which the update is let go.
     * Absent from an older core, and from a save with no limit.
     */
    until: number().optional()
  });
  const updateLetGoSchema = object({ tasks: array(string()) });
  strictObject({
    now: literal(true).optional(),
    /**
     * The person ticked "From now on, install updates with no password" beside
     * Install on this computer's own Version row (`linux-password-free-updates.md`):
     * the system asks the password once to allow Infinitary's own updater,
     * then this install and every later one runs it with none. Only this
     * computer's own window sends it; a view's install never does.
     */
    allowPasswordFree: literal(true).optional()
  });
  object({
    currentVersion: string(),
    /** The subscription the status was read for. */
    channel: updateChannelSchema,
    latestVersion: string().nullable(),
    updateAvailable: boolean(),
    releaseUrl: string().nullable(),
    /**
     * The command that installs the offered version by hand, shown selectable
     * in the panel: the installed channel's cask upgrade on a Mac, the package
     * manager's on Arch or NixOS, or the system installer's when installing
     * from the app could not finish. Empty when there is none.
     */
    upgradeCommand: string(),
    /**
     * Present when the app installs the offered version itself (a deb, an rpm
     * or an AppImage on Linux; docs/alpha.md "Updates on Linux").
     */
    install: object({
      /** The system asks for the person's password before it installs. */
      asksPassword: boolean(),
      /** A Mac update downloads, verifies and restarts only after consent. */
      restarts: boolean().optional()
    }).optional(),
    /**
     * A deb or rpm whose package ships Infinitary's own updater
     * (docs/linux-packages.md, "Updates with no password";
     * `linux-password-free-updates.md`): `on` when this account may run it
     * with no password now, and `line`, the one command that allows it at
     * the computer, with no screen too. Absent for every other copy.
     */
    passwordFree: object({ on: boolean(), line: string() }).optional(),
    /** The local app owns a persistent choice, independently of the installed version. */
    channelChoice: boolean().optional(),
    phase: _enum(["idle", "checking", "downloading", "installing", "ready", "error"]).optional(),
    percent: number().min(0).max(100).optional(),
    problem: string().optional(),
    notice: string().optional(),
    /**
     * When the release source last answered a check, in milliseconds since the
     * epoch: the up-to-date line says how long ago (docs/alpha.md "Update
     * channels"). Absent before a first answer, and from an older core.
     */
    checkedAt: number().optional(),
    /** The crew's work around this update, while there is any to save or resume. */
    work: updateWorkSchema.optional(),
    /** Sent only by an older core (`updateLetGoSchema`). */
    letGo: updateLetGoSchema.optional(),
    /**
     * A copy run from source by `pnpm dev`'s starter (docs/alpha.md, "Updates
     * from source"): the branch it follows where the project lives, how many
     * commits that branch has that this copy lacks, and, when it has some,
     * why the copy cannot move forward to them. Its versions are short
     * commits. Absent for an installed copy, and from an older core.
     */
    source: object({
      branch: string(),
      behind: number().int().min(0),
      held: _enum(["edited", "ahead"]).optional()
    }).optional(),
    /**
     * The paired phone or Mac, by its name, that started the update under way
     * (`home-update.md`): the notice says so, beside Update later.
     */
    askedFrom: string().optional(),
    /**
     * The channel is set by this computer's administrator policy
     * (`updateChannel`, docs/managed-policy.md; `policy-locked-values.md`):
     * `channel` is the policy's, no choice changes it, and `sources` are the
     * policy's sources that set it, each by its kind and where it lives, its
     * policy addresses among them.
     * `cask` is the Homebrew cask a Homebrew copy follows. Absent with no
     * such policy, and from an older core.
     */
    channelLock: object({
      sources: array(object({ kind: string().max(64), location: string().max(4096) })).max(144),
      cask: string().max(256).optional()
    }).optional()
  });
  union([
    object({ ok: literal(true) }),
    object({
      ok: literal(false),
      /** What happened and what to do, in the panel's own words. */
      problem: string(),
      /**
       * The person chose Update later while work was saved: nothing went
       * wrong, the update waits and the work carries on.
       */
      later: literal(true).optional()
    })
  ]);
  object({
    startAtLogin: boolean(),
    showInDock: boolean()
  });
  const minuteOfDaySchema = number().int().min(0).max(1439);
  const workHoursWindowSchema = strictObject({
    /** The weekdays it starts on, 0 for Sunday through 6 for Saturday, each once. */
    days: array(number().int().min(0).max(6)).min(1).max(7).refine((days) => new Set(days).size === days.length, "Each weekday once."),
    from: minuteOfDaySchema,
    to: minuteOfDaySchema
  });
  const workHoursSchema = strictObject({
    /** An IANA time zone, the person's own when the hours were set; the core checks it is one. */
    zone: string().min(1).max(64),
    windows: array(workHoursWindowSchema).min(1).max(14)
  });
  const workSetupReasonSchema = _enum([
    "other-home",
    "other-entry",
    "removal-unfinished",
    "app-place",
    "background-off",
    "no-background",
    "newer-work",
    "local-network",
    "not-reached"
  ]);
  strictObject({
    state: _enum(["running", "starting", "blocked"]),
    reason: workSetupReasonSchema.optional(),
    copyGone: literal(true).optional()
  });
  const deviceWorkSetupSchema = strictObject({
    state: _enum(["starting", "blocked"]),
    reason: workSetupReasonSchema.optional()
  });
  strictObject({ deviceId: string().min(1).max(64) });
  const ADDED_ADDRESSES_MAX = 2;
  const deviceAddressNetworkSchema = _enum(["local", "private"]);
  const deviceFirewallSchema = strictObject({
    name: _enum(["ufw", "firewalld", "nixos"]),
    port: number().int().min(1).max(65535)
  });
  const windowsFirewallSchema = strictObject({
    name: literal("windows"),
    port: number().int().min(1).max(65535),
    program: string().min(1).max(1024),
    profiles: array(_enum(["domain", "private", "public"])).min(1).max(3),
    blockRule: boolean(),
    blockAll: boolean()
  });
  strictObject({
    addresses: array(
      strictObject({ address: string().min(1).max(64), network: deviceAddressNetworkSchema })
    ),
    chosen: string().min(1).max(64).nullable(),
    current: string().min(1).max(64).nullable(),
    /** This computer's name on the local network, such as `kuns-macbook-pro.local`, when it has one. */
    name: string().min(1).max(253).optional(),
    firewall: deviceFirewallSchema.optional(),
    /** On a Windows home, its firewall that may keep devices out; absent when none is known to. */
    windowsFirewall: windowsFirewallSchema.optional(),
    /**
     * False on a home that cannot set a computer up by its address (a Windows
     * PC): + A computer offers the link and the command instead of the address
     * form. Absent where it can.
     */
    addsByAddress: literal(false).optional(),
    /**
     * Addresses a window gave this home after it reached the home there with
     * the home's own key (docs/devices.md, "An address a window gave"),
     * newest first: who gave each, by id and the name Devices shows, and
     * when. Links and welcomes offer them after this computer's own; the
     * connection never listens on them. Absent while there are none.
     */
    added: array(
      strictObject({
        address: dialAddressSchema,
        by: string().min(1).max(64),
        byName: string().min(1).max(128).optional(),
        at: number().int().nonnegative()
      })
    ).max(ADDED_ADDRESSES_MAX).optional()
  });
  strictObject({
    outcome: _enum(["reached", "other-key", "no-answer", "not-an-address", "no-route"]),
    at: dialAddressSchema.optional()
  });
  const START_STEPS = [
    "launch",
    "saved-data-check",
    "pi-accounts",
    "account-warm",
    "shell-path",
    "database-open",
    "settings-runbooks",
    "projects",
    "forges",
    "stores-quota",
    "devices",
    "personal-workspace",
    "task-channel",
    "crew-plugins",
    "local-orchestrator",
    "firstmate-wiring",
    "door",
    "connected"
  ];
  const commandEndingSchema = _enum([
    "quit",
    "signal",
    "updated",
    "restart",
    "start-failed",
    "crashed",
    "not-answering"
  ]);
  const commandNoticeSchema = strictObject({
    /**
     * `waiting` while its start entry is expected to start it again, or, on
     * `not-answering`, during startup or while Start it here waits for that run to stop;
     * `stopped` once Start it here is offered.
     */
    state: _enum(["waiting", "stopped"]),
    ending: commandEndingSchema,
    start: strictObject({
      step: _enum(START_STEPS),
      elapsed: number().int().nonnegative(),
      onStep: number().int().nonnegative(),
      phase: _enum(["moving", "connecting", "stalled", "long", "unreachable"]),
      restarts: number().int().nonnegative(),
      repeat: literal(true).optional()
    }).optional(),
    /**
     * Set when this window started the program itself (docs/run.md, "The
     * window starts it"): the person never ran a command, so the line speaks
     * of their first mate, and Start it here starts that program again.
     */
    byWindow: literal(true).optional(),
    /**
     * Set on `not-answering` when the notice names no run that does not
     * answer: its door named none, or another run holds the folder now.
     * Start it here then stops nothing, and the app starting again connects
     * to whichever run is there; the line says so.
     */
    retries: literal(true).optional(),
    /**
     * Why a start this window asked of macOS ran nothing: launchd's own reason from its log, a log
     * this account cannot read, or `never-ran`, where launchd took the job, was asked to start it
     * directly too and never ran it, which writes no reason (`kickRunAgent`).
     */
    macStartDiagnostic: discriminatedUnion("kind", [
      strictObject({ kind: literal("reason"), text: string() }),
      strictObject({ kind: literal("unreadable") }),
      strictObject({ kind: literal("never-ran") })
    ]).optional()
  });
  const leftReasonSchema = _enum(["left", "removed"]);
  const viewContactSchema = _enum(["reaching", "in-reach", "lost", "closed"]);
  const takeOverOfferSchema = strictObject({
    copyAt: number().int().nonnegative(),
    goodbye: _enum(["sleep", "quit"]).nullable(),
    copies: array(
      strictObject({
        name: string().min(1).max(64),
        copyAt: number().int().nonnegative().nullable(),
        newer: boolean()
      })
    ).max(64),
    ready: boolean(),
    asked: strictObject({
      state: _enum(["running", "started", "refused"]),
      text: string().min(1).max(600)
    }).nullable()
  });
  const STEPPED_DOWN_LINES = 20;
  const steppedDownSchema = strictObject({
    from: string().min(1).max(160),
    at: number().int().nonnegative(),
    since: number().int().nonnegative().nullable(),
    lines: array(
      strictObject({
        task: string().max(160),
        at: number().int().nonnegative(),
        text: string().max(300)
      })
    ).max(STEPPED_DOWN_LINES)
  });
  discriminatedUnion("role", [
    strictObject({
      role: literal("home"),
      left: strictObject({
        name: string().min(1).max(128),
        reason: leftReasonSchema,
        at: number().int().nonnegative()
      }).nullable(),
      /**
       * The times the window here read everything again after a gap in what
       * its first mate told it over the local door; absent until the first.
       */
      caughtUp: number().int().positive().optional(),
      /**
       * The times the window's link to its first mate over the local door came
       * back after a drop, replayed or not; absent until the first. The window
       * asks its one-time reads again on each.
       */
      linkBack: number().int().positive().optional(),
      /**
       * The window was opened beside Infinitary started by a command, which no
       * longer runs (`./commandNotice.ts`): absent while it runs, and in a
       * window whose own program runs the first mate.
       */
      command: commandNoticeSchema.optional(),
      /**
       * This computer's work takes work for the first mate on `name`, which
       * turned off its Can control your first mate (docs/view.md, "A computer
       * that cannot control"): with `control` false the window says so; once
       * it is turned back on while this window runs, `control` is true and the
       * window offers Control it from here, with no new link.
       */
      workFor: strictObject({ name: string().min(1).max(256), control: boolean() }).optional(),
      /**
       * The window stands beside Infinitary started by a command, which runs
       * the first mate in a program of its own (docs/run.md, "Quit and Stop"):
       * quitting closes only the window, and Settings → General offers Stop.
       */
      byCommand: literal(true).optional()
    }),
    strictObject({
      role: literal("view"),
      deviceId: string().min(1).max(128).optional(),
      name: string().min(1).max(128),
      address: string().min(1).max(256),
      joinedAt: number().int().nonnegative(),
      contact: viewContactSchema,
      readOnly: _enum(["newer-there", "older-there"]).nullable(),
      /**
       * The first mate there refused this computer's window because its Can
       * control your first mate is off (docs/devices.md, "What a computer can
       * do"): the window says so, and is let in again once it is on.
       */
      controlOff: literal(true).optional(),
      /**
       * While `readOnly`, the first mate there still hears this Mac's
       * plain-text messages (the `messages-while-reading` contract change), so
       * the message box stays on (docs/view.md, "Two versions apart").
       */
      messagesWhileReading: literal(true).optional(),
      /**
       * The first mate there answers its own update's requests
       * (`inf:home-update:*`, the `home-update` contract change), so Settings
       * → General offers its Update row (docs/view.md, "Updating the first
       * mate's computer").
       */
      homeUpdates: literal(true).optional(),
      /**
       * The first mate there also checks for updates and changes its update
       * channel when this Mac asks (`inf:home-update:check` and `:channel`,
       * the `home-update-check` contract change), so its update row offers
       * Check for updates and the Update channel row sets that computer's channel.
       */
      homeUpdateChecks: literal(true).optional(),
      /**
       * The first mate's computer resets itself when this Mac's Reset
       * Infinitary row asks (`inf:home-reset:start`, the `home-reset` contract
       * change), so Settings → General offers that row (docs/reset.md).
       */
      homeResets: literal(true).optional(),
      /** Login, panel recovery and runbook files on the first mate's computer. */
      homeSettings: literal(true).optional(),
      /** The home checks the steps this computer can run over its own SSH. */
      adminSteps: literal(true).optional(),
      /**
       * The first mate takes a whole set of pictures in one message (the
       * `message-picture-sets` contract change), so a message from this Mac may
       * carry more than four (docs/composer.md, "Paste and limits").
       */
      pictureSets: literal(true).optional(),
      /**
       * The first mate takes any attached file up to 25 MB together in one
       * message (the `message-any-files` contract change), so a view turns
       * non-text or >5 MB files into chips instead of refusing them
       * (docs/composer.md, "Files").
       */
      anyFiles: literal(true).optional(),
      /**
       * The first mate's computer takes a panel's setting change from this
       * window (the `panel-settings-from-a-view` contract change), so its
       * panels get the settings they were granted (docs/ui-plugins.md,
       * "Changing settings").
       */
      panelSettings: literal(true).optional(),
      /** The first mate targets this window for a panel's dictation changes (`window-dictation`). */
      windowDictation: literal(true).optional(),
      /**
       * The first mate takes >25 MB file references in one message (the
       * `message-file-references` contract change), so a computer that runs work
       * may attach files up to 1 GB by reference without copying them at send
       * (docs/composer.md, "Files").
       */
      fileReferences: literal(true).optional(),
      /**
       * The first mate's computer names each browser sign-in's attempt (the
       * `integration-sign-in-attempts` contract change), so Settings →
       * Integrations may cancel or reopen one attempt alone (docs/integrations.md).
       */
      signInAttempts: literal(true).optional(),
      /**
       * The first mate's computer takes the person's own app for an MCP
       * server's sign-in (the `mcp-own-app` contract change), so Settings →
       * Integrations offers its fields (docs/integrations.md, "An app of your own").
       */
      mcpOwnApps: literal(true).optional(),
      /**
       * The first mate's computer knows X's row (the `x-integration` contract
       * change), so Settings → Integrations offers X's setup and a kept app
       * (docs/integrations.md, "X").
       */
      xIntegration: literal(true).optional(),
      homeUsageTaskSort: literal(true).optional(),
      /**
       * What this Mac's cards ask of the first mate there, read from its latest
       * welcome so showing, seeing or answering a card asks nothing more
       * (docs/view.md, "What the cards there read"): notes on a card
       * (`card-annotations`), a note's place (`card-note-places`), a button
       * that carries the field (`choice-attachments`), the Crewmate tab's
       * files (`crewmate-tab-files`), the exact update seen
       * (`card-current-update-seen`), shared card drafts (`card-drafts`) and
       * the model menu on a card's review buttons (`review-model-menu`).
       */
      cardAnnotations: literal(true).optional(),
      notePlaces: literal(true).optional(),
      choiceAttachments: literal(true).optional(),
      crewmateFiles: literal(true).optional(),
      seenUpdates: literal(true).optional(),
      cardDrafts: literal(true).optional(),
      reviewModelMenu: literal(true).optional(),
      heardAt: number().int().nonnegative().nullable(),
      caughtUp: number().int().nonnegative(),
      /**
       * The times this Mac's link to the first mate there came back after a
       * drop, replayed or not; absent until the first. The window asks its
       * one-time reads again on each.
       */
      linkBack: number().int().positive().optional(),
      /**
       * The pushes this Mac missed are still arriving from a welcome that
       * replays them, so the window says it is catching up until they are in
       * (docs/view.md, "Live, catching up or out of reach").
       */
      replaying: literal(true).optional(),
      runsWork: boolean().optional(),
      /**
       * The first mate there is too old to answer what every view now asks
       * (the `every-view-asks` contract change), so its settings and sign-ins
       * wait for an update there (docs/view.md, "A first mate on an older version").
       */
      needsUpdateThere: literal(true).optional(),
      /**
       * The first mate there is too old to show a task's browser here (the
       * `browser-from-any-view` contract change), so its view says to update
       * Infinitary there (docs/view.md, "A task's browser on a view").
       */
      browserNeedsUpdateThere: literal(true).optional(),
      /**
       * The first mate there cannot take a sign-in's return from this computer
       * (the `sign-in-return` contract change), so a sign-in whose page comes
       * back to that computer waits for an update there (docs/view.md, "A
       * sign-in that returns to the first mate's computer").
       */
      returnsNeedUpdateThere: literal(true).optional(),
      /**
       * A sign-in there waits for its page's return from this computer, by the
       * return's id: `caught` while this computer listens for the browser, and
       * false when it could not, so Settings asks for the address instead.
       */
      signInReturn: strictObject({ id: string().min(1).max(64), caught: boolean() }).optional(),
      /**
       * The first mate there does not answer a view its computers, phones
       * and Knowledge (the `devices-from-a-view` contract change), so Devices
       * waits for an update there (docs/view.md, "A first mate on an older version").
       */
      devicesNeedUpdateThere: literal(true).optional(),
      /** The home lists `move-from-a-view`: this window can offer the move, copy and keep-one controls. */
      moveFromView: literal(true).optional(),
      /**
       * This computer dials the first mate at addresses it keeps, rather than
       * only through that computer's own SSH, so while it is out of reach
       * Settings -> Devices offers Reach it at another address (docs/view.md,
       * "Out of reach: another address"). Absent when Can control your first
       * mate is off: the home refuses this window's hello at every address.
       */
      reachesAnother: literal(true).optional(),
      /**
       * The first mate there does not answer Settings -> Secrets from a view
       * (the `secrets-from-a-view` contract change), so Secrets says to update
       * Infinitary there (docs/view.md, "Settings on a view").
       */
      secretsNeedUpdateThere: literal(true).optional(),
      /**
       * This Mac keeps a copy of the first mate's record and the first mate
       * is out of reach: Take over, with what it is based on (docs/devices.md,
       * "Taking over"). Absent while that Mac is in reach, or this Mac keeps
       * no whole copy.
       */
      takeOver: takeOverOfferSchema.optional(),
      /**
       * This Mac's own work half is not running, or has not reached the first
       * mate's computer, and why (docs/view.md, "A Mac that runs work"): the
       * window's notice says so with Try again. Absent while it runs and is
       * in reach, or is still being set up.
       */
      workSetup: deviceWorkSetupSchema.optional(),
      /**
       * A second first mate answered with the same home number but another
       * takeover (docs/devices.md, "Two homes with one number"): this Mac
       * refused it and stays with the one it knew; its name when it said one.
       */
      twoHomes: strictObject({ name: string().max(200).nullable() }).optional(),
      /**
       * This Mac was the first mate's home until a computer that kept a copy
       * took over (docs/devices.md, "An old home that returns"): what it saved
       * after that copy, which never reached it. Absent otherwise.
       */
      steppedDown: steppedDownSchema.optional(),
      /**
       * The first mate's computer removed the entry this window held while this
       * Mac's work still runs for it as another, so the window carries on as
       * that one (docs/view.md, "A Mac that runs work"): when it did. Absent
       * otherwise.
       */
      carriedOn: strictObject({ at: number().int().nonnegative() }).optional()
    })
  ]);
  discriminatedUnion("ok", [
    strictObject({ ok: literal(true) }),
    strictObject({
      ok: literal(false),
      refused: _enum([
        "not-a-link",
        "kind",
        "used",
        "expired",
        "unknown",
        "unreachable",
        "not-that-mac",
        "other"
      ])
    })
  ]);
  const deviceKindSchema = _enum(["mac", "work", "view"]);
  _enum(["view", "work"]);
  const deviceSystemSchema = _enum(["macos", "linux", "windows", "ios", "android"]);
  const deviceChipSchema = _enum(["arm64", "x64"]);
  const PAIRING_LINK_PREFIX = "infinitary://join?";
  const KEY_TEXT_PATTERN = /^[A-Za-z0-9_-]{43}$/;
  const keyTextSchema = string().regex(KEY_TEXT_PATTERN);
  const deviceNameSchema = string().trim().min(1).max(64).regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u);
  const homeViaSchema = literal("ssh");
  const PAIRING_LINK_ALSO_MAX = 8;
  strictObject({
    /** The kind the home made the link for. */
    kind: deviceKindSchema,
    /** Where to dial, unless `via` says the device reaches the home another way. */
    at: dialAddressSchema,
    /** The home's pin: SHA-256 of its public key, base64url. */
    key: keyTextSchema,
    /** The one-use code. */
    code: keyTextSchema,
    /** How the device reaches the home; absent, at `at`. */
    via: homeViaSchema.optional(),
    /**
     * The other addresses to try, after `at`, when the first does not answer.
     * One optional part, so a link without it reads as before.
     */
    also: array(dialAddressSchema).max(PAIRING_LINK_ALSO_MAX).optional(),
    /**
     * The one switch the link grants alone, when its add form turned the
     * other off (docs/devices.md, "Choosing what it can do"); absent, both.
     * Only words read it: the home keeps what the form allowed with the link
     * and grants no more, whatever a device says.
     */
    can: deviceAbilitySchema.optional()
  });
  const deviceUserNameSchema = string().min(1).max(64).regex(/^[A-Za-z0-9_](?:[A-Za-z0-9_.@ -]*[A-Za-z0-9_.@-])?$/);
  const deviceRemovalStageSchema = _enum(["when-back", "bringing-work", "cleaning-up"]);
  strictObject({
    into: string().min(1).max(64),
    cert: string().min(1).max(8192),
    signature: string().regex(/^[A-Za-z0-9_-]+$/).max(512)
  });
  _enum(["when-back", "now"]);
  const foundToolsSchema = strictObject({
    git: boolean(),
    claudeCode: boolean()
  });
  const deviceUpdateBySchema = _enum(["remote-login", "connection", "command"]);
  const deviceOtherVersionSchema = strictObject({
    app: string().min(1).max(64).optional(),
    than: _enum(["older", "newer"]).optional(),
    takesWork: boolean(),
    updateBy: deviceUpdateBySchema,
    downloads: literal(true).optional(),
    /**
     * This computer runs source at a commit, and Match builds that commit there
     * (docs/devices.md, "Matching the home's build"); absent when Match brings
     * it to this computer's installed version.
     */
    source: strictObject({ commit: string().regex(/^[a-f0-9]{40,64}$/) }).optional()
  });
  const deviceAppVersionSchema = strictObject({
    app: string().min(1).max(64).optional(),
    than: _enum(["older", "newer"]).optional(),
    same: literal(true).optional(),
    /**
     * Where that app stands in catching up with this computer's version, as
     * it last told it (docs/view.md, "Following the home's version";
     * `app-follows-home`): absent while it said nothing for this version.
     */
    follow: appFollowReportSchema.optional()
  });
  const sshStopReasonSchema = _enum([
    "host-unknown",
    "host-changed",
    "key-refused",
    "key-locked",
    "agent-declined",
    "agent-not-running",
    "forwarding-refused",
    "not-set-up",
    "other-home"
  ]);
  const automaticStartupSchema = _enum([
    "available",
    "at-login",
    "failed",
    "unavailable",
    "unknown"
  ]);
  const deviceSshSchema = strictObject({
    state: _enum(["connected", "connecting", "reconnecting", "at-login", "not-started", "stopped"]),
    reason: sshStopReasonSchema.optional(),
    automaticStartup: automaticStartupSchema.optional()
  });
  const computerReachSchema = _enum([
    "in-reach",
    "connecting",
    "reconnecting",
    "out-of-reach"
  ]);
  function awayWord(connecting, updating, restarting) {
    if (updating && restarting) return devicesAwayRestarting();
    if (updating) return devicesAwayUpdating();
    return connecting ? "connecting" : "out of reach";
  }
  const deviceViewSchema = strictObject({
    id: string().min(1).max(64),
    kind: deviceKindSchema,
    /**
     * The name every place shows: the one the person chose for it
     * (docs/devices.md, "A name the person chooses"), or its own.
     */
    name: deviceNameSchema,
    /**
     * The device's own name, only while the person chose another (`name`):
     * either word still selects it (`deviceNamed`). A view that does not list
     * `device-saved-names` is sent the list without it.
     */
    ownName: deviceNameSchema.optional(),
    /** When it joined, in milliseconds since the epoch. */
    pairedAt: number().int().nonnegative(),
    /**
     * What the captain allows it (docs/devices.md, "What a computer can do"):
     * Can control your first mate and Can take work. A view that does not
     * list `device-abilities` is sent the row without it, with the narrower
     * kind the saved list keeps.
     */
    abilities: deviceAbilitiesSchema.optional(),
    /**
     * The hours it takes work the app places on its own (docs/devices.md,
     * "Work hours"); absent is any time. A view that does not list
     * `computer-work-hours` is sent the row without it.
     */
    workHours: workHoursSchema.optional(),
    /**
     * The macOS user a computer that runs work runs as, as it said when it
     * joined; absent for a view.
     */
    user: deviceUserNameSchema.optional(),
    automaticStartup: automaticStartupSchema.optional(),
    /**
     * Whether it joined from this Mac itself - another macOS user here, or a
     * second app on this Mac - as the home saw where it dialed from. Absent on
     * a device that joined before the home recorded it.
     */
    onThisMac: boolean().optional(),
    /**
     * Retired: an older home's mark on its own computer's work service, which
     * a home that lists `work-joins-home` takes over at its start instead
     * (docs/devices.md, "Work a move left beside the first mate") and never sends.
     */
    homeWork: literal(true).optional(),
    /**
     * This computer's own work service, whose work could not join the first
     * mate at its start and was put back: it runs as before, and the first
     * mate tries again after its next update. A view that does not list
     * `work-joins-home` is sent the list without it.
     */
    joinFailed: literal(true).optional(),
    /**
     * The address its person added it at over Remote Login, such as
     * `sam@mini.local` (docs/devices.md, "Adding a computer by its address"): the
     * home updates Firstmate there, and removes what it set up there, the same
     * way. Absent on a device added by a link or a command.
     */
    remoteLogin: string().min(1).max(255).optional(),
    /** A verified address used only for an Ubuntu package update, not for pairing. */
    packageUpdateAt: string().min(1).max(255).optional(),
    /**
     * The system it runs and its chip, as its last hello said them
     * (docs/devices.md, "What a device is"); absent on a device that has not
     * said them since the home began keeping them.
     */
    system: deviceSystemSchema.optional(),
    chip: deviceChipSchema.optional(),
    // What the home reads of each device right now, for Settings -> Devices
    // (docs/devices.md, "Your devices"); never saved in the list.
    /** It is in reach: a computer that runs work takes work, a Mac that controls this Firstmate is connected. */
    inReach: boolean().optional(),
    /**
     * Connected now on another version of Firstmate than this Mac's, whether
     * or not it takes work; absent while it runs this Mac's version, and while
     * it is out of reach, when the home cannot tell.
     */
    otherVersion: deviceOtherVersionSchema.optional(),
    /**
     * The version of Infinitary its work runs, while connected on this
     * computer's version; one on another version says it in `otherVersion`.
     */
    workVersion: string().min(1).max(64).optional(),
    /**
     * The Infinitary app open on it now, while it controls this computer:
     * its version, and how it compares with this computer's. Absent while no
     * app is open there, when this computer cannot tell.
     */
    appVersion: deviceAppVersionSchema.optional(),
    /** When it was last in reach, in milliseconds since the epoch. */
    seenAt: number().int().nonnegative().optional(),
    /**
     * When the connection the row calls connected began, in milliseconds
     * since the epoch. Absent while it is not connected. A "could not reach"
     * line goes when this is newer than the line (protocol 8.17).
     */
    connectedAt: number().int().nonnegative().optional(),
    /** Firstmate is open on it, controlling this Firstmate now. */
    controlling: boolean().optional(),
    /** Another user on this Mac, out of reach since this Mac restarted: nobody has logged in as it since. */
    restartedSince: boolean().optional(),
    /**
     * What its crew's work is doing around its update (docs/devices.md,
     * "Saving work before an update"): `saving` before anything there stops,
     * naming the tasks it waits for, while Update later can let the update
     * go; `resuming` after it, until each turn it stopped has started again.
     */
    updateWork: updateWorkSchema.optional(),
    /** Sent only by an older home (`updateLetGoSchema`); nothing reads it. */
    updateLetGo: updateLetGoSchema.optional(),
    /**
     * The home follows its update now (docs/devices.md, "Updating"): from its
     * crew's pause until the update ends, while it was heard from in the last
     * `UPDATE_RETURN_MS`. Every place that names it says updating rather than
     * out of reach. A view that does not list `computer-updating` is sent the
     * list without it.
     */
    updating: literal(true).optional(),
    /**
     * The update the home follows (`updating`) is a restart (docs/devices.md,
     * "Restarting"): every place that names it says restarting, except the
     * center crew animation, which says updating. A view that does not list
     * `computer-restarting` is sent the list without it, and reads this
     * computer updating.
     */
    restarting: literal(true).optional(),
    /**
     * The update order over its connection may meet a Linux system package
     * with no copy of its own to replace (docs/devices.md, "Updating";
     * `system-package-hello`). `true`: its work said so, so only the package
     * route over Remote Login updates it, on Ubuntu, with the password of its
     * account there. `"maybe"`: its Linux work is older than that hello and
     * could run either, so nothing updates it before a click. Said while its
     * work is connected over a joined connection. A view that does not list
     * `system-package-hello` is sent the list without it.
     */
    systemPackage: union([literal(true), literal("maybe")]).optional(),
    /** The joined Linux worker runs the AppImage kept for its home. */
    keepsOwnCopy: literal(true).optional(),
    /**
     * Its system package takes the package install order over its connection
     * (`package-install-order`; docs/devices.md, "Updating a package over the
     * connection"): Update asks its account's password in its row and installs
     * this Mac's version there, with no Remote Login. Said beside
     * `systemPackage: true`. A view that does not list the change is sent the
     * list without it.
     */
    packageOrder: literal(true).optional(),
    /**
     * The one line that updates its package by hand there, for this Mac's
     * version and its package kind, beside `systemPackage` where it does not
     * take the package install order and this Mac knows its published
     * package. A view that does not list `package-install-order` is sent the
     * list without it.
     */
    packageLine: string().min(1).max(2048).optional(),
    /**
     * `packageLine` is a guess: its hello is older than the package kind's
     * and names none, so the line updates Infinitary's Ubuntu package, which
     * it may not run. Sent beside `packageLine` alone.
     */
    packageLineUbuntu: literal(true).optional(),
    /**
     * Out of reach, and this Mac's address changed since it was last in
     * reach: it still looks for this Mac where it found it then, until it
     * hears where this Mac is now (docs/devices.md, "Finding the home again").
     */
    addressChanged: boolean().optional(),
    /**
     * Out of reach, never in reach since it joined from another Mac, and it
     * dials this Mac itself on the local network, where macOS there holds its
     * work's dial until someone at that Mac allows it; adding it by its
     * address reaches it over this Mac's own SSH instead (docs/devices.md,
     * "Held on the local network").
     */
    heldOnLocalNetwork: boolean().optional(),
    /**
     * Where it last reached this computer, from what pairing keeps: on this
     * network, or on the private network. Absent when it has not, or it
     * reached this computer itself.
     */
    reachedOn: _enum(["local", "private"]).optional(),
    /**
     * Caller Tailscale device name when this device reached the home over the
     * computer's built-in Tailscale device. Display-only; never decides admission.
     */
    tailscaleCaller: string().min(1).max(255).optional(),
    /**
     * A phone's own Tailscale, as it last said it while connected since this
     * computer started (`phone-tailscale`; docs/devices.md, "Who is on
     * Tailscale"); absent from a phone that has not said it, such as one on an
     * older app, and from every other device. A view that does not list
     * `phone-tailscale` is sent the list without it.
     */
    phoneTailscale: phoneTailscaleSchema.optional(),
    /** How many tasks run there now. */
    tasks: number().int().nonnegative().optional(),
    /** The projects whose Runs on names it. */
    runs: array(string()).optional(),
    /**
     * Where this Mac's own SSH connection to it stands, for a computer added
     * by its address (docs/devices.md, "Through the home's SSH"); absent for
     * every other device, and while this Mac keeps no such connection.
     */
    ssh: deviceSshSchema.optional(),
    /**
     * Where its removal stands: waiting until it is back, bringing its
     * unmerged work here, then taking it off the list so it removes what
     * Firstmate set up there.
     */
    removal: deviceRemovalStageSchema.optional(),
    /**
     * A computer that runs work, joined again under a new key (docs/devices.md,
     * "Joined again"): the ids of earlier entries that run work, are out of
     * reach, have its name and user, joined before it, and still hold tasks
     * or projects. A fact the home states; only the captain's click acts on it.
     */
    earlier: array(string().min(1).max(64)).max(16).optional(),
    /**
     * Out of reach with started tasks that can move: how many the home can
     * carry on to another computer (`inf:devices:carry-on`). An independent
     * review follows its builder, so it is not counted; Remove now stops it.
     * Absent from a home without that change.
     */
    carriesOn: number().int().positive().optional(),
    /**
     * Its tasks are being carried on to this computer, by id
     * (`RUNS_ON_THIS_MAC` for the home), until it is removed.
     */
    carrying: string().min(1).max(64).optional(),
    /**
     * A Mac whose window is connected while its work is not in reach: whether
     * its work is being set up, or why it is not running or has not reached
     * this computer (`work-setup`, docs/devices.md, "A Mac that has not
     * finished setting up"). Absent otherwise, and for a Mac whose window has
     * not said.
     */
    workSetup: deviceWorkSetupSchema.optional(),
    /**
     * Whether it stays awake while it works, from the last time the home told
     * it (`computer-awake.md`); absent before then, and on a computer without
     * the change.
     */
    awake: awakeLineSchema.optional(),
    /**
     * Whether its System resource scheduler is on, the switch its row shows
     * (`load-scheduler.md`); only on a computer that runs work, and absent from a
     * home without the change.
     */
    scheduler: boolean().optional()
  });
  strictObject({
    moving: number().int().nonnegative(),
    stayed: array(string().min(1).max(2e3)).max(500)
  });
  deviceViewSchema.pick({
    id: true,
    name: true,
    inReach: true
  });
  const deviceCommandForSchema = _enum(["another-mac", "another-user"]);
  strictObject({
    kind: deviceKindSchema,
    /** A phone link prefers detected private-network addresses, retaining local fallbacks. */
    phone: literal(true).optional(),
    /**
     * Where the link tells the device to dial; when absent, the private
     * address in use, or loopback for another user on this Mac or a Mac with none.
     */
    at: dialAddressSchema.optional(),
    /**
     * Wrap the link in the command for one: `another-mac` for kind `mac`,
     * `another-user` for kind `work`, which only a command adds.
     */
    command: deviceCommandForSchema.optional(),
    /**
     * What the add form allowed the computer this link adds, only for kind
     * `mac` and never for a phone (docs/devices.md, "Choosing what it can
     * do"); absent, both. The home keeps it with the link.
     */
    abilities: abilityGrantSchema.optional()
  });
  strictObject({
    /** The link's own handle, which Stop it names; not a secret, and not the link. */
    id: string().min(1).max(64),
    link: string().startsWith(PAIRING_LINK_PREFIX),
    kind: deviceKindSchema,
    expiresAt: number().int().nonnegative(),
    /**
     * The command that carries the link, when one was asked for: as secret as
     * the link. Its length is bounded by the longest word Linux lets a program
     * take (MAX_ARG_STRLEN, 128 KiB), so each word of a command within it can run.
     */
    command: strictObject({ for: deviceCommandForSchema, text: string().min(1).max(131072) }).optional()
  });
  strictObject({
    /** The address that answered last, dialed first. */
    at: dialAddressSchema,
    /**
     * The home's other addresses, tried after `at` (docs/devices.md, "Finding
     * the home again"): the link's other addresses, then each welcome's list,
     * as many as a link carries. Absent on one that reaches its home only
     * through the home's SSH. Never saved in the grant's own file, which an
     * older version must still read: `JoinedHome` keeps them beside it.
     */
    also: array(dialAddressSchema).max(PAIRING_LINK_ALSO_MAX).optional(),
    /** The home's pin. */
    homeKey: keyTextSchema,
    deviceId: string().min(1).max(64),
    kind: deviceKindSchema,
    /** The device's own private key, PKCS#8 PEM. */
    key: string().min(1).max(8192),
    /** The device's own self-signed certificate, PEM. */
    cert: string().min(1).max(8192),
    /** How it reaches its home; absent, at `at`. */
    via: homeViaSchema.optional(),
    /**
     * For a computer that runs work: whether it runs on its home's own Mac, as
     * the home found where it joined from (`onThisMac` on the home's list) and
     * says in each welcome (docs/helper.md, "In the background"). Absent until
     * the home has said it.
     */
    onHomeMac: boolean().optional()
  });
  function userDisplayName(user) {
    return `${user.charAt(0).toUpperCase()}${user.slice(1)}`;
  }
  function deviceLabel(device) {
    if (device.ownName !== void 0) return device.name;
    return device.onThisMac && device.user ? `Running as ${userDisplayName(device.user)}` : device.name;
  }
  function deviceLabelSaid(device) {
    if (device.ownName !== void 0 || !device.onThisMac || !device.user) return device.name;
    return { m: "placeRunningAs", a: { user: userDisplayName(device.user) } };
  }
  strictObject({
    name: string().min(1).max(256),
    chosen: deviceNameSchema.optional(),
    /** Whether this computer stays awake while its crew works (`computer-awake.md`). */
    awake: awakeLineSchema.optional(),
    /** Whether the first mate's computer's System resource scheduler is on (`load-scheduler.md`). */
    scheduler: boolean().optional(),
    /** The hours this computer takes work the app places on its own (`computer-work-hours.md`); absent is any time. */
    workHours: workHoursSchema.optional()
  });
  const directionChangeTextSchema = string().min(1).max(4e3);
  const crewCapShareSchema = union([literal(25), literal(50), literal(75)]);
  const crewCapSettingSchema = strictObject({
    on: boolean(),
    share: crewCapShareSchema
  });
  strictObject({
    deviceId: string().min(1).max(64).nullable(),
    on: boolean(),
    share: crewCapShareSchema
  });
  const loadDemandSchema = object({
    cpu: number().finite().positive(),
    memoryBytes: number().int().positive().max(Number.MAX_SAFE_INTEGER)
  });
  const loadPrioritySchema = number().int().min(0).max(3);
  const loadRunSchema = object({
    id: string().uuid(),
    taskId: string().min(1),
    demand: loadDemandSchema,
    state: _enum(["waiting", "running"]),
    ahead: number().int().nonnegative(),
    /** Its task's priority when it is not normal (2); absent from an older computer. */
    priority: loadPrioritySchema.optional(),
    reason: _enum(["line", "capacity", "pressure", "unavailable"]).optional(),
    /** First in line and waiting for room: what the line had to give when it last compared. */
    free: object({
      cpu: number().finite().nonnegative(),
      memoryBytes: number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
    }).optional(),
    /**
     * A waiting run its line holds because the disk holding its task's work reads
     * under the disk floor: that disk's free bytes. It starts once the disk reads
     * above the floor. Absent otherwise, and from an older computer (`load-disk-hold.md`).
     */
    diskFreeBytes: number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    /**
     * Milliseconds since the run joined the line, read on the computer that owns
     * the line from its own saved join time, so no two computers' clocks are compared.
     */
    ageMs: number().int().nonnegative().optional(),
    /** Time since admission, absent when a running hold has no recorded admission time. */
    runningMs: number().int().nonnegative().optional(),
    /**
     * A running run's quiet stretch: milliseconds over which its processes used
     * almost no processor (`QUIET_CPU`), read on the computer that owns the line;
     * absent until its processes have been seen working, when their processor time
     * could not be read, and from an older computer.
     */
    quietMs: number().int().nonnegative().optional(),
    /**
     * A running run whose program has ended while processes it left live on in its
     * group, keeping it in the line: how many the newest process table listed. Its
     * reservation is then only what they use, and its task's cancel stops them.
     * Absent while its program runs, and from an older computer (`load-processes-left.md`).
     */
    processesLeft: number().int().positive().optional()
  });
  const crewBytesSchema = number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
  const crewMemoryEventSchema = object({
    /** Unique to this event on the computer that saw it, across its restarts. */
    id: string().min(1).max(64),
    taskId: string().min(1),
    kind: _enum(["held", "stopped"]),
    /**
     * A held event where Windows refused a program's allocation past the
     * ceiling instead of slowing it. Absent elsewhere and from an older computer.
     */
    refused: literal(true).optional(),
    /** The command or program the app started for the task, capped; absent when none could be named. */
    program: string().max(200).optional(),
    /** The stopped program's last measured memory, or the held task's programs' memory together. */
    memoryBytes: crewBytesSchema,
    ceilingBytes: crewBytesSchema,
    /** Milliseconds since that computer saw it, on its own clock. */
    agoMs: crewBytesSchema
  });
  const captureStopSchema = object({
    /** Unique to this stop on the computer that made it, across its restarts. */
    id: string().min(1).max(64),
    /** Absent when that computer could not tell whose program it was. */
    taskId: string().min(1).optional(),
    /** A name in `CAPTURE_DEVICES`; any word is read, since a newer computer may know another device. */
    device: string().min(1).max(40),
    /** The program's file name, without its folder. */
    program: string().max(200),
    /** Milliseconds since that computer stopped it, on its own clock. */
    agoMs: crewBytesSchema
  });
  const LOAD_STOP_CAUSES = ["disk-full", "not-writable", "unreadable", "other"];
  const outputStopSchema = object({
    /** Unique to this stop on the computer that made it, across its restarts. */
    id: string().min(1).max(64),
    taskId: string().min(1),
    /** The output file, by its path inside the task's temporary folder. */
    output: string().min(1).max(400),
    /** The names of the programs that held it, without arguments. */
    programs: array(string().max(64)).max(5),
    /** The file's size once they ended, and the limit it reached. */
    bytes: crewBytesSchema,
    limitBytes: crewBytesSchema,
    /** How many of them would not end; absent when all did. */
    left: number().int().positive().optional(),
    /** Milliseconds since that computer stopped it, on its own clock. */
    agoMs: crewBytesSchema
  });
  const loadSnapshotSchema = object({
    runs: array(loadRunSchema),
    /**
     * Where the computer holds task programs under the crew's memory ceiling:
     * the ceiling and what its kernel did there in the last ten minutes. Absent
     * elsewhere and from an older computer.
     */
    crew: object({ ceilingBytes: crewBytesSchema, events: array(crewMemoryEventSchema).max(200) }).optional(),
    /** The programs this Mac's app stopped for opening a device in the last ten minutes; absent when none, and from an older computer. */
    captureStops: array(captureStopSchema).max(50).optional(),
    /**
     * The computer's System resource scheduler is off, so its line admits every
     * run at its claim (`load-scheduler.md`). Absent while it is on, and from an
     * older computer, whose line is always on.
     */
    scheduler: literal("off").optional(),
    /**
     * The line refuses every claim because its saved holds could not be kept,
     * and since when on that computer's wall clock (`load-line-stopped.md`). Absent
     * while it keeps them, and from an older computer, whose stopped line answers nothing.
     */
    stopped: object({ cause: _enum(LOAD_STOP_CAUSES), since: number().int().nonnegative() }).optional(),
    /**
     * The background commands the app stopped there in the last ten minutes for
     * their output's size. Absent with none and from an older computer.
     */
    outputStops: array(outputStopSchema).max(50).optional()
  });
  const computerLoadReadingSchema = loadSnapshotSchema.extend({
    status: _enum(["fresh", "unknown"])
  });
  const LOAD_ENDINGS = ["released", "cancelled", "left", "lapsed", "refused"];
  const wholeSchema = number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
  const loadEndedRunSchema = object({
    id: string().uuid(),
    taskId: string().min(1),
    how: _enum(LOAD_ENDINGS),
    demand: loadDemandSchema,
    /** The highest summed resident memory its readings measured while it ran; absent when none did. */
    peakBytes: wholeSchema.optional(),
    /** How many readings measured it running; 0 when none did. */
    readings: number().int().nonnegative(),
    /**
     * The app on that computer restarted while it ran, so its peak and readings
     * count only the readings since the restart (`load-ended-restart.md`).
     * Absent for a run read from its start, and from an older computer.
     */
    countedSinceRestart: literal(true).optional(),
    /** Milliseconds since it left the line. */
    endedAgoMs: wholeSchema,
    /** From joining the line to its admission or, when its wrapper was never told to start it, to its end; absent when its join time was never saved. */
    waitedMs: wholeSchema.optional(),
    /** From its admission to its end; absent when its wrapper was never told to start it or its admission time was never saved. */
    ranMs: wholeSchema.optional(),
    /**
     * It left waiting because its task moves, and keeps its place until the move
     * ends (`load-moved-places.md`): how much of its passing window it had used
     * when it left, absent when it was never first in line. Absent for every
     * other run, and from an older computer.
     */
    place: object({ windowUsedMs: wholeSchema.optional() }).optional()
  });
  const loadPlaceSchema = object({
    /** The run that left, by the id its first line gave it. */
    id: string().uuid(),
    taskId: string().min(1),
    demand: loadDemandSchema,
    /** From its first join to now: a claim taking the place keeps this wait. */
    waitedMs: wholeSchema,
    /** How much of its passing window it had used, absent when it was never first in line. */
    windowUsedMs: wholeSchema.optional(),
    /**
     * The task's stay on the computer the place goes to (`stay-numbers.md`),
     * sent only to a computer that lists the change: a line holding a later
     * stay of the task drops the place as an ended stay's.
     */
    stay: staySchema.optional()
  });
  const LOAD_ORDER = "inf:computer:load";
  loadSnapshotSchema.extend({
    /**
     * Runs that left this computer's line and that no order has named kept
     * yet; an older home reads past them, and an older computer sends none.
     */
    ended: array(loadEndedRunSchema).optional(),
    /** Processors its crew's programs use, from a computer that can hold a followed share. */
    crewUsed: number().finite().nonnegative().optional(),
    /**
     * The ids of the order's `places` this line holds or already gave to a
     * claim, so the home stops sending them; absent to an order without `places`.
     */
    placed: array(string().uuid()).optional(),
    /**
     * The line holds a run or a place an app restart ended, which the home's
     * update rule reads in a computer's first answer (`load-scheduler.md`);
     * absent otherwise, and from an older computer, whose runs alone then decide.
     */
    holds: literal(true).optional()
  });
  ({
    [LOAD_ORDER]: {
      request: tuple([
        object({
          overrides: array(string().min(1)),
          moving: array(string().min(1)).optional(),
          priorities: record(string().min(1), loadPrioritySchema).optional(),
          /**
           * The ended runs the home kept from that computer's earlier answers
           * (`load-ended-runs.md`), which it then stops answering.
           */
          endedKept: array(string().uuid()).optional(),
          cap: crewCapSettingSchema.optional(),
          /** Percent of all processors while the home's person uses the PC; null while they do not. */
          follow: object({ share: number().positive().max(100).nullable() }).optional(),
          /**
           * The places of runs that left a line for their task's move, whose move
           * ended with the task on this computer (`load-moved-places.md`); sent,
           * empty or not, only to a computer that lists the change.
           */
          places: array(loadPlaceSchema).optional(),
          /**
           * Whether that computer's System resource scheduler is on
           * (`load-scheduler.md`); absent keeps its line on, as an older home sends.
           */
          scheduler: boolean().optional()
        })
      ])
    }
  });
  const bytes$1 = number().int().nonnegative();
  const growth = number().int().positive();
  const taskId = string().min(1).max(128);
  const program = string().min(1).max(256);
  const root = _enum(["working-copy", "temp", "evidence", "task"]);
  const diskGrowthSchema = discriminatedUnion("kind", [
    object({
      kind: literal("task-file"),
      taskId,
      root,
      program,
      sizeBytes: bytes$1,
      path: string().min(1).max(4096).refine((path) => !/^[\\/]|^[A-Za-z]:|\0/.test(path) && !path.split(/[\\/]/).includes("..")),
      growthBytesPerMinute: growth,
      readsItToo: boolean()
    }),
    object({ kind: literal("other-program"), program, growthBytesPerMinute: growth }),
    object({
      kind: literal("task-folder"),
      basis: _enum(["allocated", "logical"]),
      taskId,
      root,
      sizeBytes: bytes$1,
      growthBytesPerMinute: growth
    })
  ]);
  const diskPauseSchema = object({
    id: uuid(),
    taskId,
    program,
    at: number().int().nonnegative(),
    file: diskGrowthSchema.options[0].pick({ path: true, root: true }).optional()
  });
  const location = discriminatedUnion("kind", [
    object({ kind: _enum(["app-data", "helper-data", "work-area", "task-area"]) }),
    object({ kind: literal("task-root"), taskId, root })
  ]);
  const diskReceiptSchema = object({
    epoch: uuid(),
    through: number().int().positive(),
    volumes: array(number().int().positive()),
    pauses: array(uuid()).max(32).optional()
  });
  const diskNameSchema = string().min(1).max(255).regex(/^(?![A-Za-z]:|\.{1,2}$)[^\\/\0]+$/);
  const volume = object({
    id: number().int().positive(),
    location: location.optional(),
    /** Only for a current startup or working-copy volume, never retained warning evidence. */
    panelDisk: discriminatedUnion("kind", [
      object({ kind: literal("startup") }),
      object({ kind: literal("named"), name: diskNameSchema })
    ]).optional(),
    volumeIdentity: string().regex(/^[a-f0-9]{64}$/).optional(),
    freeBytes: bytes$1,
    totalBytes: bytes$1.positive(),
    state: _enum(["unknown", "normal", "low", "filling"]),
    qualifying: object({ state: _enum(["low", "filling"]), freeBytes: bytes$1 }).optional(),
    diagnosing: boolean(),
    growth: array(diskGrowthSchema).max(8)
  }).refine((reading) => reading.freeBytes <= reading.totalBytes);
  const diskResourcesSchema = object({
    /** The platform could not read one or more of the known work locations. */
    incomplete: boolean(),
    volumes: array(volume),
    paused: array(diskPauseSchema).max(32).optional()
  });
  const diskObservationSchema = object({
    epoch: uuid(),
    sequence: number().int().positive(),
    disk: diskResourcesSchema
  });
  const KEPT_FILES_LENGTHS = ["week", "30-days", "90-days", "year", "forever"];
  const keptFilesLengthSchema = _enum(KEPT_FILES_LENGTHS);
  strictObject({
    length: keptFilesLengthSchema,
    bytes: number().int().nonnegative(),
    tasks: number().int().nonnegative(),
    goes: strictObject({
      week: number().int().nonnegative(),
      "30-days": number().int().nonnegative(),
      "90-days": number().int().nonnegative(),
      year: number().int().nonnegative(),
      forever: number().int().nonnegative()
    })
  });
  object({
    key: string().min(1).max(200),
    title: string().max(1e3),
    closedAt: number(),
    until: number().nullable(),
    at: number(),
    keptBy: number().optional(),
    outside: array(string().min(1).max(1024)).max(1e4).optional()
  });
  const keptFilesThereSchema = object({
    task: string().min(1).max(128),
    key: string().min(1).max(200),
    closedAt: number(),
    bytes: number().nonnegative()
  });
  const KEPT_FILES_ORDER = "inf:computer:kept-files";
  ({
    [KEPT_FILES_ORDER]: {
      request: tuple([
        object({
          closedBy: number().nullable(),
          keptBy: number().optional()
        })
      ]),
      response: object({
        tasks: array(keptFilesThereSchema),
        removed: array(keptFilesThereSchema)
      })
    }
  });
  array(
    strictObject({
      computer: string().min(1).max(256),
      here: boolean(),
      bytes: number().int().nonnegative(),
      tasks: number().int().nonnegative()
    })
  );
  const stopLabelSchema = string().trim().min(1).max(120);
  const stopCommandSchema = string().trim().min(1).max(4e3);
  const taskStopSchema = object({
    id: string().regex(/^s[1-9][0-9]*$/),
    label: stopLabelSchema,
    command: stopCommandSchema,
    /** The folder the crewmate's shell was in when it registered the stop. */
    cwd: string().max(4096).optional(),
    /** When it was registered, in ms since the epoch. */
    at: number().int().nonnegative()
  });
  const taskKeepSchema = object({
    id: string().regex(/^s[1-9][0-9]*$/),
    label: stopLabelSchema,
    check: stopCommandSchema,
    remove: stopCommandSchema,
    folder: string().min(1).max(4096),
    /** The system account the job runs as: the one the crewmate's shell runs as there. */
    account: string().max(256),
    cwd: string().max(4096).optional(),
    at: number().int().nonnegative()
  });
  object({
    next: number().int().positive(),
    stops: array(taskStopSchema),
    keeps: array(taskKeepSchema).optional()
  });
  const stopOutcomeSchema = object({
    label: stopLabelSchema,
    outcome: _enum(["ran", "failed", "timed-out"]),
    exitCode: number().int().optional()
  });
  const programOutcomeSchema = object({
    pid: number().int().positive(),
    /** The program's own short name, as the system lists it. */
    name: string().max(64),
    outcome: _enum(["ended", "killed", "gone", "survived"]),
    /**
     * Its birth as the system listed it at the close, so a later end can tell
     * it from a new program given the same number.
     */
    started: string().max(64).optional()
  });
  const leftoversReportSchema = object({
    stops: array(stopOutcomeSchema),
    programs: array(programOutcomeSchema),
    handedTo: string().min(1).max(64).optional(),
    handed: number().int().nonnegative().optional(),
    holders: _enum(["checked", "unsupported", "unreadable"]),
    /**
     * The close kept what it could not finish in the task's folder there
     * (`leftBehindSchema`), so the computer's list says when it is cleared.
     */
    keptInFile: literal(true).optional(),
    /**
     * The keeps a close left running, which the home records (`KeptJobs`):
     * a merged or answered close's, or a still-open task's, as after a move
     * off that computer.
     */
    kept: array(taskKeepSchema.omit({ cwd: true, at: true })).optional(),
    /** How each keep's remove went at a discard, cancel or failure close, after the stops. */
    removed: array(stopOutcomeSchema).optional(),
    /** How many keeps went to `handedTo` with the stops. */
    handedKeeps: number().int().nonnegative().optional()
  });
  ({
    request: {
      carriedTo: object({ task: string().regex(/^[A-Za-z0-9_-]{1,64}$/), key: string().min(1).max(64) }).optional(),
      /** When the task started, in ms since the epoch: a program running before it is not its leftover. */
      startedAt: number().int().nonnegative().optional(),
      /**
       * What the close does with the task's keeps (`kept-jobs.md`): a merged or
       * answered close, or one of a task still open, as after a move off that
       * computer, keeps them running; any other runs their removes.
       * Absent, as from a home without the change, they are removed.
       */
      keeps: _enum(["keep", "remove"]).optional()
    },
    response: object({ ok: literal(true), leftovers: leftoversReportSchema.optional() })
  });
  object({
    stops: array(
      taskStopSchema.extend({
        outcome: _enum(["failed", "timed-out"]),
        exitCode: number().int().optional()
      })
    ),
    programs: array(
      object({
        pid: number().int().positive(),
        name: string().max(64),
        started: string().min(1).max(64)
      })
    )
  });
  const taskIdSchema = string().regex(/^[A-Za-z0-9_-]{1,64}$/);
  object({
    stops: array(
      object({
        task: taskIdSchema,
        id: string().regex(/^s[1-9][0-9]*$/),
        label: stopLabelSchema,
        outcome: _enum(["failed", "timed-out"]),
        exitCode: number().int().optional(),
        /** Only in the stops command's own answer to a look on that computer, never in the order. */
        command: stopCommandSchema.optional(),
        cwd: string().max(4096).optional()
      })
    ),
    programs: array(
      object({
        task: taskIdSchema,
        pid: number().int().positive(),
        name: string().max(64),
        started: string().min(1).max(64)
      })
    ),
    runs: array(
      object({
        task: taskIdSchema,
        id: string().uuid(),
        state: _enum(["waiting", "running"]),
        demand: loadDemandSchema
      })
    ),
    kept: array(taskIdSchema)
  });
  const LEFT_BEHIND_ORDER = "inf:computer:left-behind";
  ({
    [LEFT_BEHIND_ORDER]: {
      request: tuple([])
    }
  });
  const keptCheckOutcomeSchema = _enum([
    "running",
    "not-running",
    "timed-out",
    "unreachable"
  ]);
  const keptRemoveFailureSchema = _enum(["failed", "timed-out", "unreachable"]);
  const keptCheckSchema = object({
    at: number().int().nonnegative(),
    outcome: keptCheckOutcomeSchema
  });
  const keptRemoveFailedSchema = object({
    at: number().int().nonnegative(),
    outcome: keptRemoveFailureSchema,
    exitCode: number().int().optional()
  });
  const keptJobViewSchema = object({
    /** Its kept folder's own name (`<task>-<keep id>`), with `@` and the computer's id for a job on a computer that runs work. */
    id: string().min(1).max(256),
    label: stopLabelSchema,
    /** The computer that runs work it runs on, by device id; null for the home itself. */
    computer: string().min(1).max(128).nullable(),
    /** That computer's name, as Settings → Computers names it. */
    computerName: string().max(256),
    account: string().max(256),
    task: string().min(1).max(64),
    key: string().max(64),
    /** When its task's close kept it, in ms since the epoch. */
    at: number().int().nonnegative(),
    checked: keptCheckSchema.optional(),
    removeFailed: keptRemoveFailedSchema.optional()
  });
  object({
    jobs: array(keptJobViewSchema)
  });
  object({
    id: string(),
    removed: boolean(),
    job: keptJobViewSchema.optional()
  });
  const KEPT_JOB_ORDER = "inf:computer:kept-job";
  ({
    [KEPT_JOB_ORDER]: {
      request: tuple([
        object({
          action: _enum(["check", "remove"]),
          label: stopLabelSchema,
          command: stopCommandSchema,
          folder: string().min(1).max(4096)
        })
      ]),
      response: object({
        outcome: _enum(["ran", "failed", "timed-out"]),
        exitCode: number().int().optional()
      })
    }
  });
  const RESOURCE_SAMPLE_MS = 250;
  const RESOURCE_MAX_SAMPLE_MS = 5e3;
  const RESOURCE_MAX_AGE_MS = 1e4;
  const DISK_ORDER = "inf:computer:disk";
  const RESOURCE_ORDER = "inf:computer:resources";
  const bytes = number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
  const macMemoryPressureSchema = _enum(["normal", "warning", "critical"]);
  const resourceMemorySchema = object({
    totalBytes: bytes.positive(),
    /** Swap occupancy, not part of installed memory or the placement allowance. */
    swapUsedBytes: bytes.optional(),
    freeBytes: bytes,
    /** Linux MemAvailable. A reading with this is Linux to the one memory figure. */
    availableBytes: bytes.optional(),
    /** macOS facts. A reading with either of these is a Mac to the one memory figure. */
    purgeableBytes: bytes.optional(),
    fileBackedBytes: bytes.optional(),
    /** macOS inactive and speculative pages. Absent on Linux, an older computer, or a failed read. */
    inactiveBytes: bytes.optional(),
    speculativeBytes: bytes.optional(),
    /** Absent when macOS did not report a pressure level with this sample. */
    memoryPressure: macMemoryPressureSchema.optional(),
    /**
     * The one WSL 2 machine on a Windows reading. Absent when the table lists
     * none or more than one, and its Linux figures are absent until this sample
     * read them. An older home drops the field.
     */
    wslMachine: object({
      /** Working set of the one `vmmemWSL` program, read in this sample. */
      residentBytes: bytes,
      /** Linux MemTotal. Present only together with `availableBytes`, and only from this sample. */
      totalBytes: bytes.positive().optional(),
      /** Linux MemAvailable. Present only together with `totalBytes`, and only from this sample. */
      availableBytes: bytes.optional()
    }).optional()
  });
  const pidSchema = number().int().min(2).max(2 ** 31 - 1);
  const fseventsdAutomaticSchema = object({
    on: boolean(),
    last: object({
      at: number().int().positive().max(864e13),
      result: _enum(["restarted", "failed"]),
      pid: pidSchema,
      footprintBytes: bytes
    }).optional()
  });
  const fseventsdReadingSchema = object({
    pid: pidSchema,
    started: number().int().positive().max(864e13),
    footprintBytes: bytes,
    compressedBytes: bytes,
    cpuPercent: number().nonnegative(),
    automatic: fseventsdAutomaticSchema.optional()
  });
  const FSEVENTSD_RESTART_ORDER = "inf:computer:fseventsd-restart";
  union([
    object({ status: literal("requested"), footprintBytes: bytes }),
    _enum(["changed", "cancelled", "failed", "unknown"])
  ]);
  const FSEVENTSD_AUTO_OFF_ORDER = "inf:computer:fseventsd-auto-off";
  _enum(["off", "cancelled", "failed"]);
  const processShareSchema = object({
    processCount: number().int().nonnegative(),
    residentBytes: bytes,
    /** Processor equivalents from cumulative process-time deltas; omitted for new/unreadable processes. */
    cpuCores: number().nonnegative().optional()
  });
  const machineShareSchema = object({
    /** Its runtime, such as `ios-simulator`, `android-avd` or `lima`; `machine` when no runtime's folder names it. */
    kind: string().min(1).max(64),
    /** Its name in its runtime's folder, such as a simulator's device identifier or an emulator's AVD name. */
    name: string().min(1).max(256).optional(),
    taskIds: array(string().min(1)).min(1).max(64),
    processCount: number().int().nonnegative(),
    residentBytes: bytes
  });
  const processResourcesSchema = discriminatedUnion("status", [
    object({
      status: literal("sampled"),
      processCount: number().int().nonnegative(),
      tasks: array(processShareSchema.extend({ taskId: string().min(1) })),
      other: processShareSchema,
      /** Absent from a computer that predates `memory-warning-machines`, or with no tied machine. */
      machines: array(machineShareSchema).max(256).optional()
    }),
    object({ status: literal("unknown") })
  ]);
  const stamp = {
    /** One sampler lifetime; no host clock or permanent hardware identifier crosses. */
    epoch: string().uuid(),
    sequence: number().int().positive().max(Number.MAX_SAFE_INTEGER)
  };
  const sampledResourceObservationSchema = object({
    ...stamp,
    status: literal("sampled"),
    sampleMs: number().min(RESOURCE_SAMPLE_MS).max(RESOURCE_MAX_SAMPLE_MS),
    cpu: object({
      logicalCpus: number().int().positive().max(65536),
      /** Mean idle share over a CPU-time delta, not a load average. */
      idleFraction: number().min(0).max(1)
    }),
    memory: resourceMemorySchema,
    /** Absent on older computers. Task process identifiers do not cross the connection. */
    processes: processResourcesSchema.optional(),
    disk: diskResourcesSchema.optional(),
    /** macOS system daemon only; absent elsewhere or when its reading is unavailable. */
    fseventsd: fseventsdReadingSchema.optional(),
    /**
     * Whether someone is using this computer now: its screen lit and unlocked,
     * no screen saver, and touched within the last five minutes. Only a Mac or
     * a Windows PC says it; absent on Linux, an isolated run and an older
     * computer, where nobody can tell (`computer-directions-hours.md`).
     */
    someoneUsing: boolean().optional()
  });
  discriminatedUnion("status", [
    sampledResourceObservationSchema,
    object({
      ...stamp,
      status: literal("unknown"),
      reason: _enum(["unavailable", "interrupted"])
    })
  ]);
  const computerResourceReadingSchema = discriminatedUnion("status", [
    object({
      status: literal("fresh"),
      observation: sampledResourceObservationSchema,
      ageMs: number().nonnegative().max(RESOURCE_MAX_AGE_MS),
      /**
       * Installed memory the home counts as used, once, by Automatic's rule.
       * Absent when the reading has no figure. At most `totalBytes`
       * (`validMemoryUsedBytes`).
       */
      memoryUsedBytes: bytes.optional(),
      disks: array(
        object({
          startup: literal(true).optional(),
          name: diskNameSchema,
          freeBytes: bytes,
          totalBytes: bytes.positive()
        })
      ).optional()
    }),
    object({
      status: literal("unknown"),
      reason: _enum([
        "missing",
        "stale",
        "out-of-reach",
        "unsupported",
        "unavailable",
        "invalid",
        "timeout"
      ])
    })
  ]);
  object({
    computers: array(
      object({
        computerId: string().min(1).max(128).nullable(),
        label: string().min(1).max(256),
        reading: computerResourceReadingSchema,
        load: computerLoadReadingSchema.optional()
      })
    )
  });
  ({
    [DISK_ORDER]: {
      request: union([tuple([]), tuple([diskReceiptSchema])]),
      response: diskObservationSchema.nullable()
    },
    [FSEVENTSD_RESTART_ORDER]: {
      // The second item turns the automatic restart on in the same administrator prompt.
      request: union([
        tuple([fseventsdReadingSchema.pick({ pid: true, started: true })]),
        tuple([
          fseventsdReadingSchema.pick({ pid: true, started: true }),
          object({ automatic: literal(true) })
        ])
      ])
    },
    [FSEVENTSD_AUTO_OFF_ORDER]: {
      request: tuple([])
    },
    [RESOURCE_ORDER]: {
      // The second item skips the file change service reading (`resource-read-without-fseventsd.md`).
      request: union([
        tuple([]),
        tuple([diskReceiptSchema]),
        tuple([diskReceiptSchema.nullable(), object({ fseventsd: literal(false) })])
      ])
    }
  });
  const USE_ON_MAX = 200;
  const useOnSchema = array(string().min(1).max(128)).min(1).max(USE_ON_MAX);
  const savedUseOnSchema = array(string().min(1).max(128));
  function usedOn(useOn, projectId) {
    if (useOn === void 0) return true;
    return projectId !== null && useOn.includes(projectId);
  }
  const CUT_OFF_CLASSES = ["signed_out", "no_headroom", "refused"];
  const CLAUDE_ACCESS_SOURCES = ["organization", "claude-settings"];
  const CLAUDE_ACCESS_LABEL = {
    organization: "set up by your organization",
    "claude-settings": "from your Claude Code settings"
  };
  const CLAUDE_GATEWAY_LABEL = {
    organization: "sent through your organization's address",
    "claude-settings": "sent through the address in your Claude Code settings"
  };
  const CLAUDE_ACCESS_REASON = "claude_access";
  const CLAUDE_ACCESS_REFUSED_TEXT = {
    organization: "Work is paused because your organization's Claude sign-in was refused. Renew it the way your organization asks, then press Try again.",
    "claude-settings": "Work is paused because the Claude sign-in in your Claude Code settings was refused. Renew it, then press Try again."
  };
  const CLAUDE_ACCESS_TRY_AGAIN_LABEL = "Try again";
  const ACCOUNT_LABEL_MAX = 64;
  const credentialKindSchema = _enum(["subscription_oauth", "api_key"]);
  const accountViewSchema = object({
    id: string(),
    providerId: string(),
    kind: credentialKindSchema,
    /** User-facing name: Claude follows its current identity; other providers can be renamed. */
    label: string(),
    /** Disabled accounts keep their credentials but leave the selection pool. */
    enabled: boolean(),
    /** Whether the store currently holds a usable credential. */
    connected: boolean(),
    /**
     * Local proof this account needs a sign-in (a lapsed refresh token).
     * Distinct from a missing first-run login and from a retryable miss.
     */
    needsReauth: boolean().optional(),
    /** The provider-level account pin (the one that always wins selection). */
    pinned: boolean(),
    /**
     * Keep going on credits (docs/quota.md): once its allowance is spent, the
     * account keeps serving on the credits set up with its provider. Absent is off.
     */
    keepGoingOnCredits: boolean().optional(),
    /**
     * The allowance reader the person saved for this account (docs/quota.md,
     * "An allowance reader"), so Settings can show and edit it. Absent is
     * none, and on an older side.
     */
    allowanceReader: string().optional(),
    /**
     * The spending budget the person set for an account billed by use
     * (docs/quota.md, "A spending budget"). Absent is none, and on an older side.
     */
    budget: accountBudgetSchema.optional(),
    /**
     * Use saved resets on their own (docs/quota.md "Saved resets on their
     * own"): with work waiting on its spent Codex allowance, Infinitary may
     * use one of its saved resets without a click. Absent is off.
     */
    useSavedResets: boolean().optional(),
    /**
     * Use on (`src/shared/accountUseOn.ts`): the projects this account may
     * serve, by id. Absent is All projects.
     */
    useOn: savedUseOnSchema.optional(),
    createdAt: number(),
    lastConnectedAt: number().optional(),
    /**
     * Who the provider says signed in - an email or org - where the provider
     * reports one at all: Claude's email, or the GitHub username a Copilot
     * account signed in as. Never a credential, and never the internal
     * account id.
     */
    identity: string().optional(),
    /** The plan the provider reports ("Max", "Pro"), when it reports one. */
    plan: string().optional(),
    /**
     * The organization a Claude subscription's own client last said its login
     * signs in under, which the card asking it to sign in once more names
     * (docs/claude-client.md). Absent while it has not said, and for other accounts.
     */
    organization: string().optional(),
    /**
     * Which login a Claude subscription on this computer uses: its own Claude
     * Code folder, signed in for Infinitary only, or the Terminal's login an
     * account connected before each kept its own folder still uses
     * (docs/claude-client.md). Absent for other accounts.
     */
    claudeLogin: _enum(["own-folder", "terminal"]).optional(),
    /**
     * Which login an Antigravity account on this computer uses: its own folder
     * in the vault, signed in for Infinitary only, or the Terminal's Keychain
     * sign-in an account connected before each kept its own folder still uses
     * (docs/antigravity-client.md). Absent for other accounts.
     */
    antigravityLogin: _enum(["own-folder", "terminal"]).optional(),
    /**
     * Retired (`account-use-on`): a Claude subscription's plan kind, which a
     * side built before Use on may still send. Nothing reads it, and nothing
     * sends it any more.
     */
    planSide: _enum(["work", "personal"]).optional(),
    /**
     * Where a Claude account's access comes from when it is not a
     * subscription sign-in: a token command set up for Claude Code by an
     * organization, or in the person's own Claude Code settings
     * (`src/shared/claudeAccess.ts`). Absent for a subscription.
     */
    access: _enum(CLAUDE_ACCESS_SOURCES).optional(),
    /**
     * Who set the address a Claude subscription's requests go to, when Claude
     * Code's settings name an address and no token command. Absent otherwise.
     */
    gateway: _enum(CLAUDE_ACCESS_SOURCES).optional(),
    /**
     * The host an Amazon Bedrock account's requests are sent through, when its
     * sign-in saved an organization address. Absent when they go to AWS.
     */
    sentThrough: string().optional(),
    /**
     * Why this account cannot serve right now although its credential is
     * fine, in the backend's own sentence: a Claude account whose machine has
     * no Claude Code, or one too old (`src/shared/claudeClient.ts`). Rendered
     * verbatim; absent when the account can serve.
     */
    detail: string().optional(),
    /**
     * A typed cut-off standing on this account (docs/quota.md, "Typed
     * cut-offs"): its class, when it was seen, and a spent allowance's reset
     * (epoch ms). A computer that runs work tells its home this with its
     * sign-ins, so a task there waits as one on the home's own accounts does
     * (docs/helper.md, "Its own sign-ins"). Absent when none stands.
     * `credits` marks a refusal for want of usage credits (`CutOff.credits`).
     */
    cutOff: object({
      class: _enum(CUT_OFF_CLASSES),
      since: number(),
      resetsAt: number().optional(),
      credits: literal(true).optional()
    }).optional(),
    /**
     * The models of this account held on a spent usage-credits allowance
     * while it serves its others (docs/quota.md, "A hold on one model"):
     * each model id, when the hold began and when it resets (epoch ms). A
     * computer that runs work tells its home this with its sign-ins, so a
     * task there on that model waits as one on the home's own accounts does.
     * Absent when none stands. `limit` names the model group whose own spent
     * limit holds the model, as the provider names it, when that and not
     * usage credits is what is spent (`model-hold-limits.md`).
     */
    modelHolds: array(
      object({
        model: string(),
        since: number(),
        resetsAt: number(),
        limit: string().optional()
      })
    ).optional()
  });
  function asksOwnFolderSignIn(account) {
    return asksOwnFolderSignInOn({
      enabled: account.enabled,
      onTerminalLogin: account.claudeLogin === "terminal" || account.antigravityLogin === "terminal",
      onAccess: account.access !== void 0
    });
  }
  function asksOwnFolderSignInOn(facts) {
    return facts.enabled && facts.onTerminalLogin && !facts.onAccess;
  }
  function standingCutOff(account, now) {
    const cutOff = account.cutOff;
    if (!cutOff) return void 0;
    if (cutOff.class === "no_headroom" && (cutOff.resetsAt ?? 0) <= now) return void 0;
    return cutOff;
  }
  const machineLoginOutcomeSchema = _enum(["signed-out", "kept", "not-signed-out"]);
  const setupClient = _enum(["claude", "codex"]);
  array(setupClient).max(2);
  const customFileWarningSchema = _enum([
    /** `apiKey`: the key is typed on each computer instead. */
    "key",
    "oauth",
    "auth-header",
    /** A header value naming an environment variable (`$`) or a command (`!`). */
    "header-reference",
    "model-overrides",
    "sampling",
    /** A model's own `baseUrl` or `api` that differs from its connection's. */
    "model-address",
    "model-headers",
    /** Another Pi setting Infinitary does not read, such as `promptCache`. */
    "unused",
    /** Kept history and the summary's room do not fit the model's window. */
    "compaction"
  ]);
  const customFileRefusalSchema = _enum([
    /** Its name is a provider Pi has built in, which it would repoint. */
    "built-in",
    "address",
    /** No `api`, or one Infinitary does not speak. */
    "protocol",
    /** A setting has the wrong shape, such as a model without an id or one listed twice. */
    "invalid"
  ]);
  const customFileDefinitionSchema = object({
    label: string().min(1).max(64),
    baseUrl: string().max(4096),
    protocol: customProtocolSchema,
    headers: array(
      object({ name: string().max(128), secret: boolean(), value: string().optional() })
    ),
    compaction: customCompactionSchema.optional(),
    models: array(customModelInputSchema)
  });
  const customFileConnectionSchema = object({
    /** The provider's key in the file: the connection's identity there. */
    name: string(),
    refused: customFileRefusalSchema.optional(),
    warnings: array(
      object({
        kind: customFileWarningSchema,
        model: string().optional(),
        /** The file's own key, such as `apiKey` or `promptCache`. */
        key: string().max(128).optional()
      })
    ),
    definition: customFileDefinitionSchema.optional()
  });
  object({
    path: string().nullable(),
    failure: _enum(["missing", "unreadable", "invalid"]).optional(),
    connections: array(customFileConnectionSchema)
  });
  const customHomeConnectionSchema = customFileDefinitionSchema.extend({
    models: array(customModelInputSchema.extend({ homeCheck: customHomeCheckSchema.optional() }))
  });
  const customHomeDefinitionSchema = object({
    name: string().min(1).max(256),
    definition: customHomeConnectionSchema
  });
  const forgeSignInStateSchema = _enum(["ok", "needs_reauth", "unavailable", "unknown"]);
  const forgeServerViewSchema = object({
    kind: string().min(1).max(32),
    name: string().min(1).max(64),
    /** This kind also offers browser sign-in with a registered application. */
    browser: boolean().optional()
  }).strict();
  const commitIdentitySchema = object({
    name: string().trim().min(1).max(200).regex(/^[^<>\p{Cc}]+$/u).refine((name) => !/^[.,:;"']|[.,:;"']$/.test(name)),
    email: string().trim().max(254).email()
  }).strict();
  const connectionIdentityViewSchema = union([
    commitIdentitySchema,
    literal("unreadable"),
    _null()
  ]);
  const forgeSignInViewSchema = object({
    /** The host name the sign-in is for, lower case ("github.com"). */
    host: string().min(1).max(253),
    /**
     * The sign-in's own key (`@shared/forgeAccounts`): the host's name for
     * its first account, `<host>+<id>` for each further one. Absent from a
     * home that keeps one sign-in per host.
     */
    key: string().min(1).max(300).optional(),
    /** The host's permanent number for the account, which a renamed login keeps; absent where it named none. */
    user: string().min(1).max(100).optional(),
    /** The person's word for the host ("GitHub", a GitHub Enterprise host's address). */
    name: string().min(1).max(64),
    /** Who the host says the person is; null until it has answered once. */
    login: string().max(100).nullable(),
    state: forgeSignInStateSchema,
    commitIdentity: connectionIdentityViewSchema.optional(),
    identityRevision: string().length(64).optional(),
    /**
     * The account's private commit address, which new commits carry when
     * neither Commits as nor Git's settings name anyone (`forge-account-address`).
     */
    accountAddress: commitIdentitySchema.optional(),
    /** How many of the person's projects live on this host. */
    projects: number().int().nonnegative(),
    /** When the sign-in was made. */
    since: number().int().nonnegative(),
    /** Public application identifier, never an application secret. */
    applicationId: string().max(256).optional(),
    server: forgeServerViewSchema.optional(),
    /** The sign-in is GitHub CLI's, asked each time it is needed; absent for the app's own. */
    way: _enum(["cli"]).optional()
  }).strict();
  const forgeHostViewSchema = object({
    host: string().min(1).max(253),
    name: string().min(1).max(64),
    server: forgeServerViewSchema.optional()
  }).strict();
  const forgeSignInFlowSchema = object({
    host: string().min(1).max(253),
    userCode: string().min(1).max(32),
    verificationUri: string().url(),
    expiresAt: number().int().nonnegative()
  }).strict();
  const forgeStartProblemSchema = _enum([
    "not-allowed",
    "client",
    "scope",
    "not-found",
    "unreachable",
    "answer"
  ]);
  const forgeSignInEndSchema = object({
    host: string().min(1).max(253),
    end: _enum(["expired", "failed"]),
    /** Why a browser sign-in could not start, as the host answered; absent when it gave no reason. */
    problem: forgeStartProblemSchema.optional()
  }).strict();
  object({
    signIns: array(forgeSignInViewSchema),
    hosts: array(forgeHostViewSchema),
    /** The kinds of server a host can be added by its address and a key: a chip each. */
    servers: array(forgeServerViewSchema).optional(),
    flow: forgeSignInFlowSchema.nullable(),
    ended: forgeSignInEndSchema.nullable(),
    /** GitHub CLI is installed on this computer, so a GitHub host can sign in through it. */
    githubCli: boolean().optional()
  }).strict();
  const forgeProjectSchema = object({
    fullName: string(),
    cloneUrl: string(),
    url: string().nullable(),
    updatedAt: string().nullable(),
    private: boolean(),
    /** Whether the sign-in that read it can push there, where the host says; Add project picks an account by it. */
    canPush: boolean().optional()
  });
  object({
    projects: array(forgeProjectSchema),
    complete: boolean()
  });
  const forgeKeySignInSchema = object({
    kind: string().min(1).max(32),
    address: string().min(1).max(2e3),
    key: string().min(1).max(1024)
  }).strict();
  const forgeBrowserSignInSchema = object({
    kind: string().min(1).max(32),
    address: string().min(1).max(2e3),
    applicationId: string().trim().regex(/^[A-Za-z0-9_-]{20,256}$/)
  }).strict();
  const forgeKeyProblemSchema = _enum([
    "address",
    "public-host",
    "key",
    "refused",
    "unreachable",
    "not-server"
  ]);
  discriminatedUnion("ok", [
    object({ ok: literal(true), host: string().min(1).max(253) }).strict(),
    object({
      ok: literal(false),
      problem: forgeKeyProblemSchema,
      host: string().max(253).nullable()
    }).strict()
  ]);
  const forgeCliProblemSchema = _enum([
    "not-github",
    "missing",
    "none",
    "refused",
    "unreachable",
    "failed"
  ]);
  discriminatedUnion("ok", [
    object({ ok: literal(true), host: string().min(1).max(253) }).strict(),
    object({
      ok: literal(false),
      problem: forgeCliProblemSchema,
      host: string().max(253).nullable()
    }).strict()
  ]);
  const FORGE_HOST_NAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;
  function isForgeHostName(host) {
    return FORGE_HOST_NAME.test(host);
  }
  const forgeChangeRowSchema = object({
    host: string().min(1).max(253),
    /** `owner/name`; a GitLab project's whole path, `group/subgroup/name`. */
    project: string().min(1).max(200),
    number: number().int().nonnegative(),
    /** The host's own name for it: `#12` on GitHub, `!4` on GitLab. */
    label: string().min(1).max(32).optional(),
    title: string().max(1e3),
    url: string().max(2e3),
    draft: boolean(),
    checks: _enum(["passed", "failed", "pending", "none"]),
    updatedAt: string().max(64).nullable()
  }).strict();
  object({
    /** Whether any host has the app's sign-in; with none there is nothing to list. */
    signedIn: boolean(),
    /** False when a signed-in host could not be read this time; the rows are then empty. */
    reachable: boolean(),
    changes: array(forgeChangeRowSchema)
  }).strict();
  const FURTHER_KEY = /^([^+@]+)\+([a-z0-9]{8,32})$/;
  function isForgeSignInKey(key) {
    if (isForgeHostName(key)) return true;
    const further = FURTHER_KEY.exec(key);
    return further !== null && isForgeHostName(further[1]);
  }
  const savedResetResultSchema = object({
    outcome: _enum(["used", "nothing-to-reset", "none-left"]),
    left: number().int().nonnegative().optional()
  });
  strictObject({
    deviceId: string().min(1).max(64).optional(),
    signIn: boolean().optional()
  });
  const signInIdSchema = string().regex(/^[A-Za-z0-9_-]{1,64}$/);
  const SIGN_IN_ANSWER_MAX_CHARS = 16384;
  const okSchema = object({ ok: literal(true) });
  const forgeHostSchema = string().min(1).max(253).regex(FORGE_HOST_NAME);
  const forgeSignInTargetSchema = string().min(1).max(300).refine(isForgeSignInKey, "not a code-host sign-in");
  const computerForgesSchema = object({
    signIns: array(
      object({
        host: forgeHostSchema,
        /**
         * The sign-in's key there (`@shared/forgeAccounts`, `forge-accounts`):
         * its host for the first account, absent from a computer before it.
         */
        key: string().min(1).max(300).optional(),
        /** The host's permanent number for the account, which a project records. */
        user: string().max(100).optional(),
        /** The person's word for the host ("GitHub"). */
        name: string().min(1).max(64),
        /** Who the host says it is signed in as; null until it has answered once. */
        login: string().max(100).nullable(),
        state: forgeSignInStateSchema,
        commitIdentity: connectionIdentityViewSchema.optional(),
        identityRevision: string().length(64).optional(),
        /** The account's private commit address there (`forge-account-address`). */
        accountAddress: commitIdentitySchema.optional(),
        /** When the sign-in was made there. */
        since: number().int().nonnegative(),
        /** Made through that computer's own GitHub CLI, which it asks for each sign-in. */
        way: literal("cli").optional(),
        /** A host on the person's own server, or GitLab: its kind (`computer-forge-servers`). */
        server: forgeServerViewSchema.optional(),
        /** The public Application ID a GitLab browser sign-in used there; never a secret. */
        applicationId: string().max(256).optional()
      })
    ),
    /**
     * The hosts a sign-in row is drawn for: each one that signs in with a
     * code whatever the computer has (github.com), and each other one it is
     * signed in to, with its kind.
     */
    hosts: array(
      object({
        host: forgeHostSchema,
        name: string().min(1).max(64),
        server: forgeServerViewSchema.optional()
      })
    ),
    /**
     * The kinds of server it signs in to by an address there, with a key or,
     * for GitLab, a browser code (`inf:sign-ins:forge-key`,
     * `inf:sign-ins:forge-browser`): GitHub Enterprise and GitLab. Absent from
     * a computer without `computer-forge-servers`, which signs in to
     * github.com alone.
     */
    servers: array(forgeServerViewSchema).optional(),
    /**
     * GitHub CLI is installed there, so its GitHub row offers "Use GitHub CLI"
     * (`inf:sign-ins:forge-cli`). An older computer that leaves it out
     * offers the code alone; major 15 includes this capability.
     */
    githubCli: boolean().optional()
  });
  const computerServedModelSchema = object({
    speeds: array(crewSpeedSchema).optional(),
    speedsUntil: number().int().nonnegative().optional(),
    /**
     * The speed a reply to a faster crew request last served on this account
     * and model, and when, for a provider whose replies are its speed
     * availability (Grok, `grok-crew-speed.md`). An older computer sends none.
     */
    servedSpeed: crewSpeedSchema.optional(),
    servedSpeedAt: number().int().nonnegative().optional(),
    /**
     * Until when the account's own list, as that computer read it, names
     * OpenAI's Persistent reasoning level for the model (docs/model-lists.md,
     * "Persistent"). An older computer sends none, so none is offered there.
     */
    persistentUntil: number().int().nonnegative().optional(),
    reasoningCapabilities: reasoningCapabilitiesSchema.optional(),
    provider: string().min(1).max(256),
    id: string().min(1).max(256),
    name: string().max(256).optional()
  });
  const SERVED_MODELS_MAX = 2e3;
  const ACCOUNT_LIST_ID_MAX = 256;
  const computerServedAccountSchema = object({
    accountId: string().min(1).max(256),
    models: array(computerServedModelSchema).max(SERVED_MODELS_MAX),
    /**
     * The ids a Codex or Grok account's own model list named in its last
     * successful read there; `models` is Pi's catalog for it, unnarrowed. The
     * home narrows `models` by it behind its own rail, which protects the
     * models the captain kept (`narrowServedThere`). Absent before a read,
     * after a failed one, and from a computer older than protocol 8.7.
     */
    accountList: array(string().min(1).max(ACCOUNT_LIST_ID_MAX)).max(SERVED_MODELS_MAX).optional(),
    /**
     * Whether `models` is the account's own list from a successful read there,
     * or the list of a provider whose accounts have no list of their own to
     * read (`listRead`): only such a list says a model left (docs/model-lists.md).
     * Absent from a computer older than `reported-list-reads`, whose lists
     * never say a model left.
     */
    read: boolean().optional()
  });
  const LIMIT_REFUSALS_MAX = 64;
  const limitRefusalSchema = object({
    accountId: string().min(1).max(256),
    at: number().int().nonnegative()
  });
  const antigravityMovedSchema = object({
    label: string().min(1).max(256),
    removed: array(string().min(1).max(256)).max(64),
    at: number().int().nonnegative()
  });
  const computerSignInsSchema = object({
    /** Every provider it offers, with why one cannot sign in there (Claude Code not installed). */
    providers: array(providerViewSchema),
    accounts: array(accountViewSchema),
    /** Its last reading of each account's allowance; null before the first. */
    quota: quotaSnapshotViewSchema.nullable(),
    /** Its own sign-ins where projects live; absent from a computer older than `FORGE_SIGN_INS_SINCE`. */
    forges: computerForgesSchema.optional(),
    /**
     * Its custom API connections, as the form draws them. Absent from a
     * computer older than `CUSTOM_API_SIGN_INS_SINCE`; a computer that knows
     * them sends the array, empty when it holds none. No view carries a key.
     */
    custom: array(customApiViewSchema).max(32).optional(),
    /**
     * The models each account there can serve, as that computer read them.
     * A model this Mac's catalog does not list (OpenRouter's, a custom
     * connection's, one a paused account here no longer adds) is routed
     * from this list. Absent from a computer older
     * than `CUSTOM_API_SIGN_INS_SINCE`.
     */
    served: array(computerServedAccountSchema).max(64).optional(),
    /**
     * Each of its accounts a turn there was refused for its limit on while
     * that computer's run lasts, with when (`OwnAllowance.refusedForLimit`),
     * for the first mate's allowance line. Absent from a computer older than
     * `reported-limit-refusals`, and when none was refused.
     */
    limitRefused: array(limitRefusalSchema).max(LIMIT_REFUSALS_MAX).optional(),
    /**
     * That this run's start moved the computer's saved Antigravity setup onto
     * one account on agy's own sign-in, for the home's one card about it.
     * Absent when nothing moved, and from a computer or to a home older than
     * `antigravity-moved-on-sign-ins`.
     */
    antigravityMoved: antigravityMovedSchema.optional()
  });
  const signInStepSchema = discriminatedUnion("kind", [
    /** It waits for the captain: a choice, a code to paste back, or a key. */
    object({ kind: literal("prompt"), prompt: authPromptSchema }),
    /** Where it is: a link to open, a code to read, progress. */
    object({ kind: literal("notice"), notice: authNoticeSchema }),
    object({
      kind: literal("ended"),
      /**
       * `signs-in-there`: a provider that signs in only on that computer itself
       * had no login there to adopt; the home says where to log in. Only a
       * computer older than `FORGE_SIGN_INS_SINCE` says it, of Claude Code,
       * which now signs in there with a code pasted back.
       */
      outcome: _enum(["signed-in", "failed", "cancelled", "signs-in-there"]),
      /** The account it signed in, on that computer. */
      accountId: string().optional(),
      /**
       * What using one of the account's saved Codex resets came to
       * (`inf:sign-ins:use-saved-reset`), on a use that ended with a clear
       * answer; its outcome is then `signed-in`, which an older view reads as
       * a flow that ended as asked.
       */
      savedReset: savedResetResultSchema.optional(),
      /** Why it failed, in the provider's or the computer's words. */
      error: string().optional()
    })
  ]);
  ({
    "inf:sign-ins:missing-clients": {
      request: tuple([])
    },
    "inf:sign-ins:install-client": {
      request: tuple([setupClient])
    },
    "inf:sign-ins:list": {
      request: tuple([])
    },
    /**
     * Starts a sign-in there: a new account, or `accountId` again, with
     * `another` with another account of its provider's
     * (`computer-sign-in-another.md`). It answers
     * once it has started; its steps and its end come as `inf:work:sign-in`.
     */
    "inf:sign-ins:start": {
      request: tuple([
        object({
          signInId: signInIdSchema,
          providerId: string().min(1).max(256),
          type: _enum(["oauth", "api_key"]),
          accountId: string().min(1).max(256).optional(),
          enterpriseHost: string().min(1).max(253).optional(),
          another: literal(true).optional()
        })
      ])
    },
    /** What the captain typed or chose for one prompt, sent once; `null` stops the sign-in. */
    "inf:sign-ins:answer": {
      request: tuple([
        object({
          signInId: signInIdSchema,
          promptId: string().min(1).max(128),
          value: string().max(SIGN_IN_ANSWER_MAX_CHARS).nullable()
        })
      ])
    },
    "inf:sign-ins:cancel": {
      request: tuple([object({ signInId: signInIdSchema })])
    },
    /**
     * Signs that computer out of one account: its store there is deleted.
     * For a Claude account it answers what became of that computer's own
     * Claude login (`login`): signed out when Firstmate made it there from a
     * pasted code, kept when it did not. A computer older than this answers
     * without it.
     */
    "inf:sign-ins:remove": {
      request: tuple([object({ accountId: string().min(1).max(256) })]),
      response: okSchema.extend({ login: machineLoginOutcomeSchema.optional() })
    },
    /**
     * Starts the computer's own sign-in where projects live (GitHub's device
     * flow), there, from `FORGE_SIGN_INS_SINCE`. Its code to read comes as a
     * `notice` step and its end as `ended`; nothing is typed, and
     * `inf:sign-ins:cancel` stops it.
     */
    "inf:sign-ins:forge": {
      request: tuple([object({ signInId: signInIdSchema, host: forgeSignInTargetSchema })])
    },
    /**
     * Signs that computer in to a GitHub host through its own GitHub CLI's
     * sign-in, there (docs/forge.md, "A computer's own sign-in"): it asks
     * GitHub CLI and the host who that is, and keeps only the way and the
     * program's path. No token crosses; the answer says only whether it was
     * kept. Offered where its forges say `githubCli`.
     */
    "inf:sign-ins:forge-cli": {
      request: tuple([object({ host: forgeHostSchema })])
    },
    /**
     * Signs that computer in to GitLab or a host on the person's own server
     * with a key made there, from `computer-forge-servers` (docs/forge.md, "A
     * computer's own sign-in"). The key rides this order once and is kept only
     * in that computer's store; the answer says whether the host answered for
     * it, never the key.
     */
    "inf:sign-ins:forge-key": {
      request: tuple([forgeKeySignInSchema])
    },
    /**
     * Starts GitLab's browser code sign-in there with a public application the
     * person registered on that host, from `computer-forge-servers`. Its code
     * to read comes as a `notice` step and its end as `ended`, as
     * `inf:sign-ins:forge`'s do.
     */
    "inf:sign-ins:forge-browser": {
      request: tuple([forgeBrowserSignInSchema.extend({ signInId: signInIdSchema })])
    },
    "inf:sign-ins:commit-identity": {
      request: tuple([
        forgeSignInTargetSchema,
        commitIdentitySchema.nullable(),
        string().length(64)
      ])
    },
    /** Signs that computer out where a project lives: its sign-in there is deleted. */
    "inf:sign-ins:forge-out": {
      request: tuple([object({ host: forgeSignInTargetSchema })])
    },
    /**
     * A custom API connection typed at the home and kept on this computer,
     * from `CUSTOM_API_SIGN_INS_SINCE`. The address is read here, so localhost
     * is this computer. The key and headers ride once inside `custom-connect`
     * and are kept only in this computer's store. Disconnect reuses
     * `inf:sign-ins:remove`.
     */
    "inf:sign-ins:custom-address": {
      request: tuple([string().max(4096)])
    },
    "inf:sign-ins:custom-profiles": {
      request: tuple([])
    },
    "inf:sign-ins:custom-review": {
      request: tuple([
        string().max(4096),
        customNetworkModeSchema,
        string().max(65536).optional()
      ])
    },
    "inf:sign-ins:custom-connect": {
      request: tuple([customApiConnectInputSchema])
    },
    "inf:sign-ins:custom-check": {
      request: tuple([string().min(1).max(128), string().min(1).max(256)])
    },
    "inf:sign-ins:custom-discover": {
      request: tuple([string().min(1).max(128)])
    },
    "inf:sign-ins:custom-cancel": {
      request: tuple([string().min(1).max(128)])
    },
    "inf:sign-ins:custom-save": {
      request: tuple([string().min(1).max(128), boolean()])
    },
    "inf:sign-ins:custom-recheck": {
      request: tuple([string().min(1).max(256)])
    },
    /**
     * What each of the home's connections that this computer approved one of
     * its own from says now, from the contract change
     * `custom-connection-from-home`: whole each time, so one left out is gone
     * from the home. No key or secret header value crosses.
     */
    "inf:sign-ins:custom-definitions": {
      request: tuple([array(customHomeDefinitionSchema).max(32)])
    },
    /**
     * Turns one of that computer's own accounts' Keep going on credits switch
     * on or off (docs/quota.md), saved only there, from the contract change
     * `computer-keep-going`. Only the account id and the switch cross; its
     * rows reach the home as that computer's sign-ins, whole.
     */
    "inf:sign-ins:keep-going": {
      request: tuple([object({ accountId: string().min(1).max(256), on: boolean() })])
    },
    /**
     * Saves or removes the allowance reader of one of that computer's own
     * accounts (docs/quota.md, "An allowance reader"), saved only there, from
     * the contract change `allowance-reader`: the command crosses, approved by
     * the person's Save, and its rows reach the home as that computer's
     * sign-ins, whole.
     */
    "inf:sign-ins:allowance-reader": {
      request: tuple([
        object({
          accountId: string().min(1).max(256),
          command: allowanceReaderCommandSchema.nullable()
        })
      ])
    },
    /**
     * Sets one of that computer's own accounts' Use on (docs/subscriptions-tab.md,
     * "Use on"), saved only there, from the contract change `account-use-on`:
     * the projects it may serve by the home's project ids, or null for All
     * projects. Its rows reach the home as that computer's sign-ins, whole,
     * and the home's routing reads the limit from them.
     */
    "inf:sign-ins:use-on": {
      request: tuple([
        object({ accountId: string().min(1).max(256), projects: useOnSchema.nullable() })
      ])
    },
    /**
     * Records that the provider refused one of that computer's own accounts
     * (`AccountVault.noteCutOff` with `refused`), saved only there, from the
     * contract change `computer-account-refusal`: the first mate read a
     * crewmate's report as its provider's refusal. Its rows reach the home as
     * that computer's sign-ins, whole, so the home routes no crew work there.
     */
    "inf:sign-ins:hold-refused": {
      request: tuple([object({ accountId: string().min(1).max(256) })])
    },
    /** Ends a refusal on one of that computer's own accounts on the captain's word (`AccountVault.tryAgain`). */
    "inf:sign-ins:try-again": {
      request: tuple([object({ accountId: string().min(1).max(256) })])
    },
    /**
     * Check now in the allowance reader's sheet for one of that computer's
     * own accounts: runs the command once there and answers what it read,
     * saving nothing (the contract change `allowance-reader`).
     */
    "inf:sign-ins:allowance-reader-check": {
      request: tuple([object({ command: allowanceReaderCommandSchema })])
    },
    /** Extends a limited account’s list on its own computer (`project-setup-account-choices`). */
    "inf:sign-ins:allow-new-project": {
      request: tuple([
        strictObject({
          accountId: string().min(1).max(256),
          projectId: string().min(1).max(128)
        })
      ])
    },
    /**
     * Renames, pauses or resumes, and prefers one of that computer's own
     * accounts, saved only there, from the contract change
     * `computer-account-settings`. Its rows reach the home as that computer's
     * sign-ins, whole, so its routing there reads the same switch and pin.
     */
    "inf:sign-ins:rename": {
      request: tuple([
        object({
          accountId: string().min(1).max(256),
          label: string().min(1).max(ACCOUNT_LABEL_MAX)
        })
      ])
    },
    "inf:sign-ins:set-enabled": {
      request: tuple([object({ accountId: string().min(1).max(256), enabled: boolean() })])
    },
    /** One account per provider crew work prefers there; null clears it. */
    "inf:sign-ins:pin": {
      request: tuple([
        object({
          providerId: string().min(1).max(256),
          accountId: string().min(1).max(256).nullable()
        })
      ])
    },
    /**
     * Uses one of that computer's own Codex accounts' saved resets there
     * (docs/codex-client.md), from the contract change `use-saved-reset`. It
     * answers once it has started; with `signIn`, Codex may sign in to the
     * account, its link and paste-back prompt coming as `inf:work:sign-in`
     * steps, and the end is a `signed-in` step carrying `savedReset`.
     */
    "inf:sign-ins:use-saved-reset": {
      request: tuple([
        object({
          signInId: signInIdSchema,
          accountId: string().min(1).max(256),
          signIn: boolean()
        })
      ])
    },
    /**
     * Turns that computer's own Codex account's Use saved resets on their own
     * on or off there (docs/quota.md, "Saved resets on their own"), from the
     * contract change `auto-saved-resets`. It answers once it has started;
     * turning it on with `signIn` lets Codex sign in to the account first, its
     * link and paste-back prompt coming as `inf:work:sign-in` steps, and the
     * end is a `signed-in` step once the switch is saved.
     */
    "inf:sign-ins:use-saved-resets": {
      request: tuple([
        object({
          signInId: signInIdSchema,
          accountId: string().min(1).max(256),
          on: boolean(),
          signIn: boolean()
        })
      ])
    },
    /**
     * Reads every account's allowance there now, rather than at its next
     * tick (`computer-account-settings`); the reading reaches the home as
     * that computer's sign-ins, whole, and this answers once it is read.
     */
    "inf:sign-ins:read-allowance": {
      request: tuple([])
    }
  });
  ({
    "inf:work:sign-in": {
      request: tuple([object({ signInId: signInIdSchema, step: signInStepSchema })])
    },
    "inf:work:sign-ins": {
      request: tuple([computerSignInsSchema])
    }
  });
  const deviceSignInFlowSchema = object({
    signInId: signInIdSchema,
    deviceId: string(),
    providerId: string(),
    accountId: string().optional(),
    target: _enum(["account", "forge"]),
    notice: authNoticeSchema.optional(),
    link: string().optional()
  }).and(
    discriminatedUnion("phase", [
      object({
        phase: literal("running"),
        prompt: authPromptSchema.optional(),
        ended: never().optional()
      }),
      object({
        phase: literal("ended"),
        prompt: never().optional(),
        ended: signInStepSchema.options[2]
      })
    ])
  );
  object({
    /** Window contact, independent of work reach; absent for work-only computers. */
    controlling: boolean().optional(),
    workSetup: deviceWorkSetupSchema.optional(),
    heldOnLocalNetwork: boolean().optional(),
    deviceId: string(),
    /** Its own name, as it joined (`docs/devices.md`). */
    name: string(),
    /** The macOS user it runs as, for one that runs as another user on this Mac. */
    user: string().optional(),
    onThisMac: boolean(),
    reach: computerReachSchema,
    /** It is being updated (`DeviceView.updating`): its words say updating rather than out of reach. */
    updating: literal(true).optional(),
    /** That update is a restart (`DeviceView.restarting`): its words say restarting. */
    restarting: literal(true).optional(),
    /** What it last said, or null before it said anything since this home started. */
    signIns: computerSignInsSchema.nullable(),
    /** When it last said it, in ms since the epoch. */
    asOf: number().optional(),
    /** It was asked and did not answer: its version may not sign in from here. */
    unanswered: boolean().optional(),
    /**
     * It speaks the custom API orders (`CUSTOM_API_SIGN_INS_SINCE`). Absent
     * means it does not, so the chip stays disabled.
     */
    customApi: boolean().optional(),
    /**
     * It approves a connection of the home's own and follows its later edits
     * (the contract change `custom-connection-from-home`). Absent means it
     * does not, so the home's connections offer no Use on it.
     */
    customFromHome: boolean().optional(),
    /**
     * It takes Keep going on credits for its own accounts (the contract change
     * `computer-keep-going`). Absent means it does not, so the item stays dim.
     */
    keepGoing: boolean().optional(),
    /**
     * It runs an allowance reader for its own accounts (the contract change
     * `allowance-reader`). Absent means it does not, so the item stays dim.
     */
    allowanceReader: boolean().optional(),
    /**
     * It renames, pauses and prefers its own accounts and reads its allowance
     * on request (the contract change `computer-account-settings`). Absent
     * means it does not, so those items stay dim.
     */
    accountSettings: boolean().optional(),
    /**
     * It uses its own Codex accounts' saved resets there (the contract change
     * `use-saved-reset`). Absent means it does not, so the item is not offered.
     */
    savedReset: boolean().optional(),
    /**
     * It takes Use saved resets on their own for its own Codex accounts (the
     * contract change `auto-saved-resets`). Absent means it does not, so the
     * item stays dim.
     */
    autoSavedResets: boolean().optional(),
    /**
     * It takes Use on for its own accounts (the contract change
     * `account-use-on`). Absent means it does not, so the item stays dim.
     */
    useOn: boolean().optional(),
    allowNewProject: boolean().optional(),
    /** Active sign-ins and failures awaiting Done; absent on an older home. */
    flows: array(deviceSignInFlowSchema).optional()
  });
  object({
    signInId: signInIdSchema,
    deviceId: string(),
    /** The provider, or for a sign-in where projects live, its host ("github.com"). */
    providerId: string(),
    /** The account signing in again, when it is not a new one. */
    accountId: string().optional(),
    askUseOn: boolean().optional(),
    step: signInStepSchema
  });
  function signInPlace(device) {
    const renamed = device.ownName !== void 0;
    const user = device.onThisMac && device.user ? renamed ? device.name : userDisplayName(device.user) : void 0;
    return {
      label: deviceLabel(device),
      where: user ? `as ${user}` : `on ${device.name}`,
      who: user ?? device.name,
      said: {
        label: deviceLabelSaid(device),
        where: user ? { m: "placeAs", a: { user } } : { m: "placeOn", a: { computer: device.name } },
        who: user ?? device.name
      }
    };
  }
  function wordedPlace(place) {
    const word = (fill) => {
      if (typeof fill === "string") return fill;
      switch (fill.m) {
        case "placeOn":
          return placeOn(fill.a);
        case "placeAs":
          return placeAs(fill.a);
        case "placeRunningAs":
          return placeRunningAs(fill.a);
        case "placeOnOther":
          return placeOnOther();
        case "placeOther":
          return placeOther();
      }
    };
    return {
      label: word(place.said.label),
      where: word(place.said.where),
      who: word(place.said.who)
    };
  }
  function devicePlace(devices, deviceId) {
    const device = devices.find((entry) => entry.id === deviceId);
    if (device)
      return signInPlace({
        name: device.name,
        ownName: device.ownName,
        user: device.user,
        onThisMac: device.onThisMac ?? false
      });
    const other = { m: "placeOther" };
    return {
      label: `The other ${COMPUTER.one}`,
      where: `on the other ${COMPUTER.one}`,
      who: `The other ${COMPUTER.one}`,
      said: { label: other, where: { m: "placeOnOther" }, who: other }
    };
  }
  const placementSystemSchema = _enum(["macos", "linux"]);
  const workSystemSchema = _enum(["macos", "linux", "windows"]);
  const placementProfileSchema = _enum(["conversation", "standard", "heavy"]);
  const placementRequirementsSchema = strictObject({
    systems: array(placementSystemSchema).min(1).max(2).optional(),
    chips: array(deviceChipSchema).min(1).max(2).optional(),
    tools: array(string().regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,79}$/)).max(32).optional(),
    profile: placementProfileSchema.optional()
  });
  const placementInheritedSchema = _enum(["systems", "chips"]);
  const placementRejectionSchema = _enum([
    "requirements-invalid",
    "out-of-reach",
    "older-firstmate",
    "work-disabled",
    "outside-hours",
    "bound-elsewhere",
    "platform-unknown",
    "system-incompatible",
    "chip-incompatible",
    "tool-unknown",
    "tool-unavailable",
    "project-unknown",
    "project-unavailable",
    "model-unknown",
    "model-unavailable",
    "model-floor",
    "physical-computer-unknown",
    "resources-unknown",
    "resources-stale",
    "resources-invalid",
    "reservations-invalid",
    "memory-unavailable",
    "cpu-busy",
    "memory-busy",
    "model-preferred-elsewhere"
  ]);
  const AUTOMATIC_COMPUTER = "automatic";
  const factSchema = _enum(["available", "unavailable", "unknown"]);
  const RESOLVED_TOOL_LIMIT = 65;
  strictObject({
    tools: array(placementRequirementsSchema.shape.tools.unwrap().element).max(RESOLVED_TOOL_LIMIT),
    /** The exact project's origin, stripped of embedded sign-in material. */
    origin: string().min(1).max(4096).optional()
  });
  const placementFactsSchema = object({
    system: workSystemSchema.optional(),
    chip: deviceChipSchema.optional(),
    /**
     * Hash of the system identity of the computer its readings measure, a virtual
     * machine's own, common to every user; unknown fails closed.
     */
    physicalComputerId: string().regex(/^[a-f0-9]{64}$/).nullable(),
    tools: record(string(), factSchema),
    projectAccess: factSchema,
    /**
     * The host whose own sign-in this computer lacks for the project, read from
     * git's typed refusal (`forgeAuthRequired`), with `projectAccess`
     * unavailable. A home that predates it drops it and reads unavailable alone.
     */
    projectSignIn: string().min(1).max(255).optional(),
    /**
     * The read ended before the project's host answered, with `projectAccess`
     * unknown for want of time alone, never for a failure of its own. A home
     * that predates it drops it and reads unknown alone.
     */
    projectUnanswered: literal(true).optional()
  });
  placementFactsSchema.extend({
    /** Actual identities served by this computer's own accounts, never the home's catalog. */
    signIns: computerSignInsSchema.nullable()
  });
  const demandSchema = object({
    cpu: number().nonnegative(),
    memoryBytes: number().int().nonnegative()
  });
  const modelSchema = object({ provider: string().max(256), id: string().max(256) });
  strictObject({
    computerId: string().nullable(),
    says: _enum(["use", "avoid", "not-now"]),
    direction: directionChangeTextSchema
  });
  const placementSnapshotSchema = object({
    version: literal(1),
    at: number(),
    computerId: string().nullable(),
    computerName: string().max(256),
    physicalComputerId: string().regex(/^[a-f0-9]{64}$/),
    orderId: string().min(1).max(128),
    origin: string().max(4096).optional(),
    /** Present only when an answered basis changed the ordinary placement winner. */
    basis: object({
      taskId: string(),
      taskKey: string(),
      computerId: string().nullable()
    }).optional(),
    /**
     * Present when the decision model picked this computer, reading the
     * person's standing directions (`src/core/placed/computerChoice.ts`), with
     * the model that answered. Absent when the ordinary rules chose.
     */
    picked: object({
      source: string().max(256).optional(),
      /** The standing direction that decided, on one line (`directionQuote`). */
      direction: directionChangeTextSchema.optional()
    }).optional(),
    demand: demandSchema,
    model: modelSchema,
    acceptedFallback: boolean(),
    requirements: placementRequirementsSchema.extend({
      tools: array(placementRequirementsSchema.shape.tools.unwrap().element).max(RESOLVED_TOOL_LIMIT),
      /** The platform fields filled from the home's own; absent on a historical snapshot. */
      inherited: array(placementInheritedSchema).max(2).optional()
    }),
    candidateCount: number().int().positive(),
    candidates: array(
      object({
        computerId: string().nullable(),
        name: string().max(256),
        physicalComputerId: string().regex(/^[a-f0-9]{64}$/).nullable(),
        /**
         * Never `outside-hours`, which an older app's strict reason list
         * cannot read: that refusal is `outsideHours` beside it.
         */
        rejections: array(placementRejectionSchema).max(32),
        /** It was outside the hours it takes work the app places (docs/devices.md, "Work hours"); absent otherwise. */
        outsideHours: literal(true).optional(),
        /** The core's one reach reading when it was compared; absent for this Mac and on a historical row. Out of reach reads connecting while it was connecting. */
        reach: computerReachSchema.optional(),
        /** It was being updated when it was compared (`DeviceView.updating`); absent otherwise. */
        updating: literal(true).optional(),
        /** That update was a restart (`DeviceView.restarting`); absent otherwise. */
        restarting: literal(true).optional(),
        missingTools: array(string().max(80)).max(RESOLVED_TOOL_LIMIT),
        /** What its fresh reading said it runs; absent when unread and on a historical row. */
        system: deviceSystemSchema.optional(),
        chip: deviceChipSchema.optional(),
        reading: computerResourceReadingSchema,
        factsAgeMs: number().nonnegative().nullable(),
        capacity: demandSchema.nullable(),
        reserved: demandSchema,
        remaining: demandSchema.nullable(),
        model: modelSchema.nullable(),
        preferenceRank: number().nonnegative().nullable()
      })
    ).max(64)
  });
  object({
    snapshot: placementSnapshotSchema,
    /** Pending until a proven end, or a later observation includes running demand. */
    reservation: _enum(["pending", "observed", "ended"]),
    /** Written before asynchronous preparation, so closing an unsent start is provably safe. */
    preparationStarted: boolean().optional()
  });
  const placementWaitKindSchema = _enum(["model", "room", "other"]);
  object({
    kind: placementWaitKindSchema,
    words: string(),
    /**
     * The words as a fact, worded where they are shown; `words` is its English
     * (docs/i18n.md, "Saved facts"). Every wait carries one but the wait that
     * names each compared computer's own reasons, and a wait saved before its
     * fact was.
     */
    said: saidPartSchema.optional(),
    /** When this kind of placement wait began; unchanged by fresh resource readings. */
    since: number().optional()
  });
  object({
    from: string().min(1),
    to: string().min(1),
    by: _enum(["captain", "firstmate"]),
    at: number(),
    phase: _enum(["waiting", "moving", "retiring", "undoing"]),
    fromDir: string().optional(),
    restartFrom: string().optional(),
    preparing: literal(true).optional(),
    keep: array(string().min(1).max(4096)).max(256).optional(),
    away: object({ head: string().min(1), at: number().optional() }).optional(),
    problem: string().optional(),
    unconfirmed: literal(true).optional(),
    listed: literal(true).optional(),
    card: string().min(1).optional(),
    joined: literal(true).optional(),
    hours: object({
      direction: directionChangeTextSchema.optional(),
      workHours: literal(true).optional()
    }).optional(),
    waited: number().int().nonnegative().optional()
  });
  object({
    watched: literal(true).optional(),
    /** The captain's Start now placed it: its computer's own hours never keep it off until it closes or the app moves it. */
    startNow: literal(true).optional(),
    moved: number().optional(),
    paused: object({
      on: string().min(1).nullable(),
      direction: directionChangeTextSchema.optional(),
      workHours: literal(true).optional(),
      at: number()
    }).optional()
  });
  object({
    on: string().min(1).nullable(),
    from: string().min(1),
    at: number()
  });
  object({
    asked: number().optional(),
    demand: loadDemandSchema.optional(),
    landed: number().optional(),
    stays: string().min(1).nullable().optional()
  });
  object({
    from: string().min(1),
    to: string().min(1),
    at: number()
  });
  object({
    id: string().uuid(),
    demand: loadDemandSchema,
    joined: number().optional(),
    windowUsedMs: number().int().nonnegative().optional(),
    /** When the home heard it left, on the home's clock: a move's end names the runs that left since it was asked. */
    left: number(),
    due: string().min(1).optional()
  });
  object({ sha: string().min(1), at: number() });
  object({
    from: string().min(1),
    head: string().min(1),
    at: number(),
    kept: object({
      sha: string().min(1).optional(),
      ref: string().min(1).optional(),
      folder: string().min(1).optional(),
      at: number(),
      removed: number().optional()
    }).optional(),
    told: literal(true).optional()
  });
  const repoSetupKindSchema = _enum(["clone", "init", "adopt"]);
  const projectKeyChoiceSchema = string().trim().min(1).max(16);
  const projectJoinSchema = string().trim().min(1).max(16);
  const folderComputerSchema = string().trim().min(1).max(64);
  discriminatedUnion("kind", [
    strictObject({
      kind: literal("clone"),
      origin: string().trim().min(1),
      name: string().optional(),
      key: projectKeyChoiceSchema.optional(),
      project: projectJoinSchema.optional(),
      /**
       * The host's number for the account it uses there, picked in Add
       * project when the host holds several (`forge-accounts`); absent, the
       * app picks the one that can open it.
       */
      forgeAccount: string().min(1).max(100).optional(),
      /** The account the person chose under Account, used only when several could serve the project. */
      accountChoice: string().min(1).max(100).optional()
    }),
    strictObject({
      kind: literal("init"),
      name: string().trim().min(1),
      key: projectKeyChoiceSchema.optional(),
      project: projectJoinSchema.optional()
    }),
    strictObject({
      kind: literal("adopt"),
      path: string().trim().min(1),
      name: string().optional(),
      key: projectKeyChoiceSchema.optional(),
      project: projectJoinSchema.optional(),
      /** The account the person chose under Account, used only when several could serve the project. */
      accountChoice: string().min(1).max(100).optional(),
      /**
       * The device id of the computer that runs work the folder is on: the
       * home copies it into the projects folder and the folder there stays as
       * it is (docs/fleet.md, "A folder on another computer"). Absent, the
       * folder is on the home and is added where it is.
       */
      computer: folderComputerSchema.optional()
    })
  ]);
  const repoKindSchema = _enum(["project", "personal"]);
  const repoDeliverySchema = _enum(["direct-pr", "queue-pr", "local-only"]);
  function opensPullRequest(delivery) {
    return delivery === "direct-pr" || delivery === "queue-pr";
  }
  const repoHostSchema = object({
    kind: _enum(["github", "gitlab", "bitbucket", "git"]),
    name: string().nullable()
  }).nullable();
  function hostTakesBatches(host) {
    const server = serverFactsAt(host?.kind, host?.name);
    return server ? server.batches : changeRequestHost(host?.kind)?.batches ?? false;
  }
  function readsPullRequestChecks(repo) {
    return repo.kind !== "personal" && opensPullRequest(repo.delivery) && !!repo.origin && hasChangeRequests(repo.host?.kind);
  }
  function deliveryChoices(host, batchesOffered, delivery) {
    if (!host) return ["local-only"];
    return hostTakesBatches(host) && (batchesOffered || delivery === "queue-pr") ? ["local-only", "direct-pr", "queue-pr"] : ["local-only", "direct-pr"];
  }
  function projectDeliveryChoices(repo) {
    return deliveryChoices(
      repo.origin ? repo.host : void 0,
      repo.batchesOffered ?? true,
      repo.delivery
    );
  }
  const batchGapSchema = number().int().positive();
  object({
    contributionDestination: contributionDestinationSchema.optional(),
    placementRequirements: placementRequirementsSchema.nullable().optional(),
    delivery: repoDeliverySchema.optional(),
    autonomy: boolean().optional(),
    /**
     * Settings → Projects' Decision cards (docs/fleet.md, "Decision cards"):
     * who answers a crewmate's decision card in this repository. Only
     * Settings and the first mate on the captain's exact words write it;
     * a repository's own settings file never does (`PROJECT_FILE_GRANTS`).
     */
    decisionCards: decisionCardsSchema.optional(),
    rigor: rigorSchema.nullable().optional(),
    costLimit: costLimitSchema.nullable().optional(),
    scope: string().nullable().optional(),
    name: string().trim().min(1).max(120).optional(),
    path: string().trim().min(1).max(4096).optional(),
    origin: string().trim().min(1).max(4096).nullable().optional(),
    /**
     * Settings → Projects' Require pull request checks (docs/forge.md, "A
     * project with no checks"): false records that the project runs no
     * checks, true ends that record.
     */
    requireChecks: boolean().optional(),
    /**
     * Settings → Projects' When a batch starts, for a batched project
     * (docs/forge.md, "The batch gap"): the least time in minutes from one
     * batch's start to the next, or null to start one as soon as a change is approved.
     */
    batchGap: batchGapSchema.nullable().optional(),
    /**
     * Settings → Projects' Disclose AI assistance (docs/forge.md, "Disclosing AI
     * assistance"): the line that opens what the crew posts to an
     * outside contributor, an empty string to post none, or null for the
     * default line.
     */
    contributorDisclosure: contributorDisclosureSchema.nullable().optional(),
    /**
     * Settings → Projects' Merges need a review (docs/forge.md, "A project
     * whose merges need a review"): true opens the crew's pull requests as
     * drafts that the merge click sends for review; false opens them ready,
     * and the app records nothing more on its own.
     */
    reviewGate: boolean().optional(),
    /**
     * Settings → Projects' Working branch: the branch new work starts from,
     * is brought up to date with, and is offered onto. Null clears it, and
     * an empty setting keeps the host's default branch.
     */
    workingBranch: workingBranchSchema.nullable().optional(),
    /**
     * The project page's Account, shown once its host holds two accounts
     * (docs/forge.md, "Several accounts on one host"): the host's permanent
     * number for the account the project uses there. Null takes it back to
     * the host's only account, or its first. Sent with an address on another
     * host, it is the person's Account choice instead: the Add project rule
     * picks the account, and this decides only when that rule leaves several.
     */
    forgeAccount: string().min(1).max(100).nullable().optional()
  }).strict().refine((patch) => Object.values(patch).some((value) => value !== void 0), {
    // i18n-exempt: a tool answer served to the first mate
    message: "pass delivery, autonomy, decisionCards, rigor, costLimit, scope, name, path, origin, requireChecks, batchGap, contributorDisclosure, reviewGate, workingBranch, forgeAccount, or several"
  });
  const noChecksRecordSchema = object({
    at: number(),
    task: string().optional(),
    head: string().optional(),
    evidence: string().optional()
  });
  const reviewGateRecordSchema = object({
    state: _enum(["on", "off"]),
    at: number(),
    from: _enum(["rules", "pull", "person"]),
    task: string().optional(),
    number: number().int().positive().optional()
  });
  const repoViewSchema = object({
    id: string(),
    /** The fleet name (unique; names the fleet-root entry), shown in surfaces. */
    name: string(),
    /** What work belongs here, in the captain's words; personal takes no scope. */
    scope: string().nullable().optional(),
    /** The repo's real working directory (external for adopted repos). */
    path: string(),
    setupKind: repoSetupKindSchema,
    /**
     * The workspace's nature (`project` or `personal`), migration 37. There
     * is exactly one `personal` row - the app's own personal workspace - and
     * it takes no delivery, autonomy or rigor.
     */
    kind: repoKindSchema,
    /** Remote URL when known: the clone source, or a detected origin on adopt. */
    origin: string().nullable(),
    /** Where the project lives, read from `origin`; null = kept on this Mac. */
    host: repoHostSchema,
    /**
     * The host's permanent number for the code-host account the project
     * uses for everything there (docs/forge.md, "Several accounts on one
     * host"); absent while its host held one account, which it uses.
     */
    forgeAccount: string().min(1).max(100).optional(),
    contribution: contributionRouteSchema.optional(),
    /** A successful host inspection, including a direct route with no fork requirement. */
    contributionChecked: boolean().optional(),
    delivery: repoDeliverySchema,
    /** On = the agent may land green finished work on this repo by itself. */
    autonomy: boolean(),
    /**
     * Who answers a crewmate's decision card here (docs/fleet.md, "Decision
     * cards"). A home with the setting always sends it; its absence means an
     * older home, which reads `ask` and gets no Decision cards row, so no
     * window sends it a patch it would refuse.
     */
    decisionCards: decisionCardsSchema.optional(),
    /**
     * The repository's standing delivery rigor (delivery rigor phase 3), set
     * by talking or Settings → Projects; null = the host derives it per task
     * from the posture and the intelligence tier (`rigorFor` in `./rigor.ts`).
     */
    rigor: rigorSchema.nullable(),
    /** Null follows Settings → Intelligence; absent on older homes. */
    costLimit: costLimitSchema.nullable().optional(),
    /**
     * Where the project's next task starts (multi-machine piece 11,
     * docs/helper.md "Runs on"): the id of a paired computer that runs work,
     * or null for this Mac.
     */
    runsOn: string().nullable(),
    placementRequirements: placementRequirementsSchema.optional(),
    /**
     * This person's line of approved changes and open batch in the project,
     * while there is either (docs/forge.md, "Batches of your own").
     */
    batch: batchRecordSchema.optional(),
    /**
     * Batch controls saved until a turn at the project's batches carries them out, and the last
     * start that failed (docs/forge.md, "Batch controls").
     */
    batchAsks: batchAsksSchema.optional(),
    /**
     * The record that the project runs no pull request checks, while it has
     * one; absent, its changes' checks hold their merge (docs/forge.md, "A
     * project with no checks").
     */
    noChecks: noChecksRecordSchema.optional(),
    /**
     * The least time in minutes from one of this person's batches starting
     * to the next (docs/forge.md, "The batch gap"); absent, a batch starts as
     * soon as a change is approved. A held batch's repair never waits for it.
     */
    batchGap: batchGapSchema.optional(),
    /**
     * The project's own line opening what the crew posts to an outside
     * contributor, or an empty string for none (docs/forge.md, "Disclosing AI
     * assistance"); absent, the default line.
     */
    contributorDisclosure: contributorDisclosureSchema.optional(),
    /**
     * Whether the project's merges need a person's review, and where that was
     * found (`reviewGateRecordSchema`); absent while nothing says so.
     */
    reviewGate: reviewGateRecordSchema.optional(),
    /**
     * The branch new work starts from, is brought up to date with, and is
     * offered onto; absent, the host's default branch.
     */
    workingBranch: workingBranchSchema.optional(),
    /**
     * Whether a runbook that is on at the home offers batched pull requests,
     * so the project may newly choose them (`deliveryChoices`); absent from an
     * older home, which offers them by host alone.
     */
    batchesOffered: boolean().optional(),
    /**
     * The settings its own `.infinitary/settings.json` sets, which `scope`,
     * `rigor` and `noChecks` above already read, and a change to it waiting
     * for the captain's Apply (docs/project-files.md, "Settings"); absent
     * while the file sets nothing and nothing waits.
     */
    fileSettings: repoFileSettingsSchema.optional()
  });
  const projectAccountRefSchema = strictObject({
    accountId: string().min(1).max(256),
    deviceId: string().min(1).max(64).optional()
  });
  const projectAccountChoicesSchema = array(projectAccountRefSchema);
  object({
    repo: repoViewSchema,
    created: boolean(),
    initializedGit: boolean().optional(),
    createdInitialCommit: boolean().optional(),
    accountAccessFailed: projectAccountChoicesSchema.optional(),
    /**
     * The folder a removed project left in the projects folder, linked where it
     * is instead of cloning a second copy (docs/fleet.md, "Adding a removed
     * project back").
     */
    leftFolder: string().optional(),
    /** The computer and folder a folder on another computer was copied from; the copy is `repo.path`. */
    copiedFrom: object({ computer: string(), folder: string() }).optional()
  });
  discriminatedUnion("kind", [
    object({ kind: literal("card"), cardId: string().min(1) }),
    object({ kind: literal("already"), name: string().min(1) })
  ]);
  union([
    string().trim().min(1),
    strictObject({ own: literal(true), key: string().trim().min(1).optional() })
  ]);
  object({
    project: object({ id: string(), key: string(), name: string() }),
    repos: array(object({ id: string(), name: string() })),
    tasks: number().int().nonnegative()
  });
  object({
    tasks: array(
      object({
        key: string(),
        title: string(),
        status: _enum(["planned", "working"])
      })
    )
  });
  object({
    path: string(),
    custom: boolean()
  });
  const BUILTIN_RUNBOOK_WORDS = {
    architecture: {
      name: settingsRunbookArchitectureName,
      description: settingsRunbookArchitectureDescription
    },
    batches: {
      name: settingsRunbookBatchesName,
      description: settingsRunbookBatchesDescription
    },
    "bring-secrets": {
      name: settingsRunbookBringSecretsName,
      description: settingsRunbookBringSecretsDescription
    },
    care: { name: settingsRunbookCareName, description: settingsRunbookCareDescription },
    "casual-projects": {
      name: settingsRunbookCasualProjectsName,
      description: settingsRunbookCasualProjectsDescription
    },
    "clean-ui": {
      name: settingsRunbookCleanUiName,
      description: settingsRunbookCleanUiDescription
    },
    "computer-cleanup": {
      name: settingsRunbookComputerCleanupName,
      description: settingsRunbookComputerCleanupDescription
    },
    delivery: {
      name: settingsRunbookDeliveryName,
      description: settingsRunbookDeliveryDescription
    },
    feedback: {
      name: settingsRunbookFeedbackName,
      description: settingsRunbookFeedbackDescription
    },
    "formal-verification": {
      name: settingsRunbookFormalVerificationName,
      description: settingsRunbookFormalVerificationDescription
    },
    "from-firstmate": {
      name: settingsRunbookFromFirstmateName,
      description: settingsRunbookFromFirstmateDescription
    },
    heartbeat: {
      name: settingsRunbookHeartbeatName,
      description: settingsRunbookHeartbeatDescription
    },
    lessons: {
      name: settingsRunbookLessonsName,
      description: settingsRunbookLessonsDescription
    },
    naming: { name: settingsRunbookNamingName, description: settingsRunbookNamingDescription },
    "outside-work-items": {
      name: settingsRunbookOutsideWorkItemsName,
      description: settingsRunbookOutsideWorkItemsDescription
    },
    programs: {
      name: settingsRunbookProgramsName,
      description: settingsRunbookProgramsDescription
    },
    "pull-comments": {
      name: settingsRunbookPullCommentsName,
      description: settingsRunbookPullCommentsDescription
    },
    "self-improvement": {
      name: settingsRunbookSelfImprovementName,
      description: settingsRunbookSelfImprovementDescription
    },
    sequences: {
      name: settingsRunbookSequencesName,
      description: settingsRunbookSequencesDescription
    },
    testing: {
      name: settingsRunbookTestingName,
      description: settingsRunbookTestingDescription
    }
  };
  function builtinWords(book) {
    return book.source === "builtin" && Object.hasOwn(BUILTIN_RUNBOOK_WORDS, book.id) ? BUILTIN_RUNBOOK_WORDS[book.id] : void 0;
  }
  function runbookName(book) {
    return builtinWords(book)?.name() ?? book.name;
  }
  function runbooksSummary(books) {
    const usable = books.filter((book) => !book.error);
    const on = usable.filter((book) => book.enabled).length;
    const off = usable.length - on;
    const onWords = settingsPhoneRunbooksOn({ count: on });
    return off > 0 ? settingsPhoneRunbooksOff({ on: onWords, count: off }) : onWords;
  }
  const REFERENCED_FILE_MAX_BYTES = 1024 * 1024 * 1024;
  const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
  function hasControlChars(value) {
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code < 32 || code === 127) return true;
    }
    return false;
  }
  strictObject({
    id: string().min(1).max(64),
    kind: _enum(["image"]),
    name: string().max(120),
    mimeType: _enum(IMAGE_TYPES),
    bytes: number().int().nonnegative(),
    sha256: string().length(64),
    /** The copy's path relative to the attachments folder: `<message id>/<file>`. */
    file: string().min(1).max(200)
  });
  discriminatedUnion("kind", [
    strictObject({
      kind: literal("file"),
      name: string().max(120),
      path: string().min(1).max(4096),
      bytes: number().int().nonnegative(),
      sha256: string().length(64)
    }),
    strictObject({
      kind: literal("reference"),
      name: string().max(120),
      path: string().min(1).max(4096).refine((value) => !hasControlChars(value)),
      bytes: number().int().positive().max(REFERENCED_FILE_MAX_BYTES),
      sha256: string().length(64),
      /** Display name of the computer where the file stays (e.g. "home" or a paired computer's name). */
      computer: string().min(1).max(128),
      /** Machine id (`local` or paired device id) of the computer where the file stays. */
      computerId: string().min(1).max(128).optional()
    })
  ]);
  discriminatedUnion("kind", [
    object({
      kind: literal("regular"),
      path: string().min(1).max(4096),
      bytes: number().int().nonnegative().optional(),
      sha256: string().length(64).optional()
    }),
    object({ kind: literal("no-path") }),
    /** A folder, with its path: the main message box offers it as a project (docs/composer.md, "Files"). */
    object({ kind: literal("folder"), path: string().min(1).max(4096).optional() }),
    object({ kind: literal("shortcut") }),
    object({ kind: literal("other") })
  ]);
  discriminatedUnion("kind", [
    object({
      kind: literal("image"),
      name: string().max(120),
      mimeType: _enum(IMAGE_TYPES),
      data: _instanceof(Uint8Array)
    }),
    object({
      kind: literal("text"),
      name: string().max(120),
      data: _instanceof(Uint8Array)
    }),
    /** A non-text file, or text over 5 MB / not strict UTF-8, up to 25 MB: carried as a chip. */
    object({
      kind: literal("file"),
      name: string().max(120),
      data: _instanceof(Uint8Array),
      path: string().min(1).max(4096).optional()
    }),
    /** A non-picture file over 25 MB up to 1 GB: stays on its computer and is copied later by reference. */
    object({
      kind: literal("reference"),
      name: string().max(120),
      path: string().min(1).max(4096),
      bytes: number().int().positive().max(REFERENCED_FILE_MAX_BYTES),
      sha256: string().length(64)
    }),
    /** A non-picture file over 1 GB: too large for a crewmate to copy. */
    object({ kind: literal("over-limit"), name: string().max(120) }),
    /** Legacy unsupported path fallback. */
    object({
      kind: literal("unsupported"),
      name: string().max(120),
      path: string().min(1).max(4096)
    }),
    object({ kind: literal("too-big"), name: string().max(120) }),
    object({ kind: literal("folder"), name: string().max(120) }),
    object({ kind: literal("shortcut"), name: string().max(120) }),
    object({ kind: literal("unreadable"), name: string().max(120) })
  ]);
  const sentPictureOwnerSchema = discriminatedUnion("kind", [
    strictObject({ kind: literal("ask"), id: string().min(1).max(64) }),
    strictObject({ kind: literal("card-message"), id: number().int().positive() }),
    strictObject({ kind: literal("choice"), id: number().int().positive() }),
    strictObject({ kind: literal("steer"), id: number().int().positive() })
  ]);
  const sentPictureSchema = object({
    id: string(),
    name: string(),
    mimeType: _enum(IMAGE_TYPES),
    bytes: number().int().nonnegative()
  });
  object({
    owner: sentPictureOwnerSchema,
    pictures: array(sentPictureSchema).min(1)
  });
  discriminatedUnion("state", [
    object({
      state: literal("ready"),
      mimeType: _enum(IMAGE_TYPES),
      /** The picture's bytes, base64. */
      data: string()
    }),
    object({ state: literal("gone") }),
    object({ state: literal("changed") })
  ]);
  const sentFileSchema = object({
    name: string().max(120),
    bytes: number().int().nonnegative(),
    /** Text pasted into the message box with no file name, which a view calls pasted text. */
    pasted: literal(true).optional()
  });
  const sentFilesSchema = array(sentFileSchema).min(1);
  const sentLineFields = {
    files: sentFilesSchema.optional(),
    words: string().optional()
  };
  const REPLY_EMOTES = ["nod", "salute", "tick", "tuck", "aww"];
  const FIRSTMATE_EMOTES = [
    "greet",
    "celebrate",
    "ponder",
    "confused",
    "fidget",
    ...REPLY_EMOTES
  ];
  const EMOTE_WORDS_MAX = 40;
  function emoteWords(raw) {
    const text = (raw ?? "").replace(/\s+/gu, " ").replace(new RegExp("\\p{Cc}", "gu"), "").replace(/ {2,}/g, " ").trim();
    if (!text) return { kind: "none" };
    const length = [...text].length;
    return length > EMOTE_WORDS_MAX ? { kind: "too-long", length } : { kind: "words", text };
  }
  const THROUGH_THE_COMMAND = "command";
  const throughSchema = literal(THROUGH_THE_COMMAND);
  const THROUGH_THE_VOICE = "voice";
  _enum([THROUGH_THE_COMMAND, THROUGH_THE_VOICE]);
  const lastTurnEligibilitySchema = _enum(["completed", "queued"]);
  const lastTurnReplySchema = object({
    text: string(),
    /** The turn failed or paused: the line says what went wrong, in plain words. */
    problem: boolean().optional(),
    /** Typed, never inferred from the words. Absent is unknown, and the line stays. */
    eligibility: lastTurnEligibilitySchema.optional(),
    /**
     * The captain took the message back before any turn read it, so nothing
     * answered it (docs/task-capture.md, "Taking back a message"). The window
     * words the line from this in its own language when it shows it; `text`
     * keeps the same catalog words in English for a reader that words nothing
     * itself (docs/i18n.md, "Saved facts").
     */
    withdrawn: literal(true).optional(),
    /**
     * The Firstmate's closing words as it wrote them, line breaks kept, when
     * they differ from the one-line `text`: the conversation shows them
     * (docs/composer.md "The conversation"). Absent, it shows `text`.
     */
    words: string().optional()
  });
  const lastRoundSchema = object({
    /** The captain's words; empty for a message that was only pictures. */
    you: string(),
    /**
     * The text files the message sent, by name and size (docs/composer.md,
     * "Files you sent"), with `words`. Absent from an older core.
     */
    files: sentFilesSchema.optional(),
    /**
     * With `files`: what the captain typed, without the previews `you` holds
     * for the Firstmate's reading. A view shows these words and the files.
     */
    words: string().optional(),
    /** The Firstmate's reply line, or null while none has been given. */
    reply: lastTurnReplySchema.nullable(),
    /** The message came from the captain's own command, `infinitary-axi`, not the window. */
    through: throughSchema.optional(),
    /** Spoken on a call with the first mate (docs/live-voice.md), not typed. */
    spoken: literal(true).optional(),
    /** The call's turn it was spoken in (docs/live-voice.md, "Turns"); absent from an older core. */
    callTurn: string().optional(),
    /** The message's id, which a take back names; absent from an older core. */
    askId: string().optional(),
    /**
     * When the core accepted the message, in ms since the epoch: the take-back
     * window runs from it (`TAKE_BACK_WINDOW_MS`). Absent from an older core.
     */
    sentAt: number().optional(),
    /** The captain took the message back (docs/task-capture.md, "Taking back a message"). */
    takenBack: literal(true).optional()
  });
  lastRoundSchema.extend({
    previous: lastRoundSchema.nullable().optional()
  });
  const remoteLoginAddressSchema = string().trim().min(1).max(255).regex(
    /^(?:(?:[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}@)?[A-Za-z0-9_[][A-Za-z0-9_.:%[\]-]{0,190}|ssh:\/\/(?:[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}@)?(?:[A-Za-z0-9_][A-Za-z0-9_.-]{0,190}|\[[A-Za-z0-9:.%]{2,64}\]):[1-9][0-9]{0,4})$/
  );
  const remoteLoginStageSchema = _enum([
    "reaching",
    "setting-up",
    "finding",
    "updating",
    "removing",
    "done",
    "refused"
  ]);
  const remoteLoginCopySchema = object({
    state: _enum(["preparing", "sending", "starting"]),
    sent: number().int().nonnegative().optional(),
    /** A separately downloaded file, whose total is only present when the release states it. */
    download: object({
      received: number().int().nonnegative(),
      total: number().int().positive().optional()
    }).optional()
  });
  const remoteLoginRefusalSchema = _enum([
    "key-locked",
    "agent-declined",
    "agent-not-running",
    "key-refused",
    "password-off",
    "password-wrong",
    "key-not-taken",
    "remote-login-off",
    "unreachable",
    "host-unknown",
    "host-changed",
    "other-system",
    "needs-tools",
    "sandbox-off",
    "cannot-install",
    "no-build",
    "build-unverified",
    "already-joined",
    "still-answers",
    "in-reach",
    "same-user",
    "cannot-send",
    "not-set-up",
    "busy",
    "forwarding-refused",
    "another-computer",
    "failed",
    "out-of-reach",
    "not-updatable",
    "current"
  ]);
  const backgroundStateSchema = _enum([
    "running",
    "at-login",
    "failed",
    "none",
    "unavailable",
    "unknown"
  ]);
  discriminatedUnion("firstmate", [
    strictObject({
      firstmate: literal("joined"),
      background: backgroundStateSchema,
      /**
       * It left another Firstmate first, as the home's captain agreed (`leave`):
       * how many working copies it kept for their unmerged work, and how many
       * things it could not remove.
       */
      left: strictObject({
        kept: number().int().nonnegative().max(64),
        unremoved: number().int().nonnegative().max(64)
      }).optional()
    }),
    strictObject({ firstmate: literal("updated"), background: backgroundStateSchema }),
    /**
     * The person here allows the update the home asked about before it installs
     * anything (`work update --from-home --ask`); nothing changed yet.
     */
    strictObject({ firstmate: literal("allowed") }),
    /** Its background's run stopped and started again, with nothing changed (`work restart`). */
    strictObject({ firstmate: literal("restarted") }),
    strictObject({
      firstmate: literal("removed"),
      kept: array(string().max(4096)).max(64),
      /** Kept because its work history could not be read, not known to be empty. */
      unreadable: array(string().max(4096)).max(64).optional(),
      /** What it meant to remove and could not yet. */
      unremoved: array(string().max(4096)).max(64).optional()
    }),
    strictObject({ firstmate: literal("refused"), reason: string().min(1).max(64) })
  ]);
  strictObject({
    /** The captain agreed to leave the other Firstmate that user runs work for. */
    leave: literal(true).optional(),
    /**
     * The check line the captain said was that Mac. Absent, a Mac this Mac has
     * not checked answers the question instead of signing in.
     */
    confirm: string().min(1).max(160).optional(),
    /**
     * That user's password there, typed once by the captain after the Mac did
     * not let the captain's key in (docs/devices.md, "The password, once").
     * Firstmate types it only to let its own key in, after the check line, and
     * keeps none of it.
     */
    password: string().min(1).max(1024).optional(),
    /**
     * What the add form allowed the computer (docs/devices.md, "Choosing what
     * it can do"); absent, both. The home keeps it with the link it makes there.
     */
    abilities: abilityGrantSchema.optional()
  });
  const remoteLoginPasswordQuestionSchema = strictObject({
    asks: literal("password"),
    address: string().min(1).max(255),
    user: string().min(1).max(64).optional(),
    wrong: literal(true).optional(),
    for: _enum(["install", "update"]).optional(),
    deviceId: string().min(1).max(64).optional(),
    /**
     * The update sends the password to that computer over its connection
     * (`package-install-order`), not over Remote Login: `address` is then its
     * name, which the question's words name.
     */
    connection: literal(true).optional(),
    /**
     * Sent only by an older home, asking a password again past an update's
     * save; this view's answer leaves it out.
     */
    continues: string().min(1).max(64).optional()
  });
  strictObject({
    refused: remoteLoginRefusalSchema,
    lines: array(string().max(1024)).max(4),
    /** The change there may already have happened, so nothing offers to try it again. */
    uncertain: literal(true).optional()
  });
  const remoteLoginConfirmQuestionSchema = strictObject({
    asks: literal("confirm"),
    address: string().min(1).max(255),
    line: string().min(1).max(160)
  });
  union([
    deviceViewSchema,
    strictObject({
      asks: literal("leave"),
      address: string().min(1).max(255),
      name: string().min(1).max(255).optional()
    }),
    remoteLoginConfirmQuestionSchema,
    remoteLoginPasswordQuestionSchema
  ]);
  strictObject({
    asks: literal("package-address"),
    address: remoteLoginAddressSchema.optional(),
    /** Why the address tried on its own was refused, said above it so it can be corrected. */
    lines: array(string().max(1024)).max(4).optional(),
    /**
     * The one line that updates the package there by hand, for this Mac's
     * version and that computer's package kind (`package-install-order`):
     * shown with Copy beside the address, for a computer Remote Login does
     * not reach.
     */
    line: string().min(1).max(2048).optional(),
    /**
     * `line` is a guess at Infinitary's Ubuntu package, for a computer whose
     * hello names no package kind (`DeviceView.packageLineUbuntu`). Sent
     * beside `line` alone, so the two are always shown together.
     */
    lineUbuntu: literal(true).optional()
  });
  strictObject({
    password: string().min(1).max(1024).optional(),
    address: remoteLoginAddressSchema.optional(),
    confirm: string().min(1).max(160).optional(),
    packageFallback: literal(true).optional(),
    /**
     * The view can ask that computer's password for its package and send it
     * over the connection (`package-install-order`); the home asks it only of
     * a computer that takes the package install order.
     */
    connection: literal(true).optional(),
    /**
     * Sent only by an older view, as its Update now; read as a plain update.
     */
    now: literal(true).optional(),
    /** Sent only by an older view, answering an older home's `continues`; read as a plain answer. */
    continues: string().min(1).max(64).optional()
  });
  const remoteLoginDoingSchema = _enum(["add", "update", "remove", "address"]);
  const accountHoldSchema = object({
    class: _enum(CUT_OFF_CLASSES),
    provider: string(),
    resetsAt: number().optional(),
    /** The model held for usage credits while the plan has room (`docs/quota.md`, "A hold on one model"). */
    model: string().min(1).optional(),
    /**
     * Where the account is, for a task on a computer that runs work, which
     * runs on that computer's own sign-in ("on Mac mini", "as Builder");
     * absent for this Mac's own.
     */
    where: string().optional()
  });
  const workPostureSchema = object({
    state: _enum(["active", "idle", "paused", "unknown"]),
    reason: _enum([
      "turn",
      "job",
      "checks",
      "guidance",
      "settlement",
      "timed-wait",
      "captain",
      "inactive",
      "access",
      "dependency",
      "unobserved"
    ]),
    /** Present on `access` while a typed cut-off stands on the task's account. */
    hold: accountHoldSchema.optional(),
    /**
     * A crewmate failing at its provider (docs/inbox.md): `retrying` on the
     * guidance posture while the app retries on its own, `stuck` once the same
     * refusal stopped the retry. Older views ignore it and keep the reason's words.
     */
    atProvider: _enum(["retrying", "stuck"]).optional(),
    /**
     * Beside the inactive posture: its lane is held because the app, or the
     * computer that runs work it ran on, stopped unexpectedly twice in a row
     * during its turn (docs/inbox.md, "A turn the app stops under twice").
     * Older views ignore it and read no continuing work.
     */
    crashHeld: literal(true).optional(),
    /**
     * A plan's critique runs while its card waits off the stack for it
     * (docs/delivery-rigor.md, "Critiquing a plan"), with the model it runs
     * on once known. Beside the job posture, so older views read background work.
     */
    critique: object({ model: string().min(1).optional() }).optional(),
    /** Pending batch status on the offered version; older views keep their checks look. */
    batch: _enum(["waiting", "in-batch", "paused"]).optional(),
    /**
     * The watched contribution is open with its upstream maintainers: `active`
     * while a check still runs on its version, `idle` once only they can move it.
     */
    maintainers: boolean().optional(),
    /**
     * What a card of it the captain put off waits for, when nothing nearer
     * moves it (`PutOffUntil`'s kind): `date`, `event` or the captain's `word`.
     * A put-off until another task's close reads as that task's wait instead.
     */
    putOff: _enum(["date", "event", "word"]).optional(),
    /**
     * Who outside the captain and crew holds its next move, in their own words:
     * an event put-off's integration, or the owner its crewmate declared outside.
     */
    outside: string().optional(),
    /**
     * A kept merge waits for a review the host requires (docs/forge.md, "A
     * review the host requires"): `required` an approval, `changes` a changes
     * request; `who` names the reviewers, absent when the host names no one.
     * `outside` names them too, or the host, for views that read only it.
     */
    review: object({ state: _enum(["required", "changes"]), who: string().min(1).optional() }).optional()
  });
  const usageCostSourceSchema = _enum(["listed-prices", "claude", "reported"]);
  const usageCountsSchema = object({
    input: number().optional(),
    output: number().optional(),
    cacheRead: number().optional(),
    cacheWrite: number().optional(),
    /** Reported thinking tokens, already included in output; never add to totals. */
    reasoning: number().optional(),
    cost: number().optional(),
    /** The estimate by token category, where the session priced each one apart. */
    costParts: object({
      input: number().optional(),
      output: number().optional(),
      cacheRead: number().optional(),
      cacheWrite: number().optional()
    }).optional(),
    costSource: usageCostSourceSchema.optional()
  });
  const USAGE_MEASURED_COUNTS = ["input", "output", "cacheRead", "cacheWrite"];
  const usageMeasuredSchema = array(_enum(USAGE_MEASURED_COUNTS)).optional();
  const usageRequestSchema = union([
    object({
      kind: literal("turn"),
      measured: usageMeasuredSchema,
      /** Milliseconds from the end of the conversation's previous request to this one's start. */
      pauseMs: number().optional(),
      /**
       * A turn that read its conversation again after a pause: the pause was
       * longer than the cache lifetime and the cache served under half its
       * prompt. Absent when the counts or the lifetime cannot tell.
       */
      reread: boolean().optional(),
      /**
       * Neither the model's catalog nor the app's own measurement gives a cache
       * lifetime, so the re-read was judged against
       * an assumed five minutes (`UNLISTED_CACHE_LIFETIME_MS`): a possible re-read.
       */
      assumedLifetime: literal(true).optional(),
      /** An attempt the provider failed and Pi retried; the wake stays with the retry. */
      dropped: literal(true).optional()
    }).refine((turn) => turn.reread === void 0 || turn.pauseMs !== void 0, {
      message: "a re-read names its pause"
    }).refine((turn) => turn.assumedLifetime === void 0 || turn.reread !== void 0, {
      message: "an assumed lifetime judges a re-read"
    }),
    object({ kind: _enum(["summary", "warm"]), measured: usageMeasuredSchema })
  ]);
  const CACHE_LIFETIMES = ["1h", "5m"];
  const usageSchema = usageCountsSchema.extend({
    /** Set by the Pi session for each of its requests; Claude's usage leaves it out. */
    request: usageRequestSchema.optional(),
    /**
     * The lifetime of the conversation's newest cache write as of this
     * reading's newest main request (`CACHE_LIFETIMES`), where the session
     * read the split; absent when nothing said it. Claude's usage sets it.
     */
    cacheLifetime: _enum(CACHE_LIFETIMES).optional(),
    /**
     * The reasoning level the request ran at, as a card's model chip reads it
     * (`replyEffort`): the level the provider adapter sent, `off` where it
     * switched thinking off or the model has none, `default` where the model
     * keeps its own. Absent where the session cannot tell; Pi and Claude sessions set it.
     */
    effort: reasoningSchema.shape.level.optional(),
    /**
     * The provider the usage report names for a custom connection's model
     * (`reportedProviderName`): the name the person stated, else its protocol's.
     * Absent for every other provider, which the report names by its own id.
     */
    providerName: string().max(64).optional(),
    /**
     * Each model that served the turn, with its own share, when the session
     * names them (Claude does: a turn can call several). The counts above are
     * their sum.
     */
    models: array(usageCountsSchema.extend({ model: string().min(1) })).optional(),
    /**
     * Each model request's own counts, when one event carries several (a
     * summary Pi made in two calls). The counts above stay Pi's combined
     * result, one record as Settings counts it; Observe counts each request.
     */
    requests: array(usageCountsSchema.extend({ measured: usageMeasuredSchema })).optional(),
    /**
     * The counts the provider measured for a record with no request kind: a
     * failed request it measured nothing for keeps its record, measuring none.
     */
    measured: usageMeasuredSchema
  });
  const observedSchema = usageSchema.optional();
  const cutOffSchema = object({
    class: _enum(CUT_OFF_CLASSES),
    resetsAt: number().optional(),
    /** The model a refusal for usage credits held, where the plan's allowance did not (`docs/quota.md`, "A hold on one model"). */
    model: string().min(1).optional(),
    /** The model group whose own spent limit holds `model`, as the provider names it (`model-hold-limits.md`). */
    limit: string().min(1).optional()
  });
  const taskStatusSchema = _enum(["completed", "cancelled", "failed"]);
  const feedRunSchema = object({ id: string(), withdrawn: boolean().optional() });
  const turnFailedSchema = object({
    type: literal("turn_failed"),
    taskId: string(),
    error: string(),
    /**
     * The typed cut-off behind the failure, when the backend reported one
     * in its own fields (docs/quota.md "Typed cut-offs"). Absent on an
     * ordinary failure, and on every failure from a backend that reports
     * prose only.
     */
    cutOff: cutOffSchema.optional(),
    /** The backend exhausted its own context-length recovery. */
    contextOverflow: literal(true).optional(),
    /**
     * The model refused the conversation (the API's `stop_reason`
     * `refusal`), with the provider's category when it named one. Absent
     * from a backend that reports prose only, and on an older side.
     */
    refused: object({ category: string().optional() }).optional(),
    /**
     * The server's own reason for a request it refused, as a custom
     * connection's guarded transport kept it: one cleaned line, cut, never a
     * secret (docs/custom-api.md, "P1: guarded transport"). It rides beside
     * `error`, never in it. Absent from every other backend, and on an older side.
     */
    serverReason: string().optional(),
    /**
     * A Claude Code policy left the client in neither permission bypass nor
     * auto mode, so a crewmate's commands and edits would each wait for a yes
     * nobody can give: the turn stopped before its work (docs/claude-client.md, "A
     * policy that turns bypass off"). Absent on an older side.
     */
    bypassWithheld: literal(true).optional(),
    /**
     * The computer that ran the turn stopped or crashed before it ended, as
     * the home's own quit cuts one: no provider failed it, so its messages go
     * again with their attempt given back (`InboxStore.releaseCut`). Set by
     * the home on a conversation held on another computer (`cut-turn.md`).
     */
    cut: literal(true).optional(),
    /**
     * Beside `cut`: the computer stopped without its stop, a crash, a kill or
     * a power loss, rather than a stop, quit or update (`unexpected-end.md`).
     * Two in a row while one lane's turn runs hold that lane
     * (`InboxStore.releaseCut`).
     */
    unexpected: literal(true).optional(),
    /**
     * The Firstmate's seat paused on this cut-off: its pause line and card
     * speak for the failure. Absent when the cut-off paused nothing (a
     * spent allowance with no known reset), which is an ordinary failure.
     */
    paused: boolean().optional(),
    crewmate: string().optional(),
    title: string().optional()
  });
  discriminatedUnion("type", [
    object({
      type: literal("task_started"),
      taskId: string(),
      title: string(),
      machineId: string(),
      crewmate: string()
    }),
    object({ type: literal("assistant_delta"), taskId: string(), text: string() }),
    object({ type: literal("thinking_delta"), taskId: string(), text: string() }),
    object({
      type: literal("tool_start"),
      taskId: string(),
      callId: string(),
      toolName: string()
    }),
    object({
      type: literal("tool_end"),
      taskId: string(),
      callId: string(),
      toolName: string(),
      isError: boolean(),
      /** Usage reported by model-powered tool work, separate from a conversational turn. */
      usage: usageSchema.optional(),
      observed: observedSchema
    }),
    object({
      type: literal("turn_end"),
      taskId: string(),
      usage: usageSchema.optional(),
      observed: observedSchema
    }),
    /**
     * A turn that ended in a provider error (Pi resolves these instead of
     * throwing, so without this event the failure would be invisible). The
     * supervisor enriches crewmate ones with the crewmate name and task title.
     */
    turnFailedSchema,
    object({
      type: literal("task_finished"),
      taskId: string(),
      status: taskStatusSchema,
      error: string().optional(),
      title: string().optional()
    }),
    object({
      type: literal("task_report"),
      taskId: string(),
      title: string(),
      crewmate: string(),
      /** First sentence of the report, capped, for the feed line. */
      summary: string().optional()
    }),
    /** A finished task's branch was merged locally (Q5, forge-agnostic). */
    object({
      type: literal("task_landed"),
      taskId: string(),
      title: string(),
      mode: _enum(["fast-forward", "merge"])
    }),
    object({ type: literal("auth_reconnect_required"), providerId: string() }),
    /** The fleet changed (agent-operated); display surfaces refresh on these. */
    object({
      type: literal("repo_setup"),
      actor: _enum(["captain", "firstmate"]).optional(),
      repoId: string(),
      name: string(),
      path: string(),
      kind: repoSetupKindSchema,
      /** The project it joined, by name, when that project holds another repository (INF-4220). */
      project: string().optional()
    }),
    object({
      type: literal("repo_configured"),
      /** Exact name, folder or approved address change, when one changed. */
      description: string().optional(),
      /**
       * The line as a fact, worded where it is shown, when the app itself
       * started or ended the project's no-checks record; `description` is its
       * English (docs/i18n.md, "Saved facts").
       */
      said: saidSchema.optional(),
      actor: _enum(["captain", "firstmate"]).optional(),
      /** The panel the captain changed it in, by its title (docs/ui-plugins.md, "Changing settings"). */
      panel: string().optional(),
      /**
       * That title as a saved fact, for one of the app's own panels, so the line names
       * the panel in its reader's language (docs/i18n.md, "Saved facts"); `panel` is its English.
       */
      panelSaid: saidPartSchema.optional(),
      repoId: string(),
      name: string(),
      delivery: repoDeliverySchema,
      autonomy: boolean(),
      /** The standing rigor the repository now declares; null = derived (phase 3). */
      rigor: rigorSchema.nullable()
    }),
    object({
      type: literal("repo_unregistered"),
      actor: _enum(["captain", "firstmate"]).optional(),
      repoId: string(),
      name: string()
    }),
    /**
     * A project's batch changed (docs/forge.md, "Batches of your own"): the
     * changes in line, the open batch or its hold; or the default branch moved
     * past a settings change waiting for Apply (docs/project-files.md,
     * "Settings"), so the commit Apply takes moved. Settings reads the project
     * again; no feed line.
     */
    object({
      type: literal("repo_batch"),
      repoId: string()
    }),
    /**
     * A project's open batch's checks reading or waiting-line practice snapshot
     * read differently, or went with the batch (docs/forge.md, "The Batches panel"):
     * the Batches panel reads it again; no feed line. Both readings are kept in
     * memory, never on the record.
     */
    object({
      type: literal("batch_checks"),
      repoId: string()
    }),
    /**
     * Your asks moved with no board push saying so (docs/task-board.md, "Your
     * asks"): a release fact came in, or the home caught up after a burst of
     * board moves. A board showing Your asks reads it again; no feed line.
     */
    object({
      type: literal("task_asks"),
      seq: number()
    }),
    /**
     * Which runbooks are on may have changed: a switch, a copy, an added or
     * removed runbook, or a built-in turned back on for an offer in use
     * (docs/runbooks.md, "Panels"). A window reads the runbooks again for the
     * panels a built-in runbook shows; no feed line.
     */
    object({
      type: literal("runbooks_changed")
    }),
    /**
     * A project's Runs on changed (docs/helper.md, "Runs on"): where its next
     * task starts, a computer that runs work by its id or null for this Mac.
     * `text` is the whole feed line, in the design skill's words.
     */
    object({
      type: literal("repo_runs_on"),
      actor: _enum(["captain", "firstmate"]).optional(),
      /** The panel the captain changed it in, by its title (docs/ui-plugins.md, "Changing settings"). */
      panel: string().optional(),
      /**
       * That title as a saved fact, for one of the app's own panels, so the line names
       * the panel in its reader's language (docs/i18n.md, "Saved facts"); `panel` is its English.
       */
      panelSaid: saidPartSchema.optional(),
      repoId: string(),
      name: string(),
      runsOn: string().nullable(),
      text: string(),
      /** The line as a fact, worded where it is shown; `text` is its English (docs/i18n.md, "Saved facts"). */
      said: saidSchema.optional()
    }),
    /**
     * A device used its link and is on the home's list (docs/devices.md).
     * `name` is the device's own words, drawn as text; nothing of the link
     * rides it. A computer that runs work adds the macOS user it runs as,
     * whether it is another user on this Mac, and what it said it has there.
     * `again`: a device already on the list used the link to find this Mac
     * where it is now, and stays as it was (docs/devices.md, "Finding the
     * home again").
     */
    object({
      type: literal("device_joined"),
      deviceId: string(),
      name: string(),
      kind: deviceKindSchema,
      user: string().optional(),
      onThisMac: boolean().optional(),
      found: foundToolsSchema.optional(),
      again: boolean().optional(),
      /** Where it reached this computer, when the socket says. */
      reachedOn: _enum(["local", "private"]).optional(),
      /**
       * The one switch a computer with both parts joined with alone, when its
       * link's add form turned the other off (docs/devices.md, "Choosing what
       * it can do").
       */
      can: deviceAbilitySchema.optional()
    }),
    /**
     * A step of adding a Mac by its address, updating Firstmate there, or
     * removing what Firstmate set up there, over Remote Login (docs/devices.md,
     * "Adding a computer by its address"). `text` is the whole feed line, in the
     * design skill's words; a refusal is two of them, each `warn`. `stage`
     * and `deviceId` are typed facts Settings -> Devices follows; nothing of a
     * link rides it.
     */
    object({
      type: literal("device_setup"),
      address: string(),
      doing: remoteLoginDoingSchema,
      stage: remoteLoginStageSchema,
      /** The other Mac's own name, once the home heard it. */
      name: string().optional(),
      deviceId: string().optional(),
      text: string(),
      tone: _enum(["info", "warn"]),
      /** The line as a saved fact, worded in each reader's language (docs/i18n.md, "Saved facts"); `text` is its English. */
      said: saidSchema.optional(),
      /** How far the copy of Firstmate has gone there, while it is set up or found again. */
      copy: remoteLoginCopySchema.optional(),
      /**
       * The run of lines this one belongs to (`feedRunSchema`): each later
       * count of the copy sent so far rewrites the line before it.
       */
      run: feedRunSchema.optional()
    }),
    /**
     * A change in this Mac's own SSH connection to a computer it added by its
     * address, said once (docs/devices.md, "Through the home's SSH"): it
     * stopped trying until Try again, came back after that, the work there
     * could not start, or this Mac gave up removing what it set up on one it
     * removed. Nothing secret rides it.
     */
    object({
      type: literal("device_connection"),
      deviceId: string(),
      name: string(),
      state: _enum(["stopped", "connected", "not-started", "gave-up"]),
      text: string(),
      tone: _enum(["info", "warn"])
    }),
    /**
     * One step of updating Firstmate on a computer that runs work over the
     * connection (docs/devices.md, "Updating over the connection"): what the
     * feed says, and each refusal's two `warn` lines. Nothing secret rides it.
     */
    object({
      type: literal("device_update"),
      deviceId: string(),
      name: string(),
      stage: _enum(["updating", "done", "refused"]),
      text: string(),
      tone: _enum(["info", "warn"]),
      /** The line as a saved fact, worded in each reader's language (docs/i18n.md, "Saved facts"); `text` is its English. */
      said: saidSchema.optional(),
      /**
       * How far Firstmate has gone there (docs/devices.md, "Downloading over
       * the connection"): its download's count, this computer's send's, or
       * starting it again.
       */
      copy: remoteLoginCopySchema.optional(),
      /** The run of lines this one belongs to (`feedRunSchema`): each later count rewrites the line before it. */
      run: feedRunSchema.optional()
    }),
    /**
     * A device's person chose Leave on it, and it is off the home's list
     * (docs/devices.md, "Leave"). `name` is the device's own words.
     */
    object({
      type: literal("device_left"),
      deviceId: string(),
      name: string(),
      kind: deviceKindSchema
    }),
    /**
     * The captain turned one of a computer's switches (docs/devices.md, "What a
     * computer can do"): Can control your first mate or Can take work.
     * `changedOn` names the computer whose window turned it, when that is not
     * the first mate's own.
     */
    object({
      type: literal("device_ability"),
      deviceId: string(),
      name: string(),
      ability: deviceAbilitySchema,
      on: boolean(),
      changedOn: string().optional()
    }),
    /**
     * The captain turned a computer's System resource scheduler on or off
     * (docs/heavy-runs.md, "When the scheduler is off"). `deviceId` is absent
     * for the first mate's own computer; `changedOn` names the computer whose
     * window turned it, when that is not the first mate's own.
     */
    object({
      type: literal("device_scheduler"),
      deviceId: string().optional(),
      name: string(),
      on: boolean(),
      changedOn: string().optional()
    }),
    /**
     * A paired computer out of reach when Infinitary was reset came back and
     * heard it was removed, or stayed out of reach for the 30 days the reset
     * waits (docs/reset.md, "Computers out of reach"). `name` is how the old
     * first mate's list named it.
     */
    object({
      type: literal("device_reset_removal"),
      deviceId: string(),
      name: string(),
      outcome: _enum(["removed", "stayed"])
    }),
    /**
     * A computer that runs work signed in to one of its own subscriptions
     * (docs/helper.md, "Its own sign-ins"). `who` is how the home names it -
     * its own name, or the macOS user it runs as here - and `provider` the
     * subscription's name; nothing the captain typed rides it.
     */
    object({
      type: literal("device_signed_in"),
      deviceId: string(),
      who: string(),
      provider: string()
    }),
    /**
     * The captain signed a computer that runs work out of one of its own
     * subscriptions (Disconnect). For Claude, `login` is what became of that
     * computer's own Claude login: signed out when Firstmate made it there
     * from a pasted code, kept when it did not; absent when the computer did
     * not say.
     */
    object({
      type: literal("device_signed_out"),
      deviceId: string(),
      who: string(),
      provider: string(),
      login: machineLoginOutcomeSchema.optional()
    }),
    /**
     * A short FYI line from the Firstmate agent for the activity feed. One
     * that names its task is a row on that task's record, which the feed
     * reads back (docs/task-record.md, "What Activity holds"), so it never
     * reaches a client as itself.
     */
    object({
      type: literal("firstmate_note"),
      text: string(),
      taskId: string().optional(),
      /** A task-less host notice may carry a physical warning; older views still receive its text. */
      tone: _enum(["info", "warn"]).optional(),
      /** The note as a fact, worded where it is shown; `text` is its English (docs/i18n.md, "Saved facts"). */
      said: saidSchema.optional()
    }),
    /**
     * A character reaction, drained by the character renderer: one the
     * Firstmate wrote as an emote mark in its words, or a reply emote the host
     * fired for a captain turn's steer (nod), note (tuck) or personalize
     * (tick). A mark carries no words; `text` is only on a reply the host
     * fired, the app's own words (`AUTOMATIC_EMOTE_WORDS`) already clean by
     * the shared rule (`emoteWords`), marked `automatic`. The
     * window shows them only as the turn's reply line, which the core chooses
     * and sends as `firstmate_reply`.
     */
    object({
      type: literal("firstmate_emote"),
      emote: _enum(FIRSTMATE_EMOTES),
      text: string().refine((text) => {
        const words = emoteWords(text);
        return words.kind === "words" && words.text === text;
      }, "emote words must be clean and at most EMOTE_WORDS_MAX characters").optional(),
      automatic: literal(true).optional()
    }),
    /**
     * A durable note was written (create/revise/retire/restore). The text is
     * the feed body after "noted - "; the word memory never reaches the UI.
     */
    object({ type: literal("memory_noted"), text: string() }),
    /**
     * The Firstmate applied a preference on the captain's word (talk-to-
     * personalize Step 1: theme, a panel's rail or visibility, a surface
     * removed). One feed line, never a card; the
     * text is the whole line. Catalog actions stamp their actor; older events
     * without one retain the Firstmate personalization wording.
     */
    object({
      type: literal("personalized"),
      text: string(),
      actor: _enum(["captain", "firstmate"]).optional(),
      /** The panel the captain changed it in, by its title (docs/ui-plugins.md, "Changing settings"). */
      panel: string().optional(),
      /**
       * That title as a saved fact, for one of the app's own panels, so the line names
       * the panel in its reader's language (docs/i18n.md, "Saved facts"); `panel` is its English.
       */
      panelSaid: saidPartSchema.optional(),
      /**
       * The whole line as a fact, its lead included (`doneSaid` on the
       * action), worded where it is shown (docs/i18n.md, "Saved facts");
       * `text` stays the action's English words without the lead.
       */
      said: saidSchema.optional(),
      /**
       * The captain's settled run this line belongs to (docs/orchestrator-contract.md,
       * "Settled runs"): a later step of the same run rewrites the run's line
       * in place while it is still Activity's newest, and `withdrawn` takes
       * the line away because the run came back where it started.
       */
      run: feedRunSchema.optional()
    }),
    /**
     * A closed card was brought forward as a read-only past card (FI3-579
     * piece 4, `inf:cards:show-past`). The shell opens its held entry; nothing
     * is stored and no card is raised.
     */
    object({ type: literal("past_card_shown"), cardId: string() }),
    /**
     * A card still on the stack was brought to its front (What's new,
     * `inf:release-notes:show`). The shell shows it; nothing is stored.
     */
    object({ type: literal("open_card_shown"), cardId: string() }),
    /**
     * The first mate opened a task's record in the captain's window
     * (`show-task`, `inf:tasks:show`). The shell opens it; nothing is stored.
     * A window from before ignores a type it does not know.
     */
    object({ type: literal("task_record_shown"), taskId: string() }),
    /**
     * The first mate opened Settings in the captain's window on a section and
     * what it shows (`show-settings`, `inf:settings:show`), as a panel's
     * `point.openSettings` does. Nothing is stored.
     */
    object({
      type: literal("settings_shown"),
      section: string(),
      item: string().optional()
    }),
    /**
     * A task's own browser changed for the captain (docs/task-browser.md, "The
     * view"): it opened, moved, acted or stopped. Per-task invalidation for
     * `tasks.detail`, which carries its fact; nothing is stored or shown.
     */
    object({ type: literal("task_browser"), taskId: string() }),
    /**
     * A write changed knowledge (docs/knowledge.md, "The browser"), or the
     * purge cleared it. Invalidation for the browser's reads; nothing is
     * stored or shown, and only an alpha or development build sends it.
     */
    object({ type: literal("knowledge_changed") }),
    /** The captain submitted a home-input turn (text and/or images). */
    object({
      type: literal("user_turn"),
      text: string(),
      /** Sent from the captain's own command, `infinitary-axi`, not the window. */
      through: throughSchema.optional(),
      /** Spoken on a call with the first mate (docs/live-voice.md), not typed. */
      spoken: literal(true).optional(),
      /** The call's turn it was spoken in (docs/live-voice.md, "Turns"). Absent from an older core. */
      callTurn: string().optional(),
      /** The message's id, which a take back names (src/shared/lastTurn.ts). Absent from an older core. */
      askId: string().optional(),
      /** When the core accepted the message, in ms since the epoch. Absent from an older core. */
      sentAt: number().optional(),
      /**
       * The text files it sent and the captain's own words, as the last turn
       * reads them back (`LastTurn`'s `files` and `words`); `text` names the
       * files for a view that draws no row. Absent from an older core.
       */
      ...sentLineFields
    }),
    /**
     * The Firstmate's reply line to the captain's last message, sent as the
     * turn that read it ends and before its busy signal falls (src/shared/
     * lastTurn.ts, docs/composer.md "The last turn"); the same line is kept
     * beside the message for the next launch.
     */
    object({
      type: literal("firstmate_reply"),
      text: string(),
      problem: boolean().optional(),
      /** Typed completion: absent is unknown, and the line stays. */
      eligibility: lastTurnEligibilitySchema.optional(),
      /** The closing words as written, when they differ from `text` (src/shared/lastTurn.ts). */
      words: string().optional(),
      /** Taken back before any turn read it (src/shared/lastTurn.ts). */
      withdrawn: literal(true).optional(),
      /**
       * The message the line stands beside: the newest, or one the captain
       * took back, whose undo the turn did or no turn read (docs/task-capture.md,
       * "Taking back a message"). Absent from an older core, and the line is the newest's.
       */
      askId: string().optional()
    }),
    /**
     * The Firstmate's words so far in the running model request of the turn
     * that read the captain's newest message, emote marks taken out, each
     * time more arrive (docs/composer.md "The last turn"). `text` is the
     * whole of them, so a view that missed one draws the next whole. The
     * reply line (`firstmate_reply`) replaces them when the turn ends; a view
     * draws them only beside the message `askId` names, and never keeps them.
     */
    object({
      type: literal("firstmate_writing"),
      askId: string(),
      text: string()
    }),
    /**
     * A task record changed (task-system P3): per-task invalidation for
     * `tasks.detail`. `seq` is the board sequence the change committed
     * under, the same one the next board push carries (`inf:tasks` first and
     * after rows vanish, `inf:tasks:delta` otherwise). Emitted after
     * the commit, never from memory.
     */
    object({
      type: literal("task_changed"),
      taskId: string(),
      key: string(),
      kind: _enum(["work", "question", "decision", "operation"]),
      status: _enum(["open", "active", "done", "dropped"]),
      /**
       * The status the record carried before this change, as the emitter
       * last saw it; null for a row it had not seen. A status transition is
       * `from !== status` - the one thing a reaction (the character's emote,
       * P5) may key on, so a later write on a closed row never re-fires it.
       */
      from: _enum(["open", "active", "done", "dropped"]).nullable(),
      activity: _enum(["starting", "running", "idle", "interrupted"]).nullable(),
      workPosture: workPostureSchema.optional(),
      /**
       * A work task's served slot as the board reads it (`TaskView.tier`),
       * so the crew orbit can paint the crewmate's solid; null when it never
       * routed. Absent on a non-work row.
       */
      tier: slotSchema.nullable().optional(),
      /** Builder id only for a host-commissioned review; null on other work. */
      reviewOf: string().nullable().optional(),
      /** Actual task placement, not the project's current Runs on. */
      executionDeviceId: string().nullable().optional(),
      /**
       * A work task's project, so the crew stage grouped by project seats a
       * starting crewmate before the board, pushed later, names it. Absent from
       * an older core, and on a non-work row.
       */
      projectId: string().optional(),
      closedReason: _enum([
        "landed",
        "merged",
        "released",
        "answered",
        "settled",
        "finished",
        "cancelled",
        "discarded",
        "failed",
        "superseded"
      ]).nullable(),
      seq: number()
    }),
    /**
     * A timeline event landed on a task (task-system P3): the feed's source.
     * `text` is the feed-ready line the core authored from the event and its
     * record (src/core/tasks/taskFeed.ts), `feed` whether it belongs in the
     * global feed (a crewmate's own progress notes do not).
     */
    object({
      type: literal("task_event"),
      taskId: string(),
      key: string(),
      kind: string(),
      text: string(),
      at: number(),
      feed: boolean(),
      /**
       * Something sent reached the crewmate: words entered its turn, its turn
       * was stopped, its task closed under it or was edited (INF-759). The
       * center draws one spark out to it then. An announcement of its own,
       * never on a recorded event: `kind` is `reached`, `text` is empty and
       * `feed` false. Absent on every timeline event.
       */
      reached: literal(true).optional(),
      /** A feed line's fact, worded where it is shown; `text` is its English (docs/i18n.md, "Saved facts"). */
      said: saidSchema.optional()
    }),
    /**
     * The Firstmate agent's own busy state (drives the thinking phase), and
     * whether it is shortening its conversation now (the character's cinch);
     * absent means not.
     */
    object({
      type: literal("firstmate_state"),
      busy: boolean(),
      folding: boolean().optional()
    }),
    /** Live crew strip counts: runtimes plus queued work. */
    object({
      type: literal("crew_counts"),
      working: number(),
      idle: number(),
      queued: number()
    })
  ]);
  object({
    working: number(),
    idle: number(),
    queued: number()
  });
  const USAGE_PERIODS = ["7d", "30d", "all"];
  const usagePeriodSchema = _enum(USAGE_PERIODS);
  const USAGE_SCOPES = ["all", "task", "firstmate", "other"];
  const usageScopeSchema = _enum(USAGE_SCOPES);
  const usageQuerySchema = strictObject({
    period: usagePeriodSchema,
    scope: usageScopeSchema
  });
  _enum(["tokens", "usd"]);
  const categoriesSchema = (value) => object({ input: value, output: value, cacheRead: value, cacheWrite: value });
  const usageAmountSchema = object({
    tokens: categoriesSchema(number()),
    records: number(),
    /** Records that reported any token count. */
    counted: number(),
    /** Records reporting each token category; absent on older homes, never inferred from counted. */
    tokenReported: categoriesSchema(number()).optional(),
    cost: number().nullable(),
    /** Records with a price. */
    priced: number(),
    /** The estimate by category over the priced records that split it, null where none did. */
    costParts: categoriesSchema(number().nullable()),
    /** Priced records whose estimate is split by category. */
    split: number()
  });
  const usagePlaceSchema = object({
    kind: _enum(["task", "firstmate", "other"]),
    /** The task's key, title and project; null for the Firstmate and other work. */
    task: object({ key: string(), title: string(), project: string().nullable() }).nullable(),
    amount: usageAmountSchema
  });
  const USAGE_WORK_KINDS = [
    "plan",
    "research",
    "retrieval",
    "reproduce",
    "implement",
    "fix",
    "chore",
    "review",
    "operation"
  ];
  const usageWorkKindSchema = _enum(USAGE_WORK_KINDS);
  const usageProjectSchema = object({
    /** Null when the record no longer has the task's project. */
    project: object({ id: string(), name: string() }).nullable(),
    amount: usageAmountSchema,
    /** Each kind once; together they are the subtotal, never added to it. */
    kinds: array(object({ kind: usageWorkKindSchema.nullable(), amount: usageAmountSchema }))
  });
  const usageWhereSchema = object({
    firstmate: usageAmountSchema,
    projects: array(usageProjectSchema),
    other: usageAmountSchema
  });
  const usageAttributionSchema = _enum(["served", "requested", "recorded"]);
  const usagePriceSourceSchema = union([usageCostSourceSchema, literal("unrecorded")]);
  const usageModelSchema = object({
    /** Stable identity: the provider and model as recorded. */
    id: string(),
    provider: string().nullable(),
    providerName: string().nullable(),
    model: string().nullable(),
    /** The model by the name every surface gives it, or its id; null when none was recorded. */
    name: string().nullable(),
    attribution: usageAttributionSchema,
    priceSources: array(usagePriceSourceSchema),
    amount: usageAmountSchema,
    /** The work it served: the Firstmate, other work, and its largest tasks. */
    places: array(usagePlaceSchema),
    /** Its work, by project and kind, over this model's records alone. */
    where: usageWhereSchema
  });
  const usageDaySchema = object({
    /** The local calendar date, YYYY-MM-DD. */
    date: string(),
    amount: usageAmountSchema
  });
  object({
    query: usageQuerySchema,
    /** The first local day the period covers; null for all time with nothing recorded. */
    since: number().nullable(),
    /** When the summary was read: today is partial until it ends. */
    at: number(),
    total: usageAmountSchema,
    /** Every local day of the period, oldest first, today last. */
    days: array(usageDaySchema),
    models: array(usageModelSchema),
    /**
     * The Firstmate, other work, and the largest tasks by tokens and by
     * estimate, so either unit can name its own three largest.
     */
    places: array(usagePlaceSchema),
    where: usageWhereSchema,
    /** Tasks finished in the period and kind of work. */
    finished: number(),
    /** Tasks finished across all retained history, for the milestones. */
    finishedEver: number()
  });
  const usageReportingRefusalReasonSchema = _enum([
    "unreachable",
    "secure-connection",
    "refused"
  ]);
  object({
    host: string().nullable(),
    claudeOnly: literal(true).optional(),
    managed: literal(true).optional(),
    refusal: object({ host: string(), reason: usageReportingRefusalReasonSchema }).optional(),
    /** The host of the reporting connection the person added, which gets every model's work. */
    connection: string().optional(),
    /** Why that connection's last send did not get through, until one does or it is saved again. */
    connectionRefusal: usageReportingRefusalReasonSchema.optional()
  });
  const USAGE_TASKS_MAX = 5e3;
  const usageTaskSortSchema = _enum(["newest", "highest-cost"]);
  const usageTasksQuerySchema = strictObject({
    period: usagePeriodSchema,
    scope: usageScopeSchema,
    limit: number().int().min(1).max(USAGE_TASKS_MAX),
    sort: usageTaskSortSchema.optional()
  });
  const usageTaskSchema = object({
    task: object({ key: string(), title: string(), project: string().nullable() }),
    /** When the task was created: the list's order, newest first. */
    createdAt: number(),
    amount: usageAmountSchema,
    reported: categoriesSchema(number()),
    costReported: categoriesSchema(number())
  });
  object({
    query: usageTasksQuerySchema,
    /** The ordered tasks with recorded usage in the period and work, at most `limit`. */
    tasks: array(usageTaskSchema),
    /** How many tasks have recorded usage in the period and work. */
    matching: number()
  });
  const usageTaskCostsQuerySchema = strictObject({ period: usagePeriodSchema });
  const usageTaskCostSchema = object({
    /** When it closed done: where it falls on the chart. */
    closedAt: number(),
    /** Null when the record no longer has the task's project. */
    project: object({ id: string(), name: string() }).nullable(),
    /** Its saved kind; null for none, `unclear` or one the list does not know. Never `review`. */
    kind: usageWorkKindSchema.nullable(),
    /** Tokens it and its reviews recorded; null when no record reported any. */
    tokens: number().nullable(),
    /** Its and its reviews' known estimate in USD; null when nothing was priced. */
    cost: number().nullable()
  });
  object({
    query: usageTaskCostsQuerySchema,
    /** The period's first moment; null for all time with nothing finished. */
    since: number().nullable(),
    /** When it was read: the chart's last point. */
    at: number(),
    /** Finished tasks from one window before `since`, oldest closed first. */
    tasks: array(usageTaskCostSchema)
  });
  function usageTokens(amount) {
    const { input, output, cacheRead, cacheWrite } = amount.tokens;
    return input + output + cacheRead + cacheWrite;
  }
  function usageValue(amount, unit) {
    if (unit === "usd") return amount.cost;
    return amount.counted > 0 ? usageTokens(amount) : null;
  }
  const USAGE_MILESTONES = [1, 10, 25, 50];
  function usageMilestone(finished) {
    const reached = [...USAGE_MILESTONES].reverse().find((stop) => finished >= stop) ?? null;
    const next = USAGE_MILESTONES.find((stop) => finished < stop) ?? null;
    return { reached, next };
  }
  const PROJECT_DELIVERY_WORDS = {
    "direct-pr": "pull requests",
    "queue-pr": "batched pull requests",
    "local-only": "local merge"
  };
  const AUTONOMY_WORDS = {
    putsInItself: "Merges on its own",
    asksFirst: "Asks first"
  };
  const AUTONOMY_SWITCH_NAME = "Ask before merging";
  const RIGOR_WORDS = {
    quick: "Quick",
    standard: "Default",
    reviewed: "Careful"
  };
  const RIGOR_LABELS = {
    get quick() {
      return feedCareQuick();
    },
    get standard() {
      return feedCareStandard();
    },
    get reviewed() {
      return feedCareReviewed();
    }
  };
  const PAY_PER_USE_PROVIDERS = ["openrouter", BEDROCK_PROVIDER_ID];
  const rowSaysMonth = (account) => PAY_PER_USE_PROVIDERS.includes(account.providerId) && !account.allowanceReader;
  const dollars$1 = (cost) => formatUsd(cost, cost > 0 && cost < 0.01 ? Math.min(6, 1 - Math.floor(Math.log10(cost))) : 2);
  function spendParts(row, unpricedModels = []) {
    const parts = [];
    if (!row || row.records === 0) parts.push(settingsSpendNothing());
    else {
      parts.push(
        row.cost === null ? settingsSpendNoEstimate() : settingsSpendMonth({ amount: dollars$1(row.cost) })
      );
      if (row.unpriced > 0) parts.push(settingsSpendNoPrice({ count: row.unpriced }));
      if (row.uncounted > 0) parts.push(settingsSpendNoCounts({ count: row.uncounted }));
    }
    const [only] = unpricedModels;
    if (unpricedModels.length === 1 && only) parts.push(settingsSpendModelNoPrice({ model: only }));
    else if (unpricedModels.length > 1)
      parts.push(settingsSpendModelsNoPrice({ count: unpricedModels.length }));
    return parts;
  }
  function orderedAccounts(accounts, providers) {
    const order2 = new Map(providers.map((provider, index) => [provider.id, index]));
    const place = (account) => order2.get(account.providerId) ?? Number.MAX_SAFE_INTEGER;
    return [...accounts].sort((a, b) => place(a) - place(b) || a.createdAt - b.createdAt);
  }
  const PACE_TONES = {
    ahead: "warn",
    on_pace: "accent",
    behind: "ok",
    unknown: "idle"
  };
  function quotaMicroMeterLook(meter) {
    const { percentRemaining, pace = "unknown", clockPercent, stale = false } = meter;
    const known = typeof percentRemaining === "number";
    const low = known && percentRemaining <= 10;
    return {
      fill: known ? Math.max(0, Math.min(100, percentRemaining)) : 0,
      bar: stale ? "idle" : low ? "danger" : PACE_TONES[pace],
      figure: stale || !known ? "fg-3" : percentRemaining < 20 ? "danger" : percentRemaining < 50 ? "warn" : "fg-1",
      text: known ? `${Math.round(percentRemaining)}%` : "–",
      ...typeof clockPercent === "number" ? { clock: Math.max(0, Math.min(100, clockPercent)) } : {}
    };
  }
  const PACE_DEADBAND = 1;
  const EARLY_ELAPSED_PERCENT = 10;
  const SPEND_PRIORITY_CLAMP = 100;
  function windowSignals(window, nowMs) {
    const remaining = window.percentRemaining;
    if (window.resetsAtMs === void 0) {
      if (remaining !== void 0 && remaining >= 100) return { kind: "untriggered" };
      return { kind: "unmeasurable" };
    }
    if (remaining === void 0) return { kind: "unmeasurable" };
    const cycleSeconds = window.startsAtMs !== void 0 && window.resetsAtMs > window.startsAtMs ? (window.resetsAtMs - window.startsAtMs) / 1e3 : window.windowSeconds;
    if (!cycleSeconds || cycleSeconds <= 0) return { kind: "unmeasurable" };
    const remainingSeconds = (window.resetsAtMs - nowMs) / 1e3;
    if (remainingSeconds <= 0) return { kind: "unmeasurable" };
    const timeRemainingPercent = Math.min(100, 100 * remainingSeconds / cycleSeconds);
    const elapsedPercent = 100 - timeRemainingPercent;
    const used = 100 - remaining;
    let burnMultiple;
    if (elapsedPercent > 0) {
      burnMultiple = Math.max(0, used) / elapsedPercent;
    } else if (used <= 0) {
      burnMultiple = 0;
    } else {
      return { kind: "unmeasurable" };
    }
    const reservePercentPoints = remaining - timeRemainingPercent;
    const status = Math.abs(reservePercentPoints) <= PACE_DEADBAND ? "on_pace" : reservePercentPoints < 0 ? "ahead" : "behind";
    const elapsedSeconds = cycleSeconds * elapsedPercent / 100;
    const projectedExhaustedAtMs = burnMultiple > 0 && elapsedSeconds > 0 && used > 0 ? nowMs + remaining / (used / elapsedSeconds) * 1e3 : void 0;
    return {
      kind: "measured",
      status,
      reservePercentPoints,
      burnMultiple,
      timeRemainingPercent,
      elapsedPercent,
      cycleSeconds,
      ...projectedExhaustedAtMs !== void 0 ? { projectedExhaustedAtMs } : {},
      confidence: elapsedPercent < EARLY_ELAPSED_PERCENT ? "early" : "established"
    };
  }
  function scopeSignals(input) {
    const boundedBy = input.windows.map((window) => window.id);
    const perWindow = input.windows.map((window) => ({
      window,
      signals: windowSignals(window, input.nowMs)
    }));
    let effectivePercentRemaining;
    let limitingWindowId;
    let headroomUnknown = false;
    for (const { window } of perWindow) {
      if (typeof window.percentRemaining !== "number") {
        headroomUnknown = true;
        continue;
      }
      if (effectivePercentRemaining === void 0 || window.percentRemaining < effectivePercentRemaining) {
        effectivePercentRemaining = window.percentRemaining;
        limitingWindowId = window.id;
      }
    }
    if (headroomUnknown) {
      effectivePercentRemaining = void 0;
      limitingWindowId = void 0;
    }
    const statuses = /* @__PURE__ */ new Set();
    for (const { signals } of perWindow) {
      if (signals.kind === "measured") statuses.add(signals.status);
      else if (signals.kind === "unmeasurable") statuses.add("unknown");
    }
    const known = [...statuses].filter((status) => status !== "unknown");
    const pace = known.length > 1 ? "mixed" : known[0] ?? "unknown";
    const unmeasurableWindowIds = perWindow.filter((entry) => entry.signals.kind === "unmeasurable").map((entry) => entry.window.id);
    const exhausted = perWindow.find(
      (entry) => typeof entry.window.percentRemaining === "number" && entry.window.percentRemaining <= 0
    );
    let runway;
    if (exhausted) {
      runway = { status: "exhausted_now", limitingWindowId: exhausted.window.id };
    } else if (unmeasurableWindowIds.length > 0 || perWindow.length === 0) {
      runway = { status: "unknown" };
    } else {
      let earliest;
      let anyEarly = false;
      for (const { window, signals } of perWindow) {
        if (signals.kind !== "measured") continue;
        if (signals.confidence === "early") anyEarly = true;
        if (signals.projectedExhaustedAtMs !== void 0 && window.resetsAtMs !== void 0 && signals.projectedExhaustedAtMs < window.resetsAtMs && (!earliest || signals.projectedExhaustedAtMs < earliest.atMs)) {
          earliest = {
            atMs: signals.projectedExhaustedAtMs,
            windowId: window.id,
            confidence: signals.confidence
          };
        }
      }
      runway = earliest ? {
        status: "projected_exhaustion",
        projectedExhaustedAtMs: earliest.atMs,
        limitingWindowId: earliest.windowId,
        confidence: earliest.confidence
      } : { status: "through_reset", confidence: anyEarly ? "early" : "established" };
    }
    let spendPriority;
    if (unmeasurableWindowIds.length === 0) {
      let weighted = 0;
      let totalCycle = 0;
      for (const { signals } of perWindow) {
        if (signals.kind !== "measured") continue;
        const s = signals.reservePercentPoints + signals.timeRemainingPercent - signals.burnMultiple * signals.timeRemainingPercent;
        const gap = s / signals.timeRemainingPercent;
        weighted += gap * signals.cycleSeconds;
        totalCycle += signals.cycleSeconds;
      }
      if (totalCycle > 0) {
        spendPriority = Math.max(
          -SPEND_PRIORITY_CLAMP,
          Math.min(SPEND_PRIORITY_CLAMP, weighted / totalCycle)
        );
      }
    }
    return {
      scope: input.scope,
      boundedBy,
      ...effectivePercentRemaining !== void 0 ? { effectivePercentRemaining } : {},
      ...limitingWindowId !== void 0 ? { limitingWindowId } : {},
      pace,
      runway,
      ...spendPriority !== void 0 ? { spendPriority } : {},
      ...unmeasurableWindowIds.length > 0 ? { unmeasurableWindowIds } : {}
    };
  }
  function boundsNothing(windowId) {
    return windowId.includes("overage") || windowId.includes("extra_usage");
  }
  function classifyProviderWindows(quotaId, windows) {
    const bounding = [];
    const scoped = /* @__PURE__ */ new Map();
    const excluded = [];
    const addScoped = (scope, window) => {
      const rows = scoped.get(scope) ?? [];
      rows.push(window);
      scoped.set(scope, rows);
    };
    for (const window of windows) {
      const id = window.id;
      if (boundsNothing(id)) {
        excluded.push(window);
        continue;
      }
      const modelMatch = id.match(/^model:(.+?)(?::\d+[a-z]+)?$/);
      if (modelMatch?.[1]) {
        addScoped(`model:${modelMatch[1]}`, window);
        continue;
      }
      const claudeModel = id.match(/^seven_day_(.+)$/);
      if (claudeModel?.[1]) {
        addScoped(`model:${claudeModel[1]}`, window);
        continue;
      }
      if (id.startsWith("code_review")) {
        addScoped("code_review", window);
        continue;
      }
      if ((quotaId === "grok" || quotaId === "copilot") && id.startsWith("product:")) {
        addScoped(id, window);
        continue;
      }
      bounding.push(window);
    }
    return { combined: true, bounding, scoped, excluded };
  }
  function providerScopes(row, nowMs) {
    if (row.status !== "ok" || row.stale) return { combined: false, scopes: [] };
    const { combined, bounding, scoped } = classifyProviderWindows(row.provider, row.windows);
    const allModels = bounding.length > 0 ? scopeSignals({ scope: "all_models", windows: bounding, nowMs }) : void 0;
    const scopes = [...scoped.entries()].map(
      ([scope, extra]) => scopeSignals({
        scope,
        // A named scope is bounded by the account-wide windows plus its own.
        windows: [...bounding, ...extra],
        nowMs
      })
    );
    return { combined, ...allModels ? { allModels } : {}, scopes };
  }
  function formatDurationShort(ms) {
    const totalMinutes = Math.max(0, Math.round(ms / 6e4));
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor(totalMinutes % (60 * 24) / 60);
    const minutes = totalMinutes % 60;
    if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    return `${minutes}m`;
  }
  const SUBSCRIPTIONS_WORDS = {
    /** First-run copy when the machine has no Claude login yet (CD-1=B). */
    get claudeFirstRun() {
      return settingsSubscriptionsClaudeFirstRun({ here: HERE.this });
    },
    /** The Claude row while a sign-out mark holds the account, allowance or not. */
    get signedOutHoldLabel() {
      return settingsSubscriptionsSignedOutHoldLabel();
    },
    get signedOutHoldText() {
      return settingsSubscriptionsSignedOutHoldText();
    },
    /** The row while the provider is refusing this sign-in. */
    get refusedHoldLabel() {
      return settingsSubscriptionsRefusedHoldLabel();
    },
    get refusedHoldText() {
      return settingsSubscriptionsRefusedHoldText();
    },
    /** The row while the provider refuses for want of usage credits. */
    get creditsRefusedHoldLabel() {
      return settingsSubscriptionsCreditsRefusedHoldLabel();
    },
    get creditsRefusedHoldText() {
      return settingsSubscriptionsCreditsRefusedHoldText();
    },
    /** The tag on the one row whose account Firstmate runs on, and its tooltip. */
    get firstmateAccountTag() {
      return settingsSubscriptionsFirstmateAccountTag();
    },
    get firstmateAccountTagTitle() {
      return settingsSubscriptionsFirstmateAccountTagTitle();
    },
    /** What the ✱ beside an account's name means: crew work prefers it. */
    get crewPreferredMarkTitle() {
      return settingsSubscriptionsCrewPreferredMarkTitle();
    }
  };
  function noReaderText(kind) {
    return kind === "api_key" ? settingsSubscriptionsNoReaderKey({ apiKey: API_KEY_LABEL }) : settingsSubscriptionsNoReader();
  }
  const EMPTY_QUOTA_TEXT = {
    get signInAgain() {
      return settingsSubscriptionsEmptySignInAgain();
    },
    get slowDown() {
      return settingsSubscriptionsEmptySlowDown();
    },
    get unread() {
      return settingsSubscriptionsEmptyUnread();
    },
    get notYet() {
      return settingsSubscriptionsEmptyNotYet();
    }
  };
  const CREW_PREFERRED_MARK = "✱";
  const CREDITS_SITE = {
    claude: "claude.ai",
    codex: "chatgpt.com",
    copilot: "github.com"
  };
  function creditsLine(provider, credits, keepsGoing = false) {
    const site = CREDITS_SITE[provider];
    if (!credits || !site || credits.state === "unknown") return void 0;
    const fact = creditsFact(provider, credits);
    if (!fact) return void 0;
    const after = keepsGoing ? settingsSubscriptionsCreditsKeepsGoing() : settingsSubscriptionsCreditsWhere({ site });
    return `${fact} · ${after}`;
  }
  function savedResetsLine(provider, savedResets) {
    const site = CREDITS_SITE[provider];
    if (!SAVED_RESETS_PAGE[provider] || !site || !savedResets || savedResets.available < 1) {
      return void 0;
    }
    return settingsSubscriptionsSavedResets({ count: savedResets.available, site });
  }
  function creditsFact(provider, credits) {
    const { state } = credits;
    if (provider === "claude") {
      if (state === "off") return settingsSubscriptionsCreditsClaudeOff();
      if (state === "spent") return settingsSubscriptionsCreditsClaudeSpent();
      const percent = credits.usedPercent !== void 0 ? formatNumber(Math.round(credits.usedPercent)) : void 0;
      if (credits.inUse) {
        return percent !== void 0 ? settingsSubscriptionsCreditsClaudeInUseUsed({ percent }) : settingsSubscriptionsCreditsClaudeInUse();
      }
      return percent !== void 0 ? settingsSubscriptionsCreditsClaudeAvailableUsed({ percent }) : settingsSubscriptionsCreditsClaudeAvailable();
    }
    if (provider === "codex") {
      if (state === "off") return settingsSubscriptionsCreditsCodexOff();
      if (state === "spent") return settingsSubscriptionsCreditsCodexSpent();
      if (credits.unlimited) return settingsSubscriptionsCreditsCodexUnlimited();
      return credits.balance !== void 0 ? settingsSubscriptionsCreditsCodexBalance({ balance: balanceText(credits.balance) }) : settingsSubscriptionsCreditsCodexAvailable();
    }
    if (provider === "copilot") {
      if (state === "available") return settingsSubscriptionsCreditsCopilotAvailable();
      if (state === "off") return settingsSubscriptionsCreditsCopilotOff();
    }
    return void 0;
  }
  function balanceText(balance) {
    const value = Number(balance);
    return balance.trim() !== "" && Number.isFinite(value) ? formatNumber(value, { maximumFractionDigits: 2 }) : balance;
  }
  const CLAUDE_LOGIN_WORDS = {
    "own-folder": settingsSubscriptionsClaudeOwnLogin,
    terminal: settingsSubscriptionsClaudeTerminalLogin
  };
  const ANTIGRAVITY_LOGIN_WORDS = {
    "own-folder": settingsSubscriptionsClaudeOwnLogin,
    terminal: settingsSubscriptionsAntigravityTerminalLogin
  };
  function kindCopy(kind) {
    return kind === "api_key" ? API_KEY_LABEL : settingsSubscriptionsKindSubscription();
  }
  function emptyQuotaText(status) {
    switch (status) {
      case "auth_required":
        return EMPTY_QUOTA_TEXT.signInAgain;
      case "rate_limited":
        return EMPTY_QUOTA_TEXT.slowDown;
      case "unavailable":
      case "error":
        return EMPTY_QUOTA_TEXT.unread;
      default:
        return EMPTY_QUOTA_TEXT.notYet;
    }
  }
  function measuredAgeText(measuredAt, now) {
    const minutes = Math.floor((now - measuredAt) / 6e4);
    if (minutes < 1) return settingsSubscriptionsAsOfJustNow();
    if (minutes < 60) return settingsSubscriptionsAsOfMinutes({ minutes: String(minutes) });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return settingsSubscriptionsAsOfHours({ hours: String(hours) });
    return settingsSubscriptionsAsOfDays({ days: String(Math.floor(hours / 24)) });
  }
  function rowKind(account, row) {
    if (!account.enabled) return "paused";
    if (row?.status === "auth_required" || account.needsReauth || account.providerId === BEDROCK_PROVIDER_ID && account.cutOff?.class === "signed_out")
      return "auth";
    if (!account.connected) return "disconnected";
    if (!row)
      return isSensedProvider(account.providerId) || account.allowanceReader ? "pending" : "no_row";
    if (row.stale) return "stale";
    if (row.status === "ok") return row.windows.length > 0 ? "ok" : "no_data";
    return row.status;
  }
  function runwayVerdict(runway, now, allModels) {
    if (runway.status === "through_reset") {
      return {
        text: allModels ? settingsSubscriptionsOnPaceAll() : settingsSubscriptionsOnPace(),
        tone: "ok"
      };
    }
    if (runway.status === "projected_exhaustion" && runway.projectedExhaustedAtMs !== void 0) {
      return {
        text: settingsSubscriptionsEmptyIn({
          duration: formatDurationShort(runway.projectedExhaustedAtMs - now)
        }),
        tone: "danger"
      };
    }
    if (runway.status === "exhausted_now")
      return { text: settingsSubscriptionsEmptyNow(), tone: "danger" };
    return void 0;
  }
  function verdictFor(kind, row, now) {
    if (kind === "paused")
      return { text: settingsSubscriptionsPaused(), tone: "neutral" };
    if (kind === "stale" && row) {
      return {
        text: row.measuredAt !== void 0 ? measuredAgeText(row.measuredAt, now) : settingsSubscriptionsStale(),
        tone: "warn"
      };
    }
    if (kind !== "ok" || !row) return void 0;
    const { allModels, scopes } = providerScopes(row, now);
    if (allModels) return runwayVerdict(allModels.runway, now, true);
    const lowest = scopes.reduce((a, b) => {
      if (!a || b.effectivePercentRemaining === void 0) return b;
      if (a.effectivePercentRemaining === void 0) return a;
      return b.effectivePercentRemaining < a.effectivePercentRemaining ? b : a;
    }, void 0);
    return lowest ? runwayVerdict(lowest.runway, now, false) : void 0;
  }
  function rowView(account, row, now) {
    return ownFolderSignIn(readRow(account, row, now), account);
  }
  function ownFolderSignIn(view, account) {
    if (view.signIn || account.detail || !asksOwnFolderSignIn(account)) return view;
    if (account.providerId !== CLAUDE_PROVIDER_ID && account.providerId !== ANTIGRAVITY_PROVIDER_ID) {
      return view;
    }
    return { ...view, signIn: true };
  }
  function readRow(account, row, now) {
    const kind = rowKind(account, row);
    const identity = account.identity ?? row?.account;
    const plan = account.plan ?? row?.plan;
    const sub = account.access ? [
      CLAUDE_ACCESS_LABEL[account.access],
      account.allowanceReader && kind === "ok" && row?.measuredAt !== void 0 ? measuredAgeText(row.measuredAt, now).replaceAll(" ", " ") : void 0
    ].filter(Boolean).join(" · ") : [
      plan ?? kindCopy(account.kind),
      // The row's name already says an identity it equals, such as a Claude
      // account named by its email; a renamed account still shows it here.
      identity === account.label ? void 0 : identity,
      // A row signed out names no login; its state says what to do instead.
      account.claudeLogin && account.connected ? CLAUDE_LOGIN_WORDS[account.claudeLogin]() : void 0,
      account.antigravityLogin && account.connected ? ANTIGRAVITY_LOGIN_WORDS[account.antigravityLogin]() : void 0,
      account.gateway ? CLAUDE_GATEWAY_LABEL[account.gateway] : void 0,
      account.sentThrough ? settingsSubscriptionsSentThrough({ host: account.sentThrough }) : void 0
    ].filter(Boolean).join(" · ");
    const signedIn = account.kind === "api_key" ? settingsSubscriptionsApiKeySet({ apiKey: API_KEY_LABEL }) : settingsSubscriptionsSignedIn();
    const claudeFirstRun = kind === "disconnected" && account.providerId === CLAUDE_PROVIDER_ID;
    const dot = kind === "ok" ? { tone: "ok", label: signedIn } : kind === "stale" ? { tone: "warn", label: settingsSubscriptionsDotStale({ signedIn }) } : claudeFirstRun ? { tone: "ring", label: settingsSubscriptionsDotNotSignedInYet() } : kind === "auth" || kind === "disconnected" ? { tone: "danger", label: settingsSubscriptionsDotSignInAgain() } : kind === "paused" ? { tone: "idle", label: settingsSubscriptionsPaused() } : kind === "pending" ? { tone: "ring", label: settingsSubscriptionsDotReading({ signedIn }) } : { tone: "ring", label: settingsSubscriptionsDotNoReading({ signedIn }) };
    const view = {
      kind,
      dot: dot.tone,
      dotLabel: dot.label,
      sub,
      meters: [],
      signIn: false,
      retry: false,
      ...account.access && account.allowanceReader ? { reader: true } : {}
    };
    if (kind === "auth") {
      view.stateText = account.providerId === BEDROCK_PROVIDER_ID ? [settingsSubscriptionsSignInAgainState(), row?.detail].filter(Boolean).join(" ") : emptyQuotaText("auth_required");
      view.stateTone = "danger";
      view.signIn = true;
      return view;
    }
    if (kind === "disconnected") {
      if (account.providerId === CLAUDE_PROVIDER_ID) {
        view.stateText = SUBSCRIPTIONS_WORDS.claudeFirstRun;
        view.signIn = true;
        return view;
      }
      view.stateText = settingsSubscriptionsSignInAgainState();
      view.stateTone = "danger";
      view.signIn = true;
      return view;
    }
    if (account.detail) {
      view.dot = "warn";
      view.dotLabel = settingsSubscriptionsNotReady();
      view.stateText = account.detail;
      return view;
    }
    if (kind === "pending") {
      view.stateText = settingsSubscriptionsReading();
      return withHold(view, account, now);
    }
    if (kind === "no_row") {
      view.stateText = noReaderText(account.kind);
      return view;
    }
    view.retry = isKeychainValueFailure(row?.reason);
    if (account.providerId === BEDROCK_PROVIDER_ID && kind === "unavailable" && row?.reason === BEDROCK_PROFILE_UNAVAILABLE) {
      view.signIn = true;
    }
    if (row && kind !== "ok" && kind !== "paused") {
      if (kind === "stale") {
        if (row.detail) view.stateText = row.detail;
      } else {
        view.stateText = row.detail ?? emptyQuotaText(row.status);
        if (account.access && !account.allowanceReader && row.reason === CLAUDE_ACCESS_REASON)
          view.stateText = `${view.stateText} ${settingsSubscriptionsReaderLine()}`;
        return account.access ? withHold(view, account, now) : view;
      }
    }
    view.meters = (row?.windows ?? []).map((window) => {
      const signals = windowSignals(window, now);
      return {
        id: window.id,
        label: window.label,
        ...window.percentRemaining !== void 0 ? { percent: window.percentRemaining } : {},
        pace: window.pace ?? "unknown",
        ...window.resetText ? { resetText: window.resetText } : {},
        ...signals.kind === "measured" ? { clock: signals.timeRemainingPercent } : {}
      };
    });
    const verdict = verdictFor(kind, row, now);
    if (verdict) view.verdict = verdict;
    const credits = row ? creditsLine(row.provider, row.credits, account.keepGoingOnCredits === true) : void 0;
    if (credits) view.credits = credits;
    const savedResets = row ? savedResetsLine(row.provider, row.savedResets) : void 0;
    if (savedResets) view.savedResets = savedResets;
    return withHold(view, account, now);
  }
  function withHold(view, account, now) {
    const hold = standingCutOff(account, now);
    if (!account.enabled || !account.connected) return view;
    if (hold?.class !== "signed_out" && hold?.class !== "refused") return view;
    view.dot = "warn";
    view.dotLabel = hold.class === "signed_out" ? SUBSCRIPTIONS_WORDS.signedOutHoldLabel : hold.credits ? SUBSCRIPTIONS_WORDS.creditsRefusedHoldLabel : SUBSCRIPTIONS_WORDS.refusedHoldLabel;
    view.stateText = hold.class === "signed_out" ? SUBSCRIPTIONS_WORDS.signedOutHoldText : hold.credits ? SUBSCRIPTIONS_WORDS.creditsRefusedHoldText : SUBSCRIPTIONS_WORDS.refusedHoldText;
    view.stateTone = "danger";
    if (hold.class === "signed_out") {
      view.signIn = true;
      if (account.access) {
        view.stateText = CLAUDE_ACCESS_REFUSED_TEXT[account.access];
        view.signInLabel = CLAUDE_ACCESS_TRY_AGAIN_LABEL;
      }
    }
    return view;
  }
  function groupRowView(account, row, now, there) {
    const terminalThere = there && (account.claudeLogin === "terminal" || account.antigravityLogin === "terminal");
    const { claudeLogin: _terminal, antigravityLogin: _agyTerminal, ...withoutLogin } = account;
    return ownFolderSignIn(rowView(terminalThere ? withoutLogin : account, row, now), account);
  }
  function computerTabWhy(rows, away) {
    if (away !== null) return away;
    return rows.some((row) => row.signIn) ? accountsSummary(rows) : null;
  }
  function accountsSummary(rows) {
    const waiting = rows.filter((row) => row.signIn).length;
    const accounts = settingsAccountsCount({ count: rows.length });
    return waiting === 0 ? accounts : settingsAccountsWaiting({ accounts, count: waiting });
  }
  function clockOf(at) {
    const t = new Date(at);
    return `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  }
  const DEVICE_SIGN_INS_WORDS = {
    own: (where) => settingsDevicesSignInsOwn({ where }),
    /** It was asked and did not answer; `home` is the first mate's computer as the reader names it. */
    unanswered: (who, home) => settingsDevicesSignInsUnanswered({ who, home }),
    get none() {
      return settingsDevicesSignInsNone();
    }
  };
  function awayNote(device) {
    if (device.reach === "in-reach" && !device.updating) return null;
    const away = awayWord(device.reach === "connecting", device.updating, device.restarting);
    if (!device.asOf) return away;
    const time2 = formatTime(device.asOf, { hour: "2-digit", minute: "2-digit" });
    return `${away} · ${settingsDevicesSignInsAsOf({ time: time2 })}`;
  }
  const ANSWER_CHANGED = "answer_changed";
  const WATCH_WAIT_RUNS_AN_HOUR = 4;
  function automationCostWords(spec, listened) {
    if (spec.kind === "once") return settingsAutomationCostOnce();
    if (spec.kind === "event") {
      if (spec.event !== ANSWER_CHANGED || !listened) return null;
      const every = Math.max(1, listened.every);
      const looks = Math.max(1, Math.floor(60 / every));
      const perHour = (spec.filter?.burst ?? "wait-15") === "every" ? looks : Math.min(WATCH_WAIT_RUNS_AN_HOUR, looks);
      return settingsAutomationCostWatch({ count: every, perHour: formatNumber(perHour) });
    }
    if (spec.kind === "weekly") {
      return settingsAutomationCostWeek({
        count: spec.days.length * automationTimes(spec).length
      });
    }
    if (spec.kind === "daily") {
      return settingsAutomationCostDay({ count: automationTimes(spec).length });
    }
    if (spec.minutes <= 24 * 60) {
      return settingsAutomationCostDay({ count: Math.round(24 * 60 / spec.minutes) });
    }
    const perWeek = Math.round(7 * 24 * 60 / spec.minutes);
    return perWeek >= 1 ? settingsAutomationCostWeek({ count: perWeek }) : null;
  }
  function hereZone() {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  function runWords(run) {
    const sent = automationDateWords(run.firedAt);
    const skipped = run.screened ?? 0;
    if (run.events !== void 0 && run.events === 0 && skipped > 0)
      return automationRunSkipped({ count: skipped, date: sent });
    if (run.events !== void 0) {
      const events = settingsAutomationRunEvents({ count: run.events, sent });
      return skipped > 0 ? `${events}, ${automationRunAlsoSkipped({ count: String(skipped) })}` : events;
    }
    const planned = automationDateWords(run.plannedAt);
    if (run.missed > 0)
      return settingsAutomationRunCatchingUpMissed({ count: run.missed, planned, sent });
    if (run.catchUp) return settingsAutomationRunCatchingUp({ planned, sent });
    return settingsAutomationRunPlanned({ planned, sent });
  }
  const DELIVERY_WORDS = {
    get waiting() {
      return settingsAutomationDeliveryWaiting();
    },
    get retrying() {
      return settingsAutomationDeliveryRetrying();
    },
    get handled() {
      return settingsAutomationDeliveryHandled();
    },
    get cancelled() {
      return settingsAutomationDeliveryCancelled();
    },
    get sent() {
      return settingsAutomationDeliverySent();
    }
  };
  const DELIVERY_TONES = {
    waiting: "busy",
    retrying: "warn",
    handled: "ok",
    cancelled: "idle",
    sent: "ring"
  };
  function sentNothing(run) {
    return run.events === 0 && Boolean(run.screened);
  }
  function runStateWords(run) {
    return sentNothing(run) ? automationRunSkippedState() : DELIVERY_WORDS[run.delivery];
  }
  function runPromptTitle(run) {
    return sentNothing(run) ? automationEventsSkipped() : settingsAutomationPromptAsSent();
  }
  function deliveryNote(run) {
    switch (run.delivery) {
      case "waiting":
        return settingsAutomationNoteWaiting();
      case "retrying":
        return settingsAutomationNoteRetrying();
      case "handled":
        return run.settledAt === null ? null : handledNote(run);
      case "cancelled":
        if (run.cancelReason) return CANCEL_WORDS[run.cancelReason];
        return run.screened ? automationScreenedNote() : settingsAutomationNoteCancelled();
      case "sent":
        return null;
    }
  }
  function handledNote(run) {
    const at = new Date(run.settledAt ?? run.firedAt);
    return at.toDateString() === new Date(run.firedAt).toDateString() ? settingsAutomationNoteHandledAt({
      time: automationClockWords(at.getHours(), at.getMinutes())
    }) : settingsAutomationNoteHandledOn({ date: automationDateWords(at.getTime()) });
  }
  const CANCEL_WORDS = {
    get edited() {
      return settingsAutomationCancelEdited();
    },
    get paused() {
      return settingsAutomationCancelPaused();
    },
    get cleared() {
      return settingsAutomationCancelCleared();
    }
  };
  function eventRunsWords(every) {
    return every === void 0 ? settingsAutomationRunsEachTime() : settingsAutomationRunsEachTimeLooks({ count: every });
  }
  function reviewMissedWords(spec, where) {
    if (spec.kind === "event")
      return where ? settingsAutomationMissedEventThere({ where }) : settingsAutomationMissedEvent();
    if (spec.kind === "once")
      return where ? settingsAutomationMissedOnceThere({ where }) : settingsAutomationMissedOnce();
    return where ? settingsAutomationMissedRepeatsThere({ where }) : settingsAutomationMissedRepeats();
  }
  function zoneNote(where) {
    return where ? settingsAutomationZoneNoteThere({ where }) : settingsAutomationZoneNote();
  }
  function localTimeNote(where) {
    return where ? settingsAutomationLocalTimeNoteThere({ where }) : settingsAutomationLocalTimeNote();
  }
  function localClockWords(where) {
    return where ? settingsAutomationClockThere({ where }) : settingsAutomationClockHere();
  }
  const AUTOMATION_SHEET_WORDS = {
    /** The review before a rule is turned on: what it sends, and where. */
    get reviewSends() {
      return settingsAutomationReviewSends();
    },
    /** The review's word on what an event rule sends, in place of `reviewSends`. */
    get reviewSendsEvents() {
      return settingsAutomationReviewSendsEvents();
    },
    /** What the preview fills `{{events}}` with, before any event arrived. */
    get eventsPreview() {
      return settingsAutomationEventsPreview();
    },
    /** What a draft says at the top of its sheet. */
    get draftNote() {
      return settingsAutomationDraftNote();
    },
    /** A stopped event rule's When, at the top of its sheet. */
    get stoppedWhen() {
      return settingsAutomationStoppedWhen();
    },
    /** A rule its connection's Use on keeps out: its When, and the note saying why, which no save of the rule changes. */
    get useOnWhen() {
      return settingsAutomationUseOnWhen();
    }
  };
  function automationRunbookNote(runbook) {
    const name = automationRunbookName(runbook);
    return runbook.brought ? settingsAutomationBroughtNote({ runbook: name }) : settingsAutomationTiedNote({ runbook: name });
  }
  function automationRunbookName(runbook) {
    return runbookName({
      id: runbook.id,
      name: runbook.name,
      source: runbook.builtin ? "builtin" : "personal"
    });
  }
  function automationStoppedWhen(rule) {
    return rule.stoppedBy === "use-on" ? AUTOMATION_SHEET_WORDS.useOnWhen : AUTOMATION_SHEET_WORDS.stoppedWhen;
  }
  function previewPrompt(spec, prompt, dates, now) {
    const first = spec.kind === "event" ? now : dates[0];
    if (first === void 0) return prompt.trim();
    return fillScheduleDetails(prompt.trim(), {
      plannedAt: first,
      timeZone: automationZoneOf(spec) ?? hereZone(),
      missed: 0,
      ...spec.kind === "event" ? { events: AUTOMATION_SHEET_WORDS.eventsPreview } : {}
    });
  }
  function ruleProjectWords(projectId, projects) {
    if (!projectId) return settingsAutomationNoProject();
    return projects.find((one) => one.id === projectId)?.name ?? settingsAutomationRemovedProject();
  }
  function reviewFacts(review, projects, where, { zoneNote: withZoneNote = false } = {}) {
    const { spec, listened } = review;
    const cost = automationCostWords(spec, listened);
    const zone = automationZoneOf(spec);
    const next = review.dates.map((at) => automationDateWords(at, zone));
    const zoneFact = () => {
      const words = zone ? automationZoneWords(zone) : localClockWords(where);
      if (!withZoneNote) return { term: settingsAutomationTimeZone(), value: words };
      const note = zone ? zoneNote(where) : localTimeNote(where);
      return {
        term: settingsAutomationTimeZone(),
        value: `${words}. ${note}`,
        lines: [words, note]
      };
    };
    return [
      { term: settingsAutomationWhen(), value: automationWhenWords(spec, listened?.when) },
      ...spec.kind === "daily" || spec.kind === "weekly" ? [zoneFact()] : [],
      ...spec.kind === "event" ? (listened?.filters ?? []).map((field) => {
        const value = spec.filter?.[field.name] || field.defaultValue;
        return {
          term: field.label,
          value: field.choices?.find((choice) => choice.value === value)?.label ?? value ?? settingsAutomationNotSpecified()
        };
      }) : [],
      ...spec.kind === "event" && spec.waitsFor ? [{ term: automationWaitsFor(), value: `${spec.waitsFor}. ${automationWaitsForNote()}` }] : [],
      { term: settingsAutomationProject(), value: ruleProjectWords(review.projectId, projects) },
      spec.kind === "event" ? { term: settingsAutomationRuns(), value: cost ?? eventRunsWords(listened?.every) } : {
        term: spec.kind === "once" ? settingsAutomationRuns() : settingsAutomationNextRuns(),
        value: next.length === 0 ? settingsAutomationPassed() : next.join(" · "),
        ...next.length > 1 ? { lines: next } : {}
      },
      ...spec.kind !== "event" && cost ? [{ term: settingsAutomationCost(), value: cost }] : [],
      { term: settingsAutomationFirstMateGets(), value: review.prompt, prompt: true },
      {
        term: settingsAutomationWhatItSends(),
        value: spec.kind === "event" ? AUTOMATION_SHEET_WORDS.reviewSendsEvents : AUTOMATION_SHEET_WORDS.reviewSends
      },
      { term: settingsAutomationMissedTime(), value: reviewMissedWords(spec, where) }
    ];
  }
  function reviewCanTurnOn(spec, dates) {
    return spec.kind === "event" || dates.length > 0;
  }
  function oneActiveSeats(accounts) {
    const byProvider = /* @__PURE__ */ new Map();
    for (const account of accounts) {
      if (!isOneActiveProvider(account.providerId)) continue;
      byProvider.set(account.providerId, [...byProvider.get(account.providerId) ?? [], account]);
    }
    const seats = /* @__PURE__ */ new Map();
    for (const group of byProvider.values()) {
      if (group.length < 2) continue;
      const active = group.find((account) => account.pinned && account.enabled);
      group.forEach((account, index) => {
        seats.set(account.id, {
          place: index === 0 ? "first" : index === group.length - 1 ? "last" : "middle",
          inUse: account === active,
          ...active ? { active: active.label } : {}
        });
      });
    }
    return seats;
  }
  function oneActiveCaption(seat) {
    return seat.active === void 0 ? settingsSubscriptionsOneAtATimeNoneActive() : settingsSubscriptionsOneAtATime();
  }
  function saysNotActive(seat, view) {
    return seat !== void 0 && !seat.inUse && !view.signIn && view.kind !== "paused" && view.kind !== "auth" && view.kind !== "disconnected";
  }
  function namedProjectAccount(account, where) {
    const named = settingsProjectsAccountsName({
      provider: catalogEntry(account.providerId)?.name ?? account.providerId,
      account: account.label
    });
    return where ? settingsProjectsAccountsThere({ account: named, where }) : named;
  }
  function projectAccountNames(own2, computers, projectId) {
    const every = [
      ...own2.map((account) => ({ account, where: void 0 })),
      ...computers.flatMap(
        (device) => (device.signIns?.accounts ?? []).map((account) => ({
          account,
          where: wordedPlace(signInPlace(device)).where
        }))
      )
    ];
    if (!every.some(({ account }) => account.useOn !== void 0)) return void 0;
    return every.filter(({ account }) => account.enabled && usedOn(account.useOn, projectId)).map(({ account, where }) => namedProjectAccount(account, where));
  }
  const PROJECT_COST_WORDS = {
    get title() {
      return settingsProjectsCostTitle();
    },
    get description() {
      return settingsProjectsCostDescription();
    },
    get choices() {
      return [
        { value: "follow", label: settingsProjectsCostFollow() },
        { value: "amount", label: settingsProjectsCostOwn() },
        { value: "none", label: settingsProjectsCostNone() }
      ];
    },
    get amount() {
      return settingsProjectsCostAmount();
    }
  };
  function namesOf(project) {
    if (project.repos) return project.repos.map((repo) => repo.name);
    return project.repo ? [project.repo.name] : [];
  }
  function projectEntries(repos, projects) {
    const owner = /* @__PURE__ */ new Map();
    for (const project of projects) {
      if (project.archived) continue;
      for (const name of namesOf(project)) owner.set(name, project);
    }
    const entries = [];
    const groups = /* @__PURE__ */ new Map();
    for (const repo of repos) {
      const project = owner.get(repo.name);
      const held = project ? namesOf(project).filter((name) => repos.some((r) => r.name === name)) : [];
      if (!project || held.length < 2) {
        entries.push({
          kind: "one",
          repo,
          project: project ? { id: project.id, key: project.key, name: project.name } : null
        });
        continue;
      }
      const group = groups.get(project.id);
      if (group) {
        group.repos.push(repo);
        continue;
      }
      const entry = {
        kind: "several",
        project: { id: project.id, key: project.key, name: project.name },
        repos: [repo]
      };
      groups.set(project.id, entry);
      entries.push(entry);
    }
    return entries;
  }
  const PROJECT_POLICY_WORDS = {
    /**
     * What "Where changes go" says on every project but the personal
     * workspace: it names batched pull requests only while they are offered.
     */
    delivery: (batches) => batches ? settingsProjectsDelivery() : settingsProjectsDeliveryNoBatch(),
    /** The first row's name: the personal workspace is a kind of workspace, not a way to deliver. */
    deliveryTitle: (personal) => personal ? settingsProjectsWorkspace() : settingsProjectsDeliveryTitle(),
    get workspace() {
      return settingsProjectsWorkspaceDescription();
    },
    /** What the asks-first row says under its name. */
    asks: (personal, autonomy) => personal ? settingsProjectsAutonomyPersonal() : autonomy ? settingsProjectsAutonomyOn() : settingsProjectsAutonomyOff(),
    get rigorTitle() {
      return settingsProjectsCare();
    },
    /** What the Rigor row says under its name. */
    rigor: (personal) => personal ? settingsProjectsCarePersonal() : settingsProjectsRigorDescription(),
    /** The personal workspace's rigor, in place of a choice. */
    get rigorNone() {
      return settingsProjectsCareNone();
    },
    /** The Require pull request checks row's name and its switch's (docs/forge.md, "A project with no checks"). */
    get checksTitle() {
      return settingsProjectsRequireChecks();
    },
    /**
     * What the Require pull request checks row says under its name: on, that
     * checks hold the merge; off, that the project runs none, since when, and
     * the task whose crewmate found it.
     */
    checks: (noChecks) => {
      if (!noChecks) return PROJECT_POLICY_WORDS.checksOn;
      const date2 = formatDate(noChecks.at, { month: "short", day: "numeric" });
      const since = noChecks.task ? settingsProjectsRequireChecksFound({ date: date2, task: noChecks.task }) : settingsProjectsRequireChecksSince({ date: date2 });
      return `${PROJECT_POLICY_WORDS.checksOff} ${since}`;
    },
    /** Under Require pull request checks while it is on. */
    get checksOn() {
      return settingsProjectsRequireChecksOn();
    },
    /** Under Require pull request checks while it is off, before when and by whom. */
    get checksOff() {
      return settingsProjectsRequireChecksOff();
    },
    /** The Merges need a review row's name and its switch's (docs/forge.md, "A project whose merges need a review"). */
    get reviewGateTitle() {
      return settingsProjectsReviewGate();
    },
    /**
     * What Merges need a review does: on, that the crew's pull requests open
     * as drafts the merge click sends for review; off, that they open ready
     * for review.
     */
    reviewGate: (record2) => record2?.state === "on" ? settingsProjectsReviewGateOn() : settingsProjectsReviewGateOff(),
    /** Since when, and where the app found the rule, when it found it itself. */
    reviewGateFound: (record2) => {
      if (record2?.state !== "on") return void 0;
      const date2 = formatDate(record2.at, { month: "short", day: "numeric" });
      if (record2.from === "rules") return settingsProjectsReviewGateRules({ date: date2 });
      return record2.from === "pull" && record2.task ? settingsProjectsReviewGatePull({ date: date2, task: record2.task }) : void 0;
    },
    /** The Disclose AI assistance row's name and its switch's (docs/forge.md, "Disclosing AI assistance"). */
    get disclosureTitle() {
      return settingsProjectsDisclosure();
    },
    /** What the Disclose AI assistance row says under its name, on or off. */
    disclosure: (on) => on ? settingsProjectsDisclosureOn() : settingsProjectsDisclosureOff(),
    /** The name of the field holding the project's line. */
    get disclosureLine() {
      return settingsProjectsDisclosureLine();
    }
  };
  function batchNoHostWords() {
    return settingsProjectsBatchNoHost();
  }
  const PROJECT_ROW_WORDS = {
    get personal() {
      return settingsProjectsRowPersonal();
    },
    get linked() {
      return settingsProjectsRowLinked();
    },
    localMerge: PROJECT_DELIVERY_WORDS["local-only"],
    mergesOnItsOwn: AUTONOMY_WORDS.putsInItself.toLowerCase(),
    get quick() {
      return settingsProjectsRowCare({ care: RIGOR_WORDS.quick });
    },
    get careful() {
      return settingsProjectsRowCare({ care: RIGOR_WORDS.reviewed });
    },
    runs: (where) => settingsProjectsRowRuns({ where }),
    get chooses() {
      return settingsProjectsRowChooses();
    },
    get recommends() {
      return settingsProjectsRowRecommends();
    },
    get noChecks() {
      return settingsProjectsRowNoChecks();
    }
  };
  function inProjectsFolder(path, folder) {
    const root2 = folder.replace(/\/+$/, "");
    return path === root2 || path.startsWith(`${root2}/`);
  }
  function projectRowWords(repo, folder, runsWhere) {
    if (repo.kind === "personal") return [PROJECT_ROW_WORDS.personal];
    const words = [];
    if (folder !== null && !inProjectsFolder(repo.path, folder)) words.push(PROJECT_ROW_WORDS.linked);
    if (repo.delivery === "local-only") words.push(PROJECT_ROW_WORDS.localMerge);
    if (repo.autonomy) words.push(PROJECT_ROW_WORDS.mergesOnItsOwn);
    if (repo.rigor === "quick") words.push(PROJECT_ROW_WORDS.quick);
    if (repo.rigor === "reviewed") words.push(PROJECT_ROW_WORDS.careful);
    if (repo.decisionCards === "recommend") words.push(PROJECT_ROW_WORDS.recommends);
    if (repo.decisionCards === "choose") words.push(PROJECT_ROW_WORDS.chooses);
    if (repo.noChecks && readsPullRequestChecks(repo)) words.push(PROJECT_ROW_WORDS.noChecks);
    if (runsWhere && repo.runsOn && repo.runsOn !== AUTOMATIC_COMPUTER)
      words.push(PROJECT_ROW_WORDS.runs(runsWhere));
    return words;
  }
  function projectsSummary(repos) {
    const count = repos.filter((repo) => repo.kind !== "personal").length;
    return count === 0 ? settingsProjectsNone() : settingsProjectsCount({ count });
  }
  function runsOnWhere(repo, computers) {
    if (!repo.runsOn) return null;
    if (repo.runsOn === AUTOMATIC_COMPUTER) return settingsRunsOnAutomatically();
    return wordedPlace(
      devicePlace(
        computers.map((computer) => ({ ...computer, id: computer.deviceId })),
        repo.runsOn
      )
    ).where;
  }
  function fileSettingWords(commit) {
    return projectFilesSettingFrom({ path: PROJECT_SETTINGS_PATH, commit: shortCommit(commit) });
  }
  const USAGE_WORDS = {
    get notAvailable() {
      return settingsUsageNotAvailable();
    }
  };
  const PERIOD_WORDS = {
    get "7d"() {
      return settingsUsagePeriod7d();
    },
    get "30d"() {
      return settingsUsagePeriod30d();
    },
    get all() {
      return settingsUsagePeriodAll();
    }
  };
  const SCOPE_WORDS = {
    get firstmate() {
      return settingsUsageScopeFirstmate();
    },
    get other() {
      return settingsUsageScopeOther();
    }
  };
  const UNIT_WORDS = {
    get tokens() {
      return settingsUsageUnitTokens();
    },
    get usd() {
      return settingsUsageUnitUsd();
    }
  };
  function compactTokens(tokens) {
    if (tokens >= 1e9) return `${(tokens / 1e9).toFixed(2)}B`;
    if (tokens >= 1e6) return `${(tokens / 1e6).toFixed(2)}M`;
    if (tokens >= 1e3) return `${(tokens / 1e3).toFixed(1)}k`;
    return formatNumber(Math.round(tokens));
  }
  function dollars(usd) {
    if (usd >= 1e3) return `$${formatNumber(Math.round(usd))}`;
    if (usd > 0 && usd < 0.01) return "<$0.01";
    return `$${usd.toFixed(2)}`;
  }
  function formatUsage(value, unit) {
    if (value === null) return USAGE_WORDS.notAvailable;
    return unit === "tokens" ? compactTokens(value) : dollars(value);
  }
  function formatAmount(amount, unit) {
    return formatUsage(usageValue(amount, unit), unit);
  }
  function tokensRecorded(amount) {
    if (amount.priced > 0 || amount.counted === 0) return void 0;
    return settingsUsageTokensRecorded({ tokens: compactTokens(usageTokens(amount)) });
  }
  function formatRecorded(amount, unit) {
    return amount.records === 0 ? settingsUsageNoActivity() : formatAmount(amount, unit);
  }
  function shortDate(date2) {
    const [year, month, day] = date2.split("-").map(Number);
    return formatLanguageDate(new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1), {
      month: "short",
      day: "numeric"
    });
  }
  function periodLabel(summary) {
    const first = summary.days[0]?.date;
    const last = summary.days.at(-1)?.date;
    if (!first || !last) return settingsUsageNothingRecorded();
    if (summary.query.period === "all") return settingsUsagePeriodSince({ date: shortDate(first) });
    return settingsUsagePeriodRange({ first: shortDate(first), last: shortDate(last) });
  }
  function pricedLine(amount) {
    return settingsUsagePriced({ priced: String(amount.priced), records: String(amount.records) });
  }
  function completeTokens(amount) {
    return amount.tokenReported !== void 0 && Object.values(amount.tokenReported).every((count) => count === amount.records);
  }
  function hasRecordedModels(summary) {
    return summary.models.some((model) => model.attribution === "recorded");
  }
  function readouts(summary, unit) {
    const { total } = summary;
    const usage = unit === "tokens" ? {
      label: settingsUsageReadoutTokens(),
      value: formatAmount(total, unit),
      note: completeTokens(total) ? settingsUsageReadoutTokensComplete() : settingsUsageReadoutTokensPartial()
    } : {
      label: total.priced > 0 && total.priced < total.records ? settingsUsageReadoutKnownEstimate() : settingsUsageReadoutEstimate(),
      value: formatAmount(total, unit),
      note: pricedLine(total)
    };
    return [
      usage,
      {
        label: settingsUsageReadoutFinished(),
        value: String(summary.finished),
        note: settingsUsageReadoutFinishedNote()
      },
      {
        label: hasRecordedModels(summary) ? settingsUsageReadoutRecordedModels() : settingsUsageReadoutModelsUsed(),
        value: String(summary.models.length),
        note: settingsUsageReadoutModelsNote()
      }
    ];
  }
  function byValue(a, b, unit) {
    const left = usageValue(a, unit);
    const right = usageValue(b, unit);
    if (left === null || right === null) return left === null ? right === null ? 0 : 1 : -1;
    return right - left;
  }
  function sortedModels(models, unit) {
    return [...models].sort((a, b) => byValue(a.amount, b.amount, unit));
  }
  function modelName(model) {
    return model.name ?? settingsUsageModelNotRecorded();
  }
  function modelLine(model, unit) {
    const provider = model.providerName ?? settingsUsageProviderNotRecorded();
    const line = model.attribution === "recorded" ? settingsUsageModelLineRecorded({ provider }) : provider;
    const recorded = unit === "usd" ? tokensRecorded(model.amount) : void 0;
    return recorded ? `${line} · ${recorded}` : line;
  }
  const KIND_WORDS = {
    get plan() {
      return settingsUsageKindPlan();
    },
    get research() {
      return settingsUsageKindResearch();
    },
    get retrieval() {
      return settingsUsageKindRetrieval();
    },
    get reproduce() {
      return settingsUsageKindReproduce();
    },
    get implement() {
      return settingsUsageKindImplement();
    },
    get fix() {
      return settingsUsageKindFix();
    },
    get chore() {
      return settingsUsageKindChore();
    },
    get review() {
      return settingsUsageKindReview();
    },
    get operation() {
      return settingsUsageKindOperation();
    }
  };
  function kindWords(kind) {
    return kind === null ? settingsUsageKindOther() : KIND_WORDS[kind];
  }
  function whereRows(where, unit, withFirstmate) {
    const ranked = (rows) => rows.sort((a, b) => byValue(a.amount, b.amount, unit) || a.name.localeCompare(b.name));
    return {
      firstmate: withFirstmate || where.firstmate.records > 0 ? where.firstmate : null,
      projects: ranked(
        where.projects.map((project) => ({
          key: project.project?.id ?? "unavailable",
          name: project.project?.name ?? settingsUsageProjectUnavailable(),
          amount: project.amount,
          kinds: ranked(
            project.kinds.map((each) => ({
              key: each.kind ?? "other",
              name: kindWords(each.kind),
              amount: each.amount
            }))
          )
        }))
      ),
      other: where.other.records > 0 ? where.other : null
    };
  }
  function milestoneWords(finishedEver) {
    const { reached, next } = usageMilestone(finishedEver);
    const finished = finishedEver === 0 ? settingsUsageMilestoneNone() : finishedEver === 1 ? settingsUsageMilestoneFinishedOne() : settingsUsageMilestoneFinished({ count: String(finishedEver) });
    const where = next === null ? settingsUsageMilestoneReached({ count: String(reached) }) : reached === null ? settingsUsageMilestoneFirst() : settingsUsageMilestoneNext({ count: String(next) });
    return {
      title: settingsUsageMilestoneTitle({ finished, where }),
      note: settingsUsageMilestoneNote()
    };
  }
  function usageSummaryLine(summary) {
    if (summary.total.records === 0) return settingsUsageEmptyTitle();
    const tokens = usageValue(summary.total, "tokens");
    const period = PERIOD_WORDS[summary.query.period];
    return tokens === null ? period : settingsUsageSummary({ tokens: compactTokens(tokens), period });
  }
  const PHONE_SETTINGS_WORDS = {
    /** Where a waiting account signs in: "Sign in on Mac mini.", with the row's own action where it has one. */
    signIn: (where, action = settingsPhoneSignInAction()) => settingsPhoneSignIn({ action, where }),
    accountsThere: (home) => settingsPhoneAccountsThere({ home }),
    get noAccounts() {
      return settingsPhoneNoAccounts();
    },
    /** When the allowance was last read, opposite the accounts' count. */
    asOf: (time2) => settingsSubscriptionsAsOfTime({ time: time2 }),
    noAutomations: (home) => settingsPhoneNoAutomations({ home }),
    automationsThere: (home) => settingsPhoneAutomationsThere({ home }),
    pauseAllAsk: (count) => settingsPhonePauseAllAsk({ count }),
    /** Why a rule stopped, then where its integration is picked again. */
    stoppedThere: (reason, home) => settingsPhoneStoppedThere({ reason, home }),
    /** Why a rule its connection's Use on keeps out reads nothing, then where Use on changes. */
    limitedThere: (home) => settingsPhoneUseOnThere({ home }),
    get byFirstMate() {
      return settingsPhoneByFirstMate();
    },
    get nextRun() {
      return settingsPhoneNextRun();
    },
    get lastRan() {
      return settingsPhoneLastRan();
    },
    usageThere: (home) => settingsPhoneUsageThere({ home }),
    projectsThere: (home) => settingsPhoneProjectsThere({ home }),
    noProjects: (home) => settingsPhoneNoProjects({ home }),
    get save() {
      return settingsPhoneSave();
    },
    get runbooksLead() {
      return settingsPhoneRunbooksLead();
    }
  };
  function accountRow(account, quota, providerName, place, firstmate, now, spend, seat) {
    const view = rowView(account, quotaRowOf(quota, account.id), now);
    const dimmed = saysNotActive(seat, view);
    if (dimmed) view.verdict = { text: settingsSubscriptionsNotActive(), tone: "neutral" };
    const provider = providerName(account.providerId);
    const month = spend && rowSaysMonth(account) ? spendParts(spend.find((entry) => entry.accountId === account.id)).join(" · ") : void 0;
    const stateText = [view.stateText, month].filter(Boolean).join(" ");
    const stale = view.kind === "stale";
    const saysWhere = view.stateText === SUBSCRIPTIONS_WORDS.claudeFirstRun;
    return {
      id: account.id,
      provider,
      name: account.label,
      sub: view.sub,
      dot: view.dot,
      dotLabel: view.dotLabel,
      marks: [
        // A one-at-a-time provider's account in use shows by its lit stop, in a group.
        ...account.pinned && !isOneActiveProvider(account.providerId) ? [CREW_PREFERRED_MARK] : [],
        ...firstmate ? [SUBSCRIPTIONS_WORDS.firstmateAccountTag] : [],
        // Use on's quiet tag, as the computer's row shows it: absent on All projects.
        ...account.useOn ? [settingsSubscriptionsUseOnCount({ count: account.useOn.length })] : []
      ],
      meters: view.meters.map((meter) => {
        const look = quotaMicroMeterLook({
          percentRemaining: meter.percent,
          pace: meter.pace,
          clockPercent: meter.clock,
          stale
        });
        return {
          id: meter.id,
          label: meter.label,
          text: look.text,
          fill: look.fill,
          bar: look.bar,
          figure: look.figure,
          ...look.clock !== void 0 ? { clock: look.clock } : {},
          stale,
          ...meter.resetText ? { reset: meter.resetText } : {}
        };
      }),
      ...view.verdict ? { verdict: view.verdict } : {},
      ...stateText ? {
        state: {
          text: hereAs(stateText, place.who),
          danger: view.stateTone === "danger"
        }
      } : {},
      ...view.signIn && !saysWhere ? { signIn: PHONE_SETTINGS_WORDS.signIn(place.where, view.signInLabel) } : {},
      ...seat ? {
        group: {
          place: seat.place,
          inUse: seat.inUse,
          stop: seat.inUse ? settingsSubscriptionsStopActive({ account: account.label, provider }) : settingsSubscriptionsStopNotActive({ account: account.label }),
          ...seat.place === "first" ? { caption: oneActiveCaption(seat) } : {},
          dimmed
        }
      } : {}
    };
  }
  function quotaRowOf(quota, accountId) {
    return quota?.providers.find((entry) => entry.accountId === accountId);
  }
  function intelligencePage(input) {
    const { accounts, snapshot, providers, devices, home, now } = input;
    const nameIn = (list) => (id) => list.find((provider) => provider.id === id)?.name ?? providers.find((provider) => provider.id === id)?.name ?? catalogEntry(id)?.name ?? (isCustomApiProvider(id) ? settingsGeneralCustomApi() : id);
    const homeListed = orderedAccounts(accounts, providers);
    const homeSeats = oneActiveSeats(homeListed);
    const homeRows = homeListed.map(
      (account) => accountRow(
        account,
        snapshot,
        nameIn(providers),
        { who: home, where: placeOn({ computer: home }) },
        input.firstmateAccount === account.id,
        now,
        snapshot?.spend,
        homeSeats.get(account.id)
      )
    );
    const marked = (label, why) => why === null ? {} : { marked: settingsSubscriptionsComputerMarked({ computer: label, why }) };
    const groups = [
      {
        id: "home",
        ...devices.length > 0 ? {
          label: home,
          ...marked(
            home,
            computerTabWhy(
              homeListed.map(
                (account) => groupRowView(account, quotaRowOf(snapshot, account.id), now, false)
              ),
              null
            )
          )
        } : {},
        ...homeRows.length === 0 ? { empty: PHONE_SETTINGS_WORDS.noAccounts } : {},
        rows: homeRows
      },
      ...devices.map((device) => {
        const place = wordedPlace(signInPlace(device));
        const note = awayNote(device);
        const listed = orderedAccounts(
          device.signIns?.accounts ?? [],
          device.signIns?.providers ?? []
        );
        const seats = oneActiveSeats(listed);
        const rows = listed.map(
          (account) => accountRow(
            account,
            device.signIns?.quota,
            nameIn(device.signIns?.providers ?? []),
            place,
            false,
            now,
            snapshot?.spend,
            seats.get(account.id)
          )
        );
        const why = computerTabWhy(
          listed.map(
            (account) => groupRowView(account, quotaRowOf(device.signIns?.quota, account.id), now, true)
          ),
          note
        );
        return {
          id: device.deviceId,
          label: place.label,
          line: DEVICE_SIGN_INS_WORDS.own(place.where),
          ...note ? { note } : {},
          ...marked(place.label, why),
          ...rows.length === 0 ? {
            empty: device.unanswered ? DEVICE_SIGN_INS_WORDS.unanswered(place.who, home) : DEVICE_SIGN_INS_WORDS.none
          } : {},
          rows
        };
      })
    ];
    const every = groups.flatMap((group) => group.rows);
    return {
      summary: accountsSummary(every.map((row) => ({ signIn: row.signIn !== void 0 }))),
      ...snapshot && snapshot.providers.length > 0 ? { asOf: PHONE_SETTINGS_WORDS.asOf(clockOf(snapshot.fetchedAt)) } : {},
      ...groups.length > 1 ? { computers: settingsSubscriptionsComputers() } : {},
      groups,
      marks: [
        ...every.some((row) => row.marks.includes(CREW_PREFERRED_MARK)) ? [{ mark: CREW_PREFERRED_MARK, words: SUBSCRIPTIONS_WORDS.crewPreferredMarkTitle }] : [],
        ...every.some((row) => row.marks.includes(SUBSCRIPTIONS_WORDS.firstmateAccountTag)) ? [
          {
            mark: SUBSCRIPTIONS_WORDS.firstmateAccountTag,
            words: SUBSCRIPTIONS_WORDS.firstmateAccountTagTitle
          }
        ] : []
      ],
      foot: PHONE_SETTINGS_WORDS.accountsThere(home)
    };
  }
  function ruleWhen(rule) {
    return rule.stopped ? automationStoppedWhen(rule) : automationWhenWords(rule.spec, rule.when);
  }
  function runsNext(rule) {
    return rule.state === "enabled" && rule.nextFire !== null;
  }
  function ruleAction(rule) {
    if (rule.pending)
      return { id: "apply", label: projectFilesApply(), commit: rule.pending.commit };
    if (rule.state === "enabled") return { id: "pause", label: settingsAutomationPause() };
    if (rule.state === "paused") return { id: "resume", label: settingsAutomationResume() };
    if (rule.state === "draft" && !rule.stopped)
      return { id: "review", label: settingsAutomationEnable() };
    return void 0;
  }
  function automationPage(input) {
    const { list, home } = input;
    const unreadable = list.state === "unavailable";
    const running = list.rules.filter((rule) => rule.state === "enabled").length;
    return {
      summary: automationSummary(list.rules, unreadable),
      lead: settingsPhoneAutomationLead(),
      ...unreadable ? { unreadable: settingsAutomationUnreadable() } : {},
      rules: list.rules.map((rule) => {
        const action = ruleAction(rule);
        return {
          id: rule.id,
          title: automationRuleTitle(rule),
          tone: automationStateTone(rule),
          when: ruleWhen(rule),
          next: {
            ...runsNext(rule) ? { term: PHONE_SETTINGS_WORDS.nextRun } : {},
            value: automationNextWords(rule)
          },
          ...action ? { action } : {}
        };
      }),
      ...list.rules.length === 0 && !unreadable ? { empty: PHONE_SETTINGS_WORDS.noAutomations(home) } : {},
      pauseAll: {
        label: settingsAutomationPauseAll(),
        ask: PHONE_SETTINGS_WORDS.pauseAllAsk(running),
        enabled: running > 0
      },
      foot: PHONE_SETTINGS_WORDS.automationsThere(home)
    };
  }
  function listenedOf(rule, view) {
    const spec = rule.spec;
    if (spec.kind !== "event") return void 0;
    const integration = view?.integrations.find((one) => one.id === spec.integration);
    const event = integration?.events?.find((one) => one.name === spec.event);
    if (!integration || !event) return void 0;
    return {
      when: rule.when ?? automationEventWords(event.label, integration.name),
      every: event.every,
      ...event.filters ? { filters: event.filters } : {}
    };
  }
  function fileNotes(rule) {
    const { source, pending } = rule;
    if (!source) return [];
    const commit = (sha) => sha.slice(0, 7);
    return [
      projectFilesSource({
        file: `${source.repository}/${source.md}`,
        commit: commit(source.commit)
      }),
      projectFilesSetup({ json: source.json, md: source.md }),
      ...pending ? [
        "removed" in pending ? projectFilesPendingRemoved({ commit: commit(pending.commit) }) : projectFilesPending({ commit: commit(pending.commit) })
      ] : []
    ];
  }
  function pendingFacts(rule) {
    const pending = rule.pending;
    if (!pending || "removed" in pending) return [];
    return [
      {
        term: projectFilesAfter(),
        value: `${pending.name || automationRuleTitle(pending)} · ${automationWhenWords(pending.spec)}`
      },
      { term: settingsAutomationPrompt(), value: pending.prompt, prompt: true }
    ];
  }
  function automationRulePage(input) {
    const { rule, home, now } = input;
    const dates = input.dates ?? [];
    const projects = input.projects.filter((one) => !one.archived);
    const zone = automationZoneOf(rule.spec);
    const calendar = rule.spec.kind === "daily" || rule.spec.kind === "weekly";
    const prompt = previewPrompt(
      rule.spec,
      rule.prompt,
      rule.spec.kind === "once" ? [rule.spec.at] : dates,
      now
    );
    const action = ruleAction(rule);
    const listened = listenedOf(rule, input.integrations);
    return {
      id: rule.id,
      title: automationRuleTitle(rule),
      tone: automationStateTone(rule),
      state: automationStateWords(rule),
      notes: [
        ...rule.failing ? automationLooksFailingWords(rule.failing) : [],
        ...rule.stopped ? [
          rule.stoppedBy === "use-on" ? PHONE_SETTINGS_WORDS.limitedThere(home) : PHONE_SETTINGS_WORDS.stoppedThere(rule.stopped, home)
        ] : [],
        ...rule.state === "draft" && !rule.stopped ? [AUTOMATION_SHEET_WORDS.draftNote] : [],
        ...rule.runbook ? [automationRunbookNote(rule.runbook)] : [],
        // A rule from a repository's files names its file below instead.
        ...rule.captainRequested || rule.source ? [] : [PHONE_SETTINGS_WORDS.byFirstMate],
        ...fileNotes(rule)
      ],
      facts: [
        { term: settingsAutomationWhen(), value: ruleWhen(rule) },
        ...calendar ? [
          {
            term: settingsAutomationTimeZone(),
            value: zone ? automationZoneWords(zone) : localClockWords(home)
          }
        ] : [],
        // What an event rule waits for, which a skipped look's note in the runs below refers to.
        ...rule.spec.kind === "event" && rule.spec.waitsFor ? [{ term: automationWaitsFor(), value: rule.spec.waitsFor }] : [],
        { term: settingsAutomationProject(), value: ruleProjectWords(rule.projectId, projects) },
        // The state above already says why a rule has no next run.
        ...runsNext(rule) ? [{ term: PHONE_SETTINGS_WORDS.nextRun, value: automationNextWords(rule) }] : [],
        ...rule.lastFired !== null ? [{ term: PHONE_SETTINGS_WORDS.lastRan, value: automationDateWords(rule.lastFired) }] : [],
        // The prompt names its scheduled time from the next dates, so it waits for them.
        ...input.dates === null ? [] : [{ term: settingsAutomationFirstMateGets(), value: prompt, prompt: true }],
        ...pendingFacts(rule)
      ],
      ...action ? { action } : {},
      ...action?.id === "review" ? {
        review: {
          title: settingsAutomationTurnOnQuestion(),
          facts: reviewFacts(
            { spec: rule.spec, dates, prompt, projectId: rule.projectId, listened },
            projects,
            home
          ),
          turnOn: settingsAutomationTurnOn(),
          back: settingsAutomationBack(),
          canTurnOn: reviewCanTurnOn(rule.spec, dates),
          save: {
            id: rule.id,
            name: rule.name ?? "",
            spec: rule.spec,
            prompt: rule.prompt,
            ...rule.projectId ? { projectId: rule.projectId } : {},
            enable: true
          }
        }
      } : {},
      history: {
        title: settingsAutomationHistory(),
        empty: settingsAutomationNothingRun(),
        ledTo: settingsAutomationLedTo(),
        read: input.runs !== null,
        runs: (input.runs ?? []).map((run) => {
          const note = deliveryNote(run);
          return {
            id: run.id,
            tone: DELIVERY_TONES[run.delivery],
            state: runStateWords(run),
            line: `${runWords(run)} · ${settingsAutomationVersion({ version: String(run.revision) })}${rule.source && run.sourceCommit ? ` · ${projectFilesSource({ file: rule.source.md, commit: run.sourceCommit.slice(0, 7) })}` : ""}`,
            ...note ? { note } : {},
            led: [
              ...run.tasks.map((task) => `${task.key} ${task.title}`),
              ...run.cards.map(
                (card) => card.open ? settingsAutomationCard({ title: card.title }) : settingsAutomationPastCard({ title: card.title })
              )
            ],
            promptTitle: runPromptTitle(run),
            prompt: run.prompt
          };
        })
      },
      foot: PHONE_SETTINGS_WORDS.automationsThere(home)
    };
  }
  function usagePage(input) {
    const { summary, unit, home } = input;
    const values = summary.days.map((day) => usageValue(day.amount, unit) ?? 0);
    const max = Math.max(0, ...values);
    const where = whereRows(
      summary.where,
      unit,
      summary.query.scope === "all" || summary.query.scope === "firstmate"
    );
    const first = summary.days[0]?.date;
    const last = summary.days.at(-1)?.date;
    return {
      summary: usageSummaryLine(summary),
      periods: Object.keys(PERIOD_WORDS).map((value) => ({
        value,
        label: PERIOD_WORDS[value]
      })),
      units: Object.keys(UNIT_WORDS).map((value) => ({
        value,
        label: UNIT_WORDS[value]
      })),
      period: summary.query.period,
      unit,
      label: periodLabel(summary),
      ...summary.total.records === 0 ? {
        empty: { title: settingsUsageEmptyTitle(), line: settingsUsageEmptyLead() }
      } : {},
      readouts: readouts(summary, unit),
      daily: {
        title: settingsUsageDailyHeading(),
        note: settingsPhoneTodayPartial(),
        first: first ? shortDate(first) : "",
        last: last ? shortDate(last) : "",
        peak: formatAmount(
          summary.days.reduce(
            (best, day) => (usageValue(day.amount, unit) ?? 0) > (usageValue(best, unit) ?? 0) ? day.amount : best,
            summary.days[0]?.amount ?? summary.total
          ),
          unit
        ),
        bars: summary.days.map((day, index) => ({
          date: shortDate(day.date),
          share: max > 0 ? (values[index] ?? 0) / max : 0,
          value: formatRecorded(day.amount, unit)
        }))
      },
      models: {
        title: unit === "usd" ? settingsUsageModelsUsd() : settingsUsageModelsTokens(),
        rows: sortedModels(summary.models, unit).map((model) => ({
          id: model.id,
          name: modelName(model),
          line: modelLine(model, unit),
          value: formatAmount(model.amount, unit)
        }))
      },
      where: {
        title: settingsUsageWhereHeading(),
        legend: settingsUsageWhereLegend(),
        rows: [
          ...where.firstmate ? [
            {
              id: "firstmate",
              name: SCOPE_WORDS.firstmate,
              value: formatRecorded(where.firstmate, unit),
              depth: 0
            }
          ] : [],
          ...where.projects.flatMap((project) => [
            {
              id: `project:${project.key}`,
              name: project.name,
              value: formatAmount(project.amount, unit),
              depth: 0
            },
            ...project.kinds.map((kind) => ({
              id: `project:${project.key}:${kind.key}`,
              name: kind.name,
              value: formatAmount(kind.amount, unit),
              depth: 1
            }))
          ]),
          ...where.other ? [
            {
              id: "other",
              name: SCOPE_WORDS.other,
              value: formatAmount(where.other, unit),
              depth: 0
            }
          ] : []
        ]
      },
      milestone: milestoneWords(summary.finishedEver),
      foot: PHONE_SETTINGS_WORDS.usageThere(home)
    };
  }
  function costOf(limit) {
    if (limit === void 0) return void 0;
    return {
      title: PROJECT_COST_WORDS.title,
      description: PROJECT_COST_WORDS.description,
      value: !limit ? "follow" : "usd" in limit ? "amount" : "none",
      choices: PROJECT_COST_WORDS.choices.map((choice) => ({ ...choice })),
      usd: limit && "usd" in limit ? limit.usd : COST_LIMIT_DEFAULT_USD,
      amountLabel: PROJECT_COST_WORDS.amount,
      save: PHONE_SETTINGS_WORDS.save
    };
  }
  function projectsPage(input) {
    const { repos, folder, devices, home } = input;
    const entries = projectEntries(repos, input.projects ?? []);
    const groupOf = /* @__PURE__ */ new Map();
    for (const entry of entries)
      if (entry.kind === "several")
        for (const repo of entry.repos)
          groupOf.set(repo.id, {
            id: entry.project.id,
            name: entry.project.name,
            line: `${entry.project.key} · ${settingsProjectsRepositoryCount({ count: entry.repos.length })}`
          });
    const projectOf = /* @__PURE__ */ new Map();
    for (const entry of entries)
      for (const repo of entry.kind === "one" ? [entry.repo] : entry.repos)
        if (entry.project) projectOf.set(repo.id, entry.project.id);
    const ordered = entries.flatMap((entry) => entry.kind === "one" ? [entry.repo] : entry.repos);
    const projects = ordered.map((repo) => {
      const group = groupOf.get(repo.id);
      const personal = repo.kind === "personal";
      const computers = devices?.length || repo.kind === "project" ? devices ?? [] : null;
      const words = projectRowWords(repo, folder, computers ? runsOnWhere(repo, computers) : null);
      const cost = personal ? void 0 : costOf(repo.costLimit);
      const projectId = projectOf.get(repo.id);
      const accounts = personal || !projectId ? void 0 : projectAccountNames(input.accounts ?? [], devices ?? [], projectId);
      const rigorFromFile = repo.fileSettings?.settings.rigor !== void 0 ? repo.fileSettings.commit : void 0;
      return {
        id: repo.id,
        name: repo.name,
        ...group ? { group } : {},
        line: words.join(" · "),
        ...!personal && folder !== null && words.includes(PROJECT_ROW_WORDS.linked) ? { path: repo.path } : {},
        personal,
        delivery: {
          title: PROJECT_POLICY_WORDS.deliveryTitle(personal),
          description: personal ? PROJECT_POLICY_WORDS.workspace : PROJECT_POLICY_WORDS.delivery(
            repo.batchesOffered !== false || repo.delivery === "queue-pr"
          ),
          ...personal ? { fixed: PROJECT_ROW_WORDS.personal } : {},
          value: repo.delivery,
          choices: personal ? [] : projectDeliveryChoices(repo).map((value) => ({
            value,
            label: PROJECT_DELIVERY_WORDS[value]
          }))
        },
        asks: {
          title: AUTONOMY_SWITCH_NAME,
          label: repo.autonomy ? AUTONOMY_WORDS.putsInItself : AUTONOMY_WORDS.asksFirst,
          description: PROJECT_POLICY_WORDS.asks(personal, repo.autonomy),
          fixed: personal,
          asksFirst: !repo.autonomy
        },
        ...personal || repo.decisionCards === void 0 ? {} : {
          decisionCards: {
            title: DECISION_CARDS_WORDS.title,
            description: DECISION_CARDS_WORDS.description(decisionCardsOf(repo.decisionCards)),
            consents: DECISION_CARDS_WORDS.consents,
            value: decisionCardsOf(repo.decisionCards),
            choices: DECISION_CARDS.map((value) => ({
              value,
              label: DECISION_CARDS_WORDS.label(value)
            }))
          }
        },
        rigor: {
          title: PROJECT_POLICY_WORDS.rigorTitle,
          description: rigorFromFile ? fileSettingWords(rigorFromFile) : PROJECT_POLICY_WORDS.rigor(personal),
          ...personal ? { fixed: PROJECT_POLICY_WORDS.rigorNone } : rigorFromFile ? { fixed: RIGOR_LABELS[repo.rigor ?? "standard"] } : {},
          value: repo.rigor ?? "standard",
          choices: personal || rigorFromFile ? [] : ["quick", "standard", "reviewed"].map((value) => ({
            value,
            label: RIGOR_WORDS[value]
          }))
        },
        ...cost ? { cost } : {},
        notes: personal ? [] : [
          ...accounts ? [
            {
              text: accounts.length > 0 ? settingsProjectsAccountsLine({ accounts: formatList(accounts) }) : settingsProjectsAccountsNone(),
              warn: accounts.length === 0
            }
          ] : [],
          ...repo.batchesOffered !== false && repo.origin && repo.host && !hostTakesBatches(repo.host) ? [{ text: batchNoHostWords(), warn: false }] : []
        ]
      };
    });
    return {
      summary: projectsSummary(
        entries.map((entry) => entry.kind === "one" ? entry.repo : entry.repos[0])
      ),
      projects,
      ...repos.every((repo) => repo.kind === "personal") ? { empty: PHONE_SETTINGS_WORDS.noProjects(home) } : {},
      foot: PHONE_SETTINGS_WORDS.projectsThere(home)
    };
  }
  function projectRunbookLines(project) {
    const notes = [];
    if (project.asking) notes.push(settingsRunbooksProjectAsking());
    if (project.replaces) notes.push(settingsRunbooksProjectReplaces({ name: project.replaces }));
    if (project.panels?.length)
      notes.push(settingsRunbooksProjectPanels({ panels: formatList(project.panels) }));
    const waiting = project.waiting;
    if (waiting) {
      const commit = waiting.commit.slice(0, 7);
      notes.push(
        waiting.removed ? settingsRunbooksProjectRemoved({ commit }) : waiting.more ? settingsRunbooksProjectAsksMore({ commit }) : settingsRunbooksProjectWaiting({ commit })
      );
      for (const file of waiting.files) {
        notes.push(
          file.change === "add" ? settingsRunbooksProjectFileAdded({ path: file.path }) : file.change === "remove" ? settingsRunbooksProjectFileRemoved({ path: file.path }) : settingsRunbooksProjectFileChanged({ path: file.path })
        );
        if (file.before !== void 0) notes.push(`${projectFilesBefore()}
${file.before}`);
        if (file.after !== void 0) notes.push(`${projectFilesAfter()}
${file.after}`);
      }
    }
    return {
      from: project.commit ? settingsRunbooksProjectFrom({
        repository: project.repository.name,
        commit: project.commit.slice(0, 7)
      }) : project.repository.name,
      ...notes.length ? { notes } : {},
      ...waiting ? {
        apply: {
          commit: waiting.commit,
          label: waiting.more ? panelAllow() : projectFilesApply()
        }
      } : {}
    };
  }
  function runbooksPage(input) {
    const { books, home } = input;
    const row = (book) => ({
      id: book.id,
      name: book.name,
      description: book.description,
      enabled: book.enabled,
      ...book.error ? { error: book.error } : {},
      // The phone's row has one line beside a runbook it cannot switch: the policy's words ride it.
      ...book.policyOff && !book.error ? { error: settingsRunbooksPersonalPolicy() } : {},
      ...book.policyBlocked && !book.error ? { error: settingsRunbooksBlockedPolicy() } : {},
      // The policy is the first mate's computer's, and a phone is never that computer, so it names it.
      ...book.policyLocked && !book.error ? {
        error: hereAs(
          settingsPolicyRefused({
            setting: settingsPolicyRunbook({ name: runbookName(book) })
          }),
          home
        )
      } : {},
      ...book.policyReplacedBy && !book.error ? { error: settingsRunbooksReplacedByPolicy({ name: book.policyReplacedBy }) } : {},
      ...book.project ? {
        ...projectRunbookLines(book.project),
        ...book.project.policyOff && !book.error ? { error: settingsRunbooksProjectPolicy() } : {}
      } : {}
    });
    const builtin = books.filter((book) => book.source === "builtin");
    const yours = books.filter((book) => book.source !== "builtin" && !book.project);
    const projects = /* @__PURE__ */ new Map();
    for (const book of books) {
      if (!book.project) continue;
      const group = projects.get(book.project.id) ?? {
        label: settingsRunbooksFromProjectNamed({ project: book.project.name }),
        books: []
      };
      group.books.push(book);
      projects.set(book.project.id, group);
    }
    return {
      summary: runbooksSummary(books),
      lead: PHONE_SETTINGS_WORDS.runbooksLead,
      groups: [
        { id: "builtin", label: settingsRunbooksBuiltIn(), books: builtin.map(row) },
        {
          id: "yours",
          label: settingsRunbooksYours(),
          ...yours.length === 0 ? { empty: settingsRunbooksYoursEmpty() } : {},
          books: yours.map(row)
        },
        ...[...projects.entries()].map(([id, group]) => ({
          id: `project-${id}`,
          label: group.label,
          books: group.books.map(row)
        }))
      ],
      foot: settingsRunbooksFolderRemote({ computer: home })
    };
  }
  const PHONE_PAGES = {
    intelligence: intelligencePage,
    automation: automationPage,
    automationRule: automationRulePage,
    usage: usagePage,
    projects: projectsPage,
    runbooks: runbooksPage
  };
  function phonePage(name, input) {
    const page2 = PHONE_PAGES[name];
    if (!page2) throw new Error(`No Settings page is named ${name}`);
    return JSON.stringify(page2(JSON.parse(input)));
  }
  const page = phonePage;
  const language = setCurrentLanguage;
  exports.language = language;
  exports.page = page;
  Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
  return exports;
})({});
