// The justfile's demo recipes with a fake `pebble`, in a folder of their own: what they build and
// install, and which app they leave in build/. The apps' IDs come from the wscript, which needs the SDK:
// CI checks those in the built files (tools/check-app).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..");
const NORMAL = "app= days= timing= tween=";
const RECIPES = [
  { args: ["phone-demo", "10.0.0.2"], file: "build/demo.pbw", app: "app=1 days=120 timing= tween=" },
  { args: ["phone-demo", "10.0.0.2", "900"], file: "build/demo.pbw", app: "app=1 days=900 timing= tween=" },
  // An unset variable as the number of days: still the demo app, not the normal one over Habity.
  { args: ["phone-demo", "10.0.0.2", ""], file: "build/demo.pbw", app: "app=1 days= timing= tween=" },
  { args: ["phone-dev", "10.0.0.2"], file: "build/dev.pbw", app: "app=1 days= timing= tween=" },
];

for (const { args, file, app } of RECIPES) {
  test(`just ${args.map((arg) => arg || "''").join(" ")} installs ${file} and leaves the normal app`, (t) => {
    const { status, installs, normal } = run(t, args);
    assert.equal(status, 0);
    assert.deepEqual(installs, [`install --phone 10.0.0.2 ${file}: ${app}`]);
    assert.equal(normal, NORMAL);
  });

  test(`just ${args.map((arg) => arg || "''").join(" ")} installs nothing when its build fails`, (t) => {
    const { status, installs, normal } = run(t, args, { FAIL_BUILD: "1" });
    assert.notEqual(status, 0);
    assert.deepEqual(installs, []);
    assert.equal(normal, NORMAL); // the one from before
  });

  test(`just ${args.map((arg) => arg || "''").join(" ")} leaves no app file when the normal build fails`, (t) => {
    const { status, installs, normal } = run(t, args, { FAIL_BUILD: "2" });
    assert.notEqual(status, 0);
    assert.deepEqual(installs, []);
    assert.equal(normal, null);
  });
}

test("the normal app comes back whatever the caller has set, and phone-dev has no demo habits", (t) => {
  const settings = { HABITY_DEMO_APP: "1", HABITY_DEMO_DAYS: "70", HABITY_TIMING: "1", TWEEN_MS: "12000" };
  const demo = run(t, ["phone-demo", "10.0.0.2"], settings);
  assert.equal(demo.normal, NORMAL);
  assert.match(demo.installs[0], /days=120 /);
  const dev = run(t, ["phone-dev", "10.0.0.2"], settings);
  assert.equal(dev.normal, NORMAL);
  assert.match(dev.installs[0], /app=1 days= /);
});

test("just phone installs the normal app, also when the caller has set the demo app's variables", (t) => {
  const { installs, normal } = run(t, ["phone", "10.0.0.2"], { HABITY_DEMO_APP: "1", HABITY_DEMO_DAYS: "70" });
  assert.equal(installs.length, 1);
  assert.equal(normal, NORMAL);
});

test("just emulator-demo installs Habity Demo on the emulator asked for", (t) => {
  const { installs, normal } = run(t, ["emulator-demo", "900", "emery"]);
  assert.deepEqual(installs, ["install --emulator emery build/demo.pbw: app=1 days=900 timing= tween="]);
  assert.equal(normal, NORMAL);
});

// Runs a recipe over an earlier normal build. The fake `pebble build` writes the settings it saw as the app
// file, and fails as build number FAIL_BUILD; `pebble install` logs its arguments and what is in the file.
function run(t, args, settings = {}) {
  const dir = mkdtempSync(join(tmpdir(), "habity-recipes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const project = join(dir, "habity");
  const appFile = join(project, "build/habity.pbw");
  const installLog = join(dir, "installs");
  mkdirSync(join(project, "build"), { recursive: true });
  cpSync(join(root, "justfile"), join(project, "justfile"));
  cpSync(join(root, "tools/emu-lock"), join(project, "tools/emu-lock"));
  writeFileSync(appFile, NORMAL);
  writeFileSync(installLog, "");
  writeFileSync(
    join(dir, "pebble"),
    `#!/usr/bin/env bash
if [ "$1" = build ]; then
  echo >>"${dir}/builds"
  if [ "$(wc -l <"${dir}/builds")" = "$FAIL_BUILD" ]; then exit 1; fi
  printf %s "app=$HABITY_DEMO_APP days=$HABITY_DEMO_DAYS timing=$HABITY_TIMING tween=$TWEEN_MS" >"${appFile}"
else
  echo "$*: $(cat "\${@: -1}")" >>"${installLog}"
fi
`,
  );
  chmodSync(join(dir, "pebble"), 0o755);
  // HABITY_OWN_EMU: no lock, so a real emulator session doesn't hold the test up.
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, HABITY_OWN_EMU: "1" };
  for (const name of ["HABITY_DEMO_APP", "HABITY_DEMO_DAYS", "HABITY_TIMING", "TWEEN_MS"]) delete env[name];
  const { status } = spawnSync("just", ["--justfile", join(project, "justfile"), ...args], {
    encoding: "utf8",
    env: { ...env, ...settings },
  });
  return {
    status,
    installs: readFileSync(installLog, "utf8").split("\n").filter(Boolean),
    normal: existsSync(appFile) ? readFileSync(appFile, "utf8") : null,
  };
}
