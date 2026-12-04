// Pass/fail counting for the AI test scripts, so a run ends with a number and
// an exit code instead of only printed output to read. Each script calls
// fail() or check() for real failures, keeps 🔎/📏/🟠 review notes as plain
// logs, and ends with summary().

let checks = 0;
let failures = 0;

export function fail(message: string) {
  checks++;
  failures++;
  console.log(message.startsWith("❌") ? message : `❌ ${message}`);
}

export function check(ok: boolean, message: string) {
  checks++;
  if (!ok) {
    failures++;
    console.log(`❌ ${message}`);
  }
}

export function summary() {
  console.log(`\n${checks} checks, ${failures} failed${failures ? "" : " 🎉"}`);
  if (failures) process.exitCode = 1;
}
