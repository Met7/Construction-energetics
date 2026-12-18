// --------------------------------------
// A very small test framework, so the tests run in any browser without installing anything.
// Test files call group() and test(); tests.html imports them and calls run().

const tests = [];
let currentGroup = "";

function group(name, body) {
  currentGroup = name;
  body();
  currentGroup = "";
}

// fn may be async
function test(name, fn) {
  tests.push({ group: currentGroup, name, fn });
}

class AssertionError extends Error {}

function show(value) {
  try {
    return typeof value === "string" ? JSON.stringify(value) : JSON.stringify(value, sortedReplacer);
  } catch (e) {
    return String(value);
  }
}

// key order does not matter when comparing objects
function sortedReplacer(key, value) {
  if (value && typeof value === "object" && !Array.isArray(value))
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, value[k]]));
  return value;
}

const assert = {
  ok(value, message = "") {
    if (!value)
      throw new AssertionError(message || "expected a true value, got " + show(value));
  },
  equal(actual, expected, message = "") {
    if (!Object.is(actual, expected))
      throw new AssertionError((message ? message + ": " : "") + "expected " + show(expected) + ", got " + show(actual));
  },
  deepEqual(actual, expected, message = "") {
    if (show(actual) !== show(expected))
      throw new AssertionError((message ? message + ": " : "") + "expected " + show(expected) + ", got " + show(actual));
  },
  // numbers equal up to a relative tolerance (floating point)
  close(actual, expected, message = "", tolerance = 1e-9) {
    const ok = typeof actual === "number" && Number.isFinite(actual)
      && Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected));
    if (!ok)
      throw new AssertionError((message ? message + ": " : "") + "expected " + expected + ", got " + show(actual));
  },
  throws(fn, message = "") {
    try {
      fn();
    } catch (e) {
      return e;
    }
    throw new AssertionError(message || "expected an error to be thrown");
  },
  match(text, regex, message = "") {
    if (!regex.test(String(text)))
      throw new AssertionError((message ? message + ": " : "") + show(text) + " does not match " + regex);
  }
};

// Runs every registered test. Returns { passed, failed, results }.
async function run(onResult = () => {}) {
  const results = [];
  for (const t of tests) {
    const result = { group: t.group, name: t.name, ok: true, message: "" };
    try {
      await t.fn();
    } catch (e) {
      result.ok = false;
      result.message = e instanceof AssertionError ? e.message : (e && e.stack) || String(e);
    }
    results.push(result);
    onResult(result);
  }
  const failed = results.filter((r) => !r.ok).length;
  return { passed: results.length - failed, failed, results };
}

export { group, test, assert, run };
